import type {
  Baseline,
  Building,
  Floor,
  Inspection,
  PriorInspection,
  Resident,
  Room,
  Task,
  Template,
  TemplateSection,
  User,
} from "@/types";
import { db } from "./schema";

export const SEED_VERSION = 5;

// --- shared description library (configured in StarRez Web in production) -----

const DESCRIPTIONS: Record<string, string[]> = {
  walls: ["Scuff marks", "Hole / dent", "Peeling paint", "Stain / mark"],
  floor: ["Stain", "Scratch / gouge", "Loose / lifting", "Burn mark"],
  ceiling: ["Water stain", "Crack", "Peeling paint", "Mould spot"],
  bed: ["Stain", "Tear / rip", "Broken frame", "Sagging"],
  desk: ["Scratched surface", "Wobbly / loose", "Drawer broken", "Graffiti"],
  chair: ["Wobbly / loose", "Torn upholstery", "Broken part"],
  wardrobe: ["Door off track", "Missing shelf", "Broken handle", "Scratched"],
  lamp: ["Not working", "Flickering", "Bulb missing", "Cracked fitting"],
  window: ["Won't close", "Cracked glass", "Blind broken", "Seal damaged"],
  door: ["Won't lock", "Handle loose", "Won't close", "Damaged frame"],
  sink: ["Leaking", "Slow drain", "Tap loose", "Cracked basin"],
  toilet: ["Won't flush", "Leaking", "Seat broken", "Continuous run"],
  shower: ["Low pressure", "Leaking", "Mould present", "Drain blocked"],
  smoke: ["Beeping / low battery", "Missing", "Cover open", "Not responding"],
  cleanliness: ["Light clean needed", "Heavy clean needed", "Rubbish left", "Odour"],
  electrical: ["Outlet loose", "Scorch mark", "Exposed wiring", "Not working"],
  heating: ["Not heating", "Leaking", "Noisy", "Thermostat broken"],
  egress: ["Path blocked", "Exit sign out", "Door won't open", "Latch broken"],
  damp: ["Visible mould", "Damp patch", "Musty smell", "Condensation"],
};

function item(id: string, label: string) {
  return { id, label, descriptions: DESCRIPTIONS[id] ?? [] };
}

// Condition checklist — shared by move-in and move-out so item ids align for
// the baseline comparison.
const CONDITION_SECTIONS: TemplateSection[] = [
  { id: "sec_surfaces", label: "Walls & floor", items: [item("walls", "Walls"), item("floor", "Floor"), item("ceiling", "Ceiling")] },
  { id: "sec_furniture", label: "Furniture", items: [item("bed", "Bed / Mattress"), item("desk", "Desk"), item("chair", "Chair"), item("wardrobe", "Wardrobe")] },
  { id: "sec_fixtures", label: "Fixtures", items: [item("lamp", "Lamp / Lighting"), item("window", "Window / Blinds"), item("door", "Door / Lock")] },
  { id: "sec_bathroom", label: "Bathroom", items: [item("sink", "Sink / Tap"), item("toilet", "Toilet"), item("shower", "Shower")] },
  { id: "sec_overall", label: "Safety & overall", items: [item("smoke", "Smoke detector"), item("cleanliness", "Overall cleanliness")] },
];

// Routine — safety-focused.
const ROUTINE_SECTIONS: TemplateSection[] = [
  { id: "sec_safety", label: "Safety", items: [item("smoke", "Smoke detector"), item("electrical", "Electrical / outlets"), item("heating", "Heating")] },
  { id: "sec_egress", label: "Egress & security", items: [item("egress", "Egress / exit path"), item("door", "Door / Lock"), item("window", "Window / Blinds")] },
  { id: "sec_damp", label: "Damp & damage", items: [item("damp", "Damp / mould"), item("walls", "Walls"), item("ceiling", "Ceiling")] },
  { id: "sec_routine_overall", label: "Overall", items: [item("cleanliness", "Overall cleanliness")] },
];

