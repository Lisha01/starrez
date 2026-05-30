import type {
  Building,
  Cycle,
  Floor,
  Inspection,
  InspectionTemplate,
  PriorInspection,
  Resident,
  Room,
  RoomStatus,
  User,
} from "@/types";
import { createSeedStore, SEED_VERSION, type DataStore } from "@/data/seed";
import { clearStore, loadStore, saveStore } from "./db";

/*
 * ============================================================================
 * MOCK BACKEND
 * ============================================================================
 * This module stands in for the StarRez backend. In production, every method
 * here is replaced by an authenticated StarRez API call, and the privacy /
 * role-scoping enforced below is enforced SERVER-SIDE (the client can never be
 * trusted to filter its own data). The in-memory store + IndexedDB persistence
 * exist only so the prototype is demoable and survives a reload.
 * ----------------------------------------------------------------------------
 */

let store: DataStore = createSeedStore();
let loaded = false;

// Simulated network latency so loading/optimistic states are demoable.
function delay<T>(value: T, ms = 220): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

async function persist(): Promise<void> {
  await saveStore(store);
}

export async function init(): Promise<void> {
  if (loaded) return;
  const persisted = await loadStore();
  // Use persisted data only if it matches the current seed version; otherwise
  // reseed so stale demo data from an earlier build is discarded.
  if (persisted && persisted.version === SEED_VERSION) {
    store = persisted;
  } else {
    store = createSeedStore();
    await persist();
  }
  loaded = true;
}

export async function resetDemoData(): Promise<void> {
  store = createSeedStore();
  await clearStore();
  await persist();
}

// --- access control helpers (the production server-side enforcement) ---------

/** Building/area ids the user is allowed to read. */
function accessibleBuildingIds(user: User): string[] {
  if (user.role === "admin") return store.buildings.map((b) => b.id);
  return user.assignedAreaIds;
}

function buildingIdOfRoom(roomId: string): string | undefined {
  const room = store.rooms.find((r) => r.id === roomId);
  if (!room) return undefined;
  return store.floors.find((f) => f.id === room.floorId)?.buildingId;
}

function assertCanAccessBuilding(user: User, buildingId: string): void {
  if (!accessibleBuildingIds(user).includes(buildingId)) {
    throw new Error("Not authorized for this area.");
  }
}

/** Whether `user` may read inspection `insp` (privacy rule, PRD §3). */
function canSeeInspection(user: User, insp: Inspection): boolean {
  if (user.role === "admin") return true;
  if (user.role === "ra") return insp.raId === user.id;
  // supervisor: any inspection on a room within their assigned areas
  const bId = buildingIdOfRoom(insp.roomId);
  return bId !== undefined && user.assignedAreaIds.includes(bId);
}

// --- users -------------------------------------------------------------------

export async function getUsers(): Promise<User[]> {
  await init();
  return delay(structuredClone(store.users));
}

export async function getUser(id: string): Promise<User | undefined> {
  await init();
  return delay(store.users.find((u) => u.id === id));
}

// --- cycle -------------------------------------------------------------------

export async function getCurrentCycle(): Promise<Cycle> {
  await init();
  return delay(store.cycle);
}

// --- buildings (Today) -------------------------------------------------------

export interface BuildingProgress {
  building: Building;
  total: number; // rooms excluding skipped/inaccessible
  complete: number;
  skipped: number;
}

export async function getAssignedBuildings(
  user: User,
): Promise<BuildingProgress[]> {
  await init();
  const ids = accessibleBuildingIds(user);
  const result = store.buildings
    .filter((b) => ids.includes(b.id))
    .map((building) => {
      const floorIds = store.floors
        .filter((f) => f.buildingId === building.id)
        .map((f) => f.id);
      const rooms = store.rooms.filter((r) => floorIds.includes(r.floorId));
      const skipped = rooms.filter((r) => r.status === "skipped").length;
      const complete = rooms.filter((r) => r.status === "complete").length;
      return {
        building,
        total: rooms.length - skipped,
        complete,
        skipped,
      };
    });
  return delay(result);
}

// --- building detail (Building screen) --------------------------------------

export interface FloorWithRooms {
  floor: Floor;
  rooms: Room[]; // sorted by routeOrder
}

export interface BuildingDetail {
  building: Building;
  floors: FloorWithRooms[];
  /** roomId -> true when its last inspection flagged at least one item. */
  recurringRoomIds: Set<string>;
}

export async function getBuildingDetail(
  user: User,
  buildingId: string,
): Promise<BuildingDetail> {
  await init();
  assertCanAccessBuilding(user, buildingId);
  const building = store.buildings.find((b) => b.id === buildingId);
  if (!building) throw new Error("Building not found.");

  const floors = store.floors
    .filter((f) => f.buildingId === buildingId)
    .map((floor) => ({
      floor,
      rooms: store.rooms
        .filter((r) => r.floorId === floor.id)
        .sort((a, b) => a.routeOrder - b.routeOrder),
    }));

  const recurringRoomIds = new Set(
    store.priorInspections
      .filter((p) => p.flaggedItemIds.length > 0)
      .map((p) => p.roomId),
  );

  return delay({ building, floors, recurringRoomIds });
}

