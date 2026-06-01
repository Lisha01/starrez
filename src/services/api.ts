import { db } from "@/db/schema";
import { resetDemo as reseed, seedIfNeeded } from "@/db/seed";
import type {
  Baseline,
  Building,
  Floor,
  Inspection,
  PriorInspection,
  Resident,
  Room,
  Task,
  TaskStatus,
  Template,
  User,
} from "@/types";

/*
 * ============================================================================
 * MOCK BACKEND over Dexie (IndexedDB)
 * ============================================================================
 * The local IndexedDB store is the source of truth on-device, which is what
 * makes the app work fully offline. In production every function here is a real
 * authenticated StarRez API call, and the role/privacy scoping below is
 * enforced SERVER-SIDE — the client can never be trusted to filter its own
 * data. Local *reads* are intentionally instant (that's the offline cache);
 * only network-bound operations (submit, sync) simulate latency.
 * ----------------------------------------------------------------------------
 */

const NET_LATENCY = 450;
const wait = (ms = NET_LATENCY) => new Promise<void>((r) => setTimeout(r, ms));

export async function init(): Promise<void> {
  await seedIfNeeded();
}

export async function resetDemoData(): Promise<void> {
  await reseed();
}

// --- access control (production = server-side) ------------------------------

function accessibleBuildingIds(user: User, buildings: Building[]): string[] {
  if (user.role === "admin") return buildings.map((b) => b.id);
  return user.assignedAreaIds;
}

/** Can this user read tasks/inspections owned by `raId` in `buildingId`? */
function canSee(user: User, ownerRaId: string, buildingId: string): boolean {
  if (user.role === "admin") return true;
  if (user.role === "ra") return ownerRaId === user.id && user.assignedAreaIds.includes(buildingId);
  return user.assignedAreaIds.includes(buildingId); // supervisor: whole area
}

// --- users -------------------------------------------------------------------

export async function listUsers(): Promise<User[]> {
  return db.users.toArray();
}

// --- buildings ---------------------------------------------------------------

export interface BuildingProgress {
  building: Building;
  total: number; // tasks excluding skipped/inaccessible
  complete: number;
  remaining: number;
  skipped: number;
  nearestDue: string | null;
}

async function buildingIdOfRoom(roomId: string, floors: Floor[]): Promise<string | undefined> {
  const room = await db.rooms.get(roomId);
  if (!room) return undefined;
  return floors.find((f) => f.id === room.floorId)?.buildingId;
}

/** Buildings the user has tasks in (RA) or oversees (supervisor/admin), with progress. */
export async function getAssignedBuildings(user: User): Promise<BuildingProgress[]> {
  const [buildings, floors, tasks, rooms] = await Promise.all([
    db.buildings.toArray(),
    db.floors.toArray(),
    db.tasks.toArray(),
    db.rooms.toArray(),
  ]);
  const ids = accessibleBuildingIds(user, buildings);
  const roomBuilding = new Map(
    rooms.map((r) => [r.id, floors.find((f) => f.id === r.floorId)?.buildingId]),
  );

  return buildings
    .filter((b) => ids.includes(b.id))
    .map((building) => {
      const ts = tasks.filter(
        (t) => roomBuilding.get(t.roomId) === building.id && canSee(user, t.raId, building.id),
      );
      const skipped = ts.filter((t) => t.status === "skipped" || t.status === "could_not_access").length;
      const complete = ts.filter((t) => t.status === "complete").length;
      const dues = ts.map((t) => t.dueDate).sort();
      return {
        building,
        total: ts.length - skipped,
        complete,
        remaining: ts.length - skipped - complete,
        skipped,
        nearestDue: dues[0] ?? null,
      };
    })
    .filter((bp) => bp.total + bp.skipped > 0);
}

// --- queue -------------------------------------------------------------------

export interface QueueTask {
  task: Task;
  room: Room;
  floor: Floor;
  building: Building;
  resident: Resident | null;
}