const TEMPLATES: Template[] = [
  { id: "tmpl_movein_std", type: "move_in", roomType: "standard_single", sections: CONDITION_SECTIONS },
  { id: "tmpl_moveout_std", type: "move_out", roomType: "standard_single", sections: CONDITION_SECTIONS },
  { id: "tmpl_routine_std", type: "routine", roomType: "standard_single", sections: ROUTINE_SECTIONS },
];

// --- data factory ------------------------------------------------------------

interface SeedData {
  users: User[];
  buildings: Building[];
  floors: Floor[];
  rooms: Room[];
  residents: Resident[];
  templates: Template[];
  tasks: Task[];
  baselines: Baseline[];
  priorInspections: PriorInspection[];
  inspections: Inspection[];
}

const DUE = "2026-06-03";

// Each: [floorId, number, routeOrder, type, recurring]
type Spec = [string, string, number, Task["type"], boolean];

const HELLERSDORF_ROOMS: Spec[] = [
  ["f_ground", "G04", 1, "move_out", false],
  ["f_ground", "G03", 2, "move_out", false],
  ["f_ground", "G01", 3, "move_in", true],
  ["f_ground", "G02", 4, "routine", false],
  ["f_first", "102", 5, "move_out", false],
  ["f_first", "104", 6, "move_in", false],
  ["f_first", "101", 7, "move_out", true],
  ["f_first", "103", 8, "routine", false],
  ["f_second", "202", 9, "move_out", false],
  ["f_second", "204", 10, "routine", false],
  ["f_second", "201", 11, "move_out", false],
  ["f_second", "203", 12, "routine", false],
];

const MARZAHN_ROOMS: Spec[] = [
  ["f_marzahn_g", "M02", 1, "move_out", false],
  ["f_marzahn_g", "M01", 2, "routine", false],
  ["f_marzahn_g", "M03", 3, "move_out", false],
];

const RESIDENT_NAMES = [
  "Mia Hassan", "Leo Becker", "Ava Nowak", "Noah Fischer",
  "Emma Dubois", "Liam Costa", "Zoe Andersson", "Kai Yamamoto",
  "Nina Petrov", "Omar Haddad", "Sofia Russo", "Lena Vogel",
  "Yusuf Demir", "Clara Moreau",
];

function buildRoomsAndTasks(
  specs: Spec[],
  startResidentIndex: number,
  raId: string,
): { rooms: Room[]; residents: Resident[]; tasks: Task[]; baselines: Baseline[] } {
  const rooms: Room[] = [];
  const residents: Resident[] = [];
  const tasks: Task[] = [];
  const baselines: Baseline[] = [];

  specs.forEach(([floorId, number, routeOrder, type, recurring], i) => {
    const roomId = `r_${number.toLowerCase()}`;
    const residentId = `res_${startResidentIndex + i}`;
    rooms.push({
      id: roomId,
      floorId,
      number,
      routeOrder,
      roomType: "standard_single",
      currentResidentId: residentId,
    });
    residents.push({
      id: residentId,
      name: RESIDENT_NAMES[startResidentIndex + i] ?? "Resident",
      roomId,
    });

    // Move-outs get a stored move-in baseline so the comparison can generate.
    const hasBaseline = type === "move_out";
    if (hasBaseline) {
      // Room 101 carries a pre-existing minor wall scuff at move-in, so its
      // move-out comparison differs from baseline even before new damage.
      const preExisting = number === "101";
      baselines.push({
        roomId,
        inspectionId: `baseline_${roomId}`,
        date: "2025-09-01",
        items: preExisting
          ? {
              walls: { status: "issue", issueType: "damage", severity: "minor", description: "Scuff marks" },
            }
          : {},
      });
    }

    tasks.push({
      id: `task_${roomId}`,
      roomId,
      raId,
      type,
      status: "not_started",
      dueDate: DUE,
      routeOrder,
      flags: { recurring, baselineReady: hasBaseline },
    });
  });

  return { rooms, residents, tasks, baselines };
}