// --- room detail (Room context) ---------------------------------------------

export interface RoomDetail {
  room: Room;
  buildingId: string;
  cycle: Cycle;
  resident: Resident | null;
  template: InspectionTemplate;
  prior: PriorInspection | null;
}

export async function getRoomDetail(
  user: User,
  roomId: string,
): Promise<RoomDetail> {
  await init();
  const bId = buildingIdOfRoom(roomId);
  if (!bId) throw new Error("Room not found.");
  assertCanAccessBuilding(user, bId);

  const room = store.rooms.find((r) => r.id === roomId);
  if (!room) throw new Error("Room not found.");
  const resident = room.currentResidentId
    ? (store.residents.find((r) => r.id === room.currentResidentId) ?? null)
    : null;
  const template = store.templates[0]; // one standard template in this prototype
  const prior =
    store.priorInspections.find((p) => p.roomId === roomId) ?? null;

  return delay({
    room,
    buildingId: bId,
    cycle: store.cycle,
    resident,
    template,
    prior,
  });
}

/** Next not-yet-handled room in walking order after the given room. */
export async function getNextRoom(
  user: User,
  roomId: string,
): Promise<Room | null> {
  await init();
  const current = store.rooms.find((r) => r.id === roomId);
  const buildingId = buildingIdOfRoom(roomId);
  if (!current || !buildingId) return null;
  assertCanAccessBuilding(user, buildingId);
  const floorIds = store.floors
    .filter((f) => f.buildingId === buildingId)
    .map((f) => f.id);
  const candidate = store.rooms
    .filter(
      (r) =>
        floorIds.includes(r.floorId) &&
        r.routeOrder > current.routeOrder &&
        (r.status === "not_started" || r.status === "in_progress"),
    )
    .sort((a, b) => a.routeOrder - b.routeOrder)[0];
  return delay(candidate ?? null);
}

export interface ShiftSummary {
  completed: Room[];
  skipped: Room[];
  remaining: number;
}

/** End-of-shift aggregation across the user's accessible buildings (PRD §5.7). */
export async function getShiftSummary(user: User): Promise<ShiftSummary> {
  await init();
  const buildingIds = accessibleBuildingIds(user);
  const floorIds = store.floors
    .filter((f) => buildingIds.includes(f.buildingId))
    .map((f) => f.id);
  const rooms = store.rooms.filter((r) => floorIds.includes(r.floorId));
  return delay({
    completed: rooms
      .filter((r) => r.status === "complete")
      .sort((a, b) => a.routeOrder - b.routeOrder),
    skipped: rooms
      .filter((r) => r.status === "skipped")
      .sort((a, b) => a.routeOrder - b.routeOrder),
    remaining: rooms.filter(
      (r) => r.status === "not_started" || r.status === "in_progress",
    ).length,
  });
}

// --- writes ------------------------------------------------------------------

export async function setRoomStatus(
  roomId: string,
  status: RoomStatus,
  skipReason?: string,
): Promise<Room> {
  await init();
  const room = store.rooms.find((r) => r.id === roomId);
  if (!room) throw new Error("Room not found.");
  room.status = status;
  room.skipReason = status === "skipped" ? skipReason : undefined;
  await persist();
  return delay(structuredClone(room));
}

/**
 * Submit a confirmed inspection. The `online` flag simulates connectivity:
 * when false, the submission fails and the caller keeps the data to retry
 * (PRD §5.8). On success the inspection is stored and the room marked complete.
 */
export async function submitInspection(
  inspection: Inspection,
  online: boolean,
): Promise<Inspection> {
  await init();
  await delay(null, 350); // network round-trip

  if (!online) {
    const failed: Inspection = { ...inspection, submitStatus: "failed" };
    throw Object.assign(new Error("Network unavailable."), {
      inspection: failed,
    });
  }

  const saved: Inspection = { ...inspection, submitStatus: "submitted" };
  const existing = store.inspections.findIndex((i) => i.id === saved.id);
  if (existing >= 0) store.inspections[existing] = saved;
  else store.inspections.push(saved);

  const room = store.rooms.find((r) => r.id === saved.roomId);
  if (room) room.status = "complete";

  await persist();
  return saved;
}

// --- inspection reads (role-scoped) -----------------------------------------

export async function getVisibleInspections(
  user: User,
): Promise<Inspection[]> {
  await init();
  return delay(
    store.inspections
      .filter((i) => canSeeInspection(user, i))
      .map((i) => structuredClone(i)),
  );
}