/** The walking-order task queue, optionally scoped to one building. */
export async function getQueue(user: User, buildingId?: string): Promise<QueueTask[]> {
  const [buildings, floors, rooms, residents, tasks] = await Promise.all([
    db.buildings.toArray(),
    db.floors.toArray(),
    db.rooms.toArray(),
    db.residents.toArray(),
    db.tasks.toArray(),
  ]);
  const floorById = new Map(floors.map((f) => [f.id, f]));
  const roomById = new Map(rooms.map((r) => [r.id, r]));
  const buildingById = new Map(buildings.map((b) => [b.id, b]));
  const residentByRoom = new Map(residents.map((r) => [r.roomId, r]));

  const items: QueueTask[] = [];
  for (const task of tasks) {
    const room = roomById.get(task.roomId);
    if (!room) continue;
    const floor = floorById.get(room.floorId);
    if (!floor) continue;
    if (buildingId && floor.buildingId !== buildingId) continue;
    if (!canSee(user, task.raId, floor.buildingId)) continue;
    const building = buildingById.get(floor.buildingId);
    if (!building) continue;
    items.push({ task, room, floor, building, resident: residentByRoom.get(room.id) ?? null });
  }
  return items.sort((a, b) => a.task.routeOrder - b.task.routeOrder);
}

/**
 * The next actionable task — the earliest unfinished task in walking order, so
 * Continue always tracks the top of the visible list (an in-progress room at
 * the top is resumed; otherwise the first not-started room is next).
 */
export async function getContinueTask(user: User, buildingId?: string): Promise<QueueTask | null> {
  const queue = await getQueue(user, buildingId);
  return (
    queue.find((q) => q.task.status === "not_started" || q.task.status === "in_progress") ?? null
  );
}

export async function getNextTask(
  user: User,
  afterRouteOrder: number,
  buildingId: string,
): Promise<QueueTask | null> {
  const queue = await getQueue(user, buildingId);
  return (
    queue.find(
      (q) =>
        q.task.routeOrder > afterRouteOrder &&
        (q.task.status === "not_started" || q.task.status === "in_progress"),
    ) ?? null
  );
}

// --- task context ------------------------------------------------------------

export interface TaskContext {
  task: Task;
  room: Room;
  floor: Floor;
  building: Building;
  resident: Resident | null;
  template: Template;
  baseline: Baseline | null;
  prior: PriorInspection | null;
}

export async function getTaskContext(user: User, taskId: string): Promise<TaskContext> {
  const task = await db.tasks.get(taskId);
  if (!task) throw new Error("Task not found.");
  const room = await db.rooms.get(task.roomId);
  if (!room) throw new Error("Room not found.");
  const floor = await db.floors.get(room.floorId);
  if (!floor) throw new Error("Floor not found.");
  if (!canSee(user, task.raId, floor.buildingId)) throw new Error("Not authorized.");
  const building = await db.buildings.get(floor.buildingId);
  if (!building) throw new Error("Building not found.");

  const template = await db.templates
    .where({ type: task.type, roomType: room.roomType })
    .first();
  if (!template) throw new Error("Template not found.");

  const resident = room.currentResidentId ? (await db.residents.get(room.currentResidentId)) ?? null : null;
  const baseline = (await db.baselines.get(room.id)) ?? null;
  const prior = (await db.priorInspections.where({ roomId: room.id }).first()) ?? null;

  return { task, room, floor, building, resident, template, baseline, prior };
}

// --- drafts & inspections ----------------------------------------------------

export async function getDraft(taskId: string): Promise<Inspection | undefined> {
  return db.inspections.where({ taskId }).first();
}

/** Auto-save / upsert an in-progress draft (offline-first; lives in IndexedDB). */
export async function saveDraft(inspection: Inspection): Promise<void> {
  await db.inspections.put(inspection);
}

export async function setTaskStatus(
  taskId: string,
  status: TaskStatus,
  reason?: string,
): Promise<void> {
  await wait(150);
  await db.tasks.update(taskId, { status, reason: status === "skipped" || status === "could_not_access" ? reason : undefined });
}

/**
 * Confirm an inspection. Saves it, marks the task complete, and queues it for
 * sync. If online, callers should follow with syncPending() to flip it to
 * Synced (PRD §8). Network-bound, so this simulates latency.
 */
export async function submitInspection(inspection: Inspection): Promise<Inspection> {
  await wait();
  const saved: Inspection = {
    ...inspection,
    submitStatus: "submitted",
    syncStatus: "pending",
    confirmedAt: inspection.confirmedAt ?? new Date().toISOString(),
  };
  await db.transaction("rw", [db.inspections, db.tasks], async () => {
    await db.inspections.put(saved);
    await db.tasks.update(saved.taskId, { status: "complete" });
  });
  return saved;
}

export async function getInspection(id: string): Promise<Inspection | undefined> {
  return db.inspections.get(id);
}

export async function getBaselineFor(roomId: string): Promise<Baseline | undefined> {
  return db.baselines.get(roomId);
}

