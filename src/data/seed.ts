import type {
  Building,
  Cycle,
  Floor,
  Inspection,
  InspectionTemplate,
  PriorInspection,
  Resident,
  Room,
  User,
} from "@/types";

/**
 * The full mock store. The seed factory below returns a fresh copy so the
 * "reset demo data" action can rebuild from scratch.
 */
export interface DataStore {
  /** Bump to invalidate persisted demo data when the seed/shape changes. */
  version: number;
  cycle: Cycle;
  users: User[];
  buildings: Building[];
  floors: Floor[];
  rooms: Room[];
  residents: Resident[];
  templates: InspectionTemplate[];
  priorInspections: PriorInspection[];
  inspections: Inspection[];
}

export const SEED_VERSION = 3;

const CYCLE: Cycle = {
  id: "cycle_moveout_2026",
  name: "Move-out — May 2026",
  type: "Move-out",
  dueDate: "2026-06-02",
};

const STANDARD_TEMPLATE: InspectionTemplate = {
  id: "tmpl_standard",
  name: "Standard single room",
  items: [
    { id: "walls", label: "Walls", cannedDescriptions: ["Scuff marks", "Hole / dent", "Peeling paint", "Stain / mark"] },
    { id: "floor", label: "Floor", cannedDescriptions: ["Stain", "Scratch / gouge", "Loose / lifting", "Burn mark"] },
    { id: "bed", label: "Bed / Mattress", cannedDescriptions: ["Stain", "Tear / rip", "Broken frame", "Sagging"] },
    { id: "desk", label: "Desk", cannedDescriptions: ["Scratched surface", "Wobbly / loose", "Drawer broken", "Graffiti"] },
    { id: "chair", label: "Chair", cannedDescriptions: ["Wobbly / loose", "Torn upholstery", "Broken part"] },
    { id: "wardrobe", label: "Wardrobe", cannedDescriptions: ["Door off track", "Missing shelf", "Broken handle", "Scratched"] },
    { id: "lamp", label: "Lamp / Lighting", cannedDescriptions: ["Not working", "Flickering", "Bulb missing", "Cracked fitting"] },
    { id: "window", label: "Window / Blinds", cannedDescriptions: ["Won't close", "Cracked glass", "Blind broken", "Seal damaged"] },
    { id: "door", label: "Door / Lock", cannedDescriptions: ["Won't lock", "Handle loose", "Won't close", "Damaged frame"] },
    { id: "sink", label: "Sink / Tap", cannedDescriptions: ["Leaking", "Slow drain", "Tap loose", "Cracked basin"] },
    { id: "toilet", label: "Toilet", cannedDescriptions: ["Won't flush", "Leaking", "Seat broken", "Continuous run"] },
    { id: "shower", label: "Shower", cannedDescriptions: ["Low pressure", "Leaking", "Mould present", "Drain blocked"] },
    { id: "smoke", label: "Smoke detector", cannedDescriptions: ["Beeping / low battery", "Missing", "Cover open", "Not responding"] },
    { id: "cleanliness", label: "Overall cleanliness", cannedDescriptions: ["Light clean needed", "Heavy clean needed", "Rubbish left", "Odour"] },
  ],
};

// Rooms: routeOrder (the walking route) is deliberately NOT room-number order.
// Each row: [floorId, number, routeOrder]
const ROOM_LAYOUT: [string, string, number][] = [
  ["f_ground", "G04", 1],
  ["f_ground", "G03", 2],
  ["f_ground", "G01", 3],
  ["f_ground", "G02", 4],
  ["f_first", "102", 5],
  ["f_first", "104", 6],
  ["f_first", "101", 7],
  ["f_first", "103", 8],
  ["f_second", "202", 9],
  ["f_second", "204", 10],
  ["f_second", "201", 11],
  ["f_second", "203", 12],
];

const RESIDENT_NAMES = [
  "Mia Hassan", "Leo Becker", "Ava Nowak", "Noah Fischer",
  "Emma Dubois", "Liam Costa", "Zoe Andersson", "Kai Yamamoto",
  "Nina Petrov", "Omar Haddad", "Sofia Russo",
];

export function createSeedStore(): DataStore {
  const users: User[] = [
    { id: "u_ra1", name: "Alex Rivera", role: "ra", assignedAreaIds: ["b_hellersdorf"] },
    { id: "u_ra2", name: "Jordan Kim", role: "ra", assignedAreaIds: ["b_hellersdorf"] },
    { id: "u_sup", name: "Sam Okafor", role: "supervisor", assignedAreaIds: ["b_hellersdorf"] },
    { id: "u_admin", name: "Robin Patel", role: "admin", assignedAreaIds: ["b_hellersdorf"] },
  ];

  const buildings: Building[] = [
    { id: "b_hellersdorf", name: "Hellersdorf Hall" },
  ];

  const floors: Floor[] = [
    { id: "f_ground", buildingId: "b_hellersdorf", label: "Ground floor" },
    { id: "f_first", buildingId: "b_hellersdorf", label: "First floor" },
    { id: "f_second", buildingId: "b_hellersdorf", label: "Second floor" },
  ];

  const rooms: Room[] = ROOM_LAYOUT.map(([floorId, number, routeOrder], i) => ({
    id: `r_${number.toLowerCase()}`,
    floorId,
    number,
    type: "Standard single",
    routeOrder,
    status: "not_started",
    // Leave the last room vacant to exercise the "no resident" path.
    currentResidentId: i < RESIDENT_NAMES.length ? `res_${i}` : null,
  }));

  const residents: Resident[] = RESIDENT_NAMES.map((name, i) => ({
    id: `res_${i}`,
    name,
    roomId: rooms[i].id,
  }));

  // Prior inspections. Room 101 has flagged items last time so a recurring
  // badge appears (desk + walls). A couple of others passed cleanly.
  const priorInspections: PriorInspection[] = [
    {
      id: "prior_101",
      roomId: "r_101",
      date: "2026-01-16",
      outcome: "Maintenance required",
      flaggedItemIds: ["desk", "walls"],
    },
    {
      id: "prior_g01",
      roomId: "r_g01",
      date: "2026-01-15",
      outcome: "Pass with chargeable damage",
      flaggedItemIds: ["chair"],
    },
    {
      id: "prior_202",
      roomId: "r_202",
      date: "2026-01-17",
      outcome: "Pass",
      flaggedItemIds: [],
    },
  ];

  // Pre-existing submitted inspections owned by different RAs, so role-scoped
  // reads are observable: RA1 sees only their own; Supervisor/Admin see both.
  const inspections: Inspection[] = [
    {
      id: "insp_seed_ra1",
      roomId: "r_g03",
      raId: "u_ra1",
      startedAt: "2026-05-29T08:10:00.000Z",
      residentPresent: false,
      items: [],
      outcome: "Pass",
      residentAck: "not_present",
      submitStatus: "submitted",
    },
    {
      id: "insp_seed_ra2",
      roomId: "r_g04",
      raId: "u_ra2",
      startedAt: "2026-05-29T08:25:00.000Z",
      residentPresent: false,
      items: [],
      outcome: "Pass",
      residentAck: "not_present",
      submitStatus: "submitted",
    },
  ];
  // Reflect those completed inspections in room status.
  for (const insp of inspections) {
    const room = rooms.find((r) => r.id === insp.roomId);
    if (room) room.status = "complete";
  }

  return {
    version: SEED_VERSION,
    cycle: CYCLE,
    users,
    buildings,
    floors,
    rooms,
    residents,
    templates: [STANDARD_TEMPLATE],
    priorInspections,
    inspections,
  };
}