export function createSeed(): SeedData {
  const users: User[] = [
    { id: "u_ra1", name: "Alex Rivera", role: "ra", assignedAreaIds: ["b_hellersdorf", "b_marzahn"] },
    { id: "u_ra2", name: "Jordan Kim", role: "ra", assignedAreaIds: ["b_hellersdorf"] },
    { id: "u_sup", name: "Sam Okafor", role: "supervisor", assignedAreaIds: ["b_hellersdorf", "b_marzahn"] },
    { id: "u_admin", name: "Robin Patel", role: "admin", assignedAreaIds: ["b_hellersdorf", "b_marzahn"] },
  ];

  const buildings: Building[] = [
    { id: "b_hellersdorf", name: "Hellersdorf Hall" },
    { id: "b_marzahn", name: "Marzahn House" },
  ];

  const floors: Floor[] = [
    { id: "f_ground", buildingId: "b_hellersdorf", label: "Ground floor" },
    { id: "f_first", buildingId: "b_hellersdorf", label: "First floor" },
    { id: "f_second", buildingId: "b_hellersdorf", label: "Second floor" },
    { id: "f_marzahn_g", buildingId: "b_marzahn", label: "Ground floor" },
  ];

  const h = buildRoomsAndTasks(HELLERSDORF_ROOMS, 0, "u_ra1");
  const m = buildRoomsAndTasks(MARZAHN_ROOMS, HELLERSDORF_ROOMS.length, "u_ra1");

  // A couple of rooms were inspected by a second RA (Jordan Kim), so a
  // supervisor's area view mixes inspectors. Reassign + pre-complete them.
  const RA2_ROOMS = ["r_204", "r_203"];
  for (const task of h.tasks) {
    if (RA2_ROOMS.includes(task.roomId)) {
      task.raId = "u_ra2";
      task.status = "complete";
    }
  }
  const seededInspections: Inspection[] = RA2_ROOMS.map((roomId, i) => ({
    id: `insp_seed_ra2_${i}`,
    taskId: `task_${roomId}`,
    roomId,
    raId: "u_ra2",
    type: "routine",
    startedAt: "2026-06-01T08:00:00.000Z",
    residentPresent: false,
    items: [],
    outcome: "Pass",
    residentAck: "not_present",
    submitStatus: "submitted",
    syncStatus: "synced",
    confirmedAt: "2026-06-01T08:18:00.000Z",
  }));

  // Demo states for the current RA (Alex): two move-outs already inspected
  // (viewable as done), one room that couldn't be accessed (skipped), and five
  // more rooms with a move-in baseline on record (shown "baseline ready").
  const allTasks = [...h.tasks, ...m.tasks];
  const taskByRoom = new Map(allTasks.map((t) => [t.roomId, t]));

  const DONE_ROOMS = ["r_g04", "r_102"];
  for (const roomId of DONE_ROOMS) {
    const t = taskByRoom.get(roomId);
    if (t) t.status = "complete";
  }
  const skippedTask = taskByRoom.get("r_g03");
  if (skippedTask) {
    skippedTask.status = "could_not_access";
    skippedTask.reason = "No answer; door double-locked.";
  }

  const EXTRA_BASELINE = ["r_g01", "r_g02", "r_104", "r_103", "r_m01"];
  const extraBaselines: Baseline[] = [];
  for (const roomId of EXTRA_BASELINE) {
    const t = taskByRoom.get(roomId);
    if (t) t.flags.baselineReady = true;
    extraBaselines.push({ roomId, inspectionId: `baseline_${roomId}`, date: "2025-09-01", items: {} });
  }

  const ra1Inspections: Inspection[] = DONE_ROOMS.map((roomId, i) => ({
    id: `insp_seed_ra1_${i}`,
    taskId: `task_${roomId}`,
    roomId,
    raId: "u_ra1",
    type: "move_out",
    startedAt: "2026-06-02T07:30:00.000Z",
    residentPresent: false,
    items: [],
    outcome: "Pass",
    residentAck: "not_present",
    submitStatus: "submitted",
    syncStatus: "synced",
    reviewedAt: "2026-06-02T07:45:00.000Z",
    confirmedBy: "u_ra1",
    confirmedAt: "2026-06-02T07:46:00.000Z",
  }));

  const priorInspections: PriorInspection[] = [
    {
      id: "prior_101",
      roomId: "r_101",
      date: "2026-01-16",
      type: "routine",
      outcome: "Maintenance required",
      flaggedItems: [
        // Pre-existing at move-in (matches the move-in baseline) — property's.
        { itemId: "walls", issueType: "damage", severity: "minor", responsibility: "property", description: "Scuff marks", origin: "pre_existing" },
        // Raised during the stay — resident-responsible per the previous notes.
        { itemId: "desk", issueType: "damage", severity: "moderate", responsibility: "resident", description: "Wobbly / loose", origin: "during_stay" },
      ],
    },
    {
      id: "prior_g01",
      roomId: "r_g01",
      date: "2026-02-10",
      type: "routine",
      outcome: "Maintenance required",
      flaggedItems: [
        // Open maintenance the property still owes — to verify at move-in.
        { itemId: "lamp", issueType: "maintenance", severity: "moderate", responsibility: "property", description: "Not working", origin: "pre_existing" },
      ],
    },
    { id: "prior_202", roomId: "r_202", date: "2026-01-17", type: "routine", outcome: "Pass", flaggedItems: [] },
    { id: "prior_g04", roomId: "r_g04", date: "2026-01-15", type: "routine", outcome: "Pass", flaggedItems: [] },
  ];

  return {
    users,
    buildings,
    floors,
    rooms: [...h.rooms, ...m.rooms],
    residents: [...h.residents, ...m.residents],
    templates: TEMPLATES,
    tasks: [...h.tasks, ...m.tasks],
    baselines: [...h.baselines, ...m.baselines, ...extraBaselines],
    priorInspections,
    inspections: [...seededInspections, ...ra1Inspections],
  };
}