/** A confirmed move-in inspection becomes the room's baseline for future move-outs. */
export async function saveBaselineFromInspection(inspection: Inspection): Promise<void> {
  const items: Baseline["items"] = {};
  for (const it of inspection.items) {
    items[it.itemId] = {
      status: it.status,
      issueType: it.status === "issue" ? it.issueType : undefined,
      severity: it.status === "issue" ? it.severity : undefined,
      description: it.status === "issue" ? it.description : undefined,
    };
  }
  await db.baselines.put({
    roomId: inspection.roomId,
    inspectionId: inspection.id,
    date: inspection.confirmedAt ?? inspection.startedAt,
    items,
  });
}

export interface ComparisonData {
  inspection: Inspection;
  task: Task;
  room: Room;
  building: Building;
  template: Template;
  baseline: Baseline | null;
  /** Audit attribution — who performed the inspection. */
  inspectorName: string;
}

export async function getComparisonData(taskId: string): Promise<ComparisonData | null> {
  const inspection = await db.inspections.where({ taskId }).first();
  if (!inspection) return null;
  const task = await db.tasks.get(taskId);
  const room = await db.rooms.get(inspection.roomId);
  if (!task || !room) return null;
  const floor = await db.floors.get(room.floorId);
  const building = floor ? await db.buildings.get(floor.buildingId) : undefined;
  if (!building) return null;
  const template = await db.templates.where({ type: inspection.type, roomType: room.roomType }).first();
  if (!template) return null;
  const baseline = (await db.baselines.get(room.id)) ?? null;
  const inspector = await db.users.get(inspection.raId);
  return { inspection, task, room, building, template, baseline, inspectorName: inspector?.name ?? "Unknown RA" };
}

export async function getVisibleInspections(user: User): Promise<Inspection[]> {
  const [floors, inspections] = await Promise.all([db.floors.toArray(), db.inspections.toArray()]);
  const out: Inspection[] = [];
  for (const insp of inspections) {
    const bId = await buildingIdOfRoom(insp.roomId, floors);
    if (bId && canSee(user, insp.raId, bId)) out.push(insp);
  }
  return out;
}

// --- end of shift ------------------------------------------------------------

export interface ShiftTask {
  task: Task;
  roomNumber: string;
}
export interface ShiftInspection {
  inspection: Inspection;
  roomNumber: string;
  /** Audit attribution — who performed the inspection. */
  raName: string;
}
export interface ShiftSummary {
  completed: ShiftTask[];
  skipped: ShiftTask[];
  inaccessible: ShiftTask[];
  remaining: number;
  inspections: ShiftInspection[];
}

export async function getShiftSummary(user: User): Promise<ShiftSummary> {
  const queue = await getQueue(user);
  const numberByRoom = new Map(queue.map((q) => [q.room.id, q.room.number]));
  const completed: ShiftTask[] = [];
  const skipped: ShiftTask[] = [];
  const inaccessible: ShiftTask[] = [];
  let remaining = 0;
  for (const q of queue) {
    const st: ShiftTask = { task: q.task, roomNumber: q.room.number };
    if (q.task.status === "complete") completed.push(st);
    else if (q.task.status === "skipped") skipped.push(st);
    else if (q.task.status === "could_not_access") inaccessible.push(st);
    else remaining += 1;
  }
  const users = await db.users.toArray();
  const nameByRa = new Map(users.map((u) => [u.id, u.name]));
  const inspections = (await getVisibleInspections(user))
    .filter((i) => i.submitStatus === "submitted")
    .map((i) => ({
      inspection: i,
      roomNumber: numberByRoom.get(i.roomId) ?? "—",
      raName: nameByRa.get(i.raId) ?? "Unknown RA",
    }));
  return { completed, skipped, inaccessible, remaining, inspections };
}

// --- sync (offline queue) ----------------------------------------------------

export interface SyncResult {
  synced: number;
  pending: number;
  failed: number;
}

/** Push queued inspections to the "server". Offline → nothing happens. */
export async function syncPending(online: boolean): Promise<SyncResult> {
  const queued = await db.inspections
    .where("syncStatus")
    .anyOf("pending", "failed")
    .and((i) => i.submitStatus === "submitted")
    .toArray();
  if (!online) return { synced: 0, pending: queued.length, failed: 0 };
  await wait();
  await db.transaction("rw", db.inspections, async () => {
    for (const insp of queued) {
      await db.inspections.update(insp.id, { syncStatus: "synced" });
    }
  });
  return { synced: queued.length, pending: 0, failed: 0 };
}