// --- (re)seed ----------------------------------------------------------------

async function populate(data: SeedData): Promise<void> {
  await db.transaction(
    "rw",
    [db.users, db.buildings, db.floors, db.rooms, db.residents, db.templates, db.tasks, db.inspections, db.baselines, db.priorInspections, db.meta],
    async () => {
      await Promise.all([
        db.users.bulkPut(data.users),
        db.buildings.bulkPut(data.buildings),
        db.floors.bulkPut(data.floors),
        db.rooms.bulkPut(data.rooms),
        db.residents.bulkPut(data.residents),
        db.templates.bulkPut(data.templates),
        db.tasks.bulkPut(data.tasks),
        db.baselines.bulkPut(data.baselines),
        db.priorInspections.bulkPut(data.priorInspections),
        db.inspections.bulkPut(data.inspections),
        db.meta.put({ key: "seedVersion", value: SEED_VERSION }),
      ]);
    },
  );
}

async function clearAll(): Promise<void> {
  await db.transaction(
    "rw",
    [db.users, db.buildings, db.floors, db.rooms, db.residents, db.templates, db.tasks, db.inspections, db.baselines, db.priorInspections],
    async () => {
      await Promise.all([
        db.users.clear(),
        db.buildings.clear(),
        db.floors.clear(),
        db.rooms.clear(),
        db.residents.clear(),
        db.templates.clear(),
        db.tasks.clear(),
        db.inspections.clear(),
        db.baselines.clear(),
        db.priorInspections.clear(),
      ]);
    },
  );
}

/** Seed once, or re-seed if the stored seed version is stale. */
export async function seedIfNeeded(): Promise<void> {
  const stored = await db.meta.get("seedVersion");
  if (stored && stored.value === SEED_VERSION) return;
  if (stored) await clearAll(); // version changed → wipe stale data before reseeding
  await populate(createSeed());
}

/** "Reset demo data" — wipe everything (incl. inspections/drafts) and re-seed. */
export async function resetDemo(): Promise<void> {
  await clearAll();
  await populate(createSeed());
}
