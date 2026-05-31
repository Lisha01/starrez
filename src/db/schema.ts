import Dexie, { type EntityTable } from "dexie";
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
  User,
} from "@/types";

/**
 * The local IndexedDB store (via Dexie). This is what makes the app offline:
 * tasks, templates, libraries, residents, baselines, and drafts all live here,
 * so the RA can complete inspections with no network. The mock API in
 * `services/api.ts` reads/writes through these tables; a real StarRez backend
 * would replace that module and sync would push these records server-side.
 */
export class InspectionsDB extends Dexie {
  users!: EntityTable<User, "id">;
  buildings!: EntityTable<Building, "id">;
  floors!: EntityTable<Floor, "id">;
  rooms!: EntityTable<Room, "id">;
  residents!: EntityTable<Resident, "id">;
  templates!: EntityTable<Template, "id">;
  tasks!: EntityTable<Task, "id">;
  inspections!: EntityTable<Inspection, "id">;
  baselines!: EntityTable<Baseline, "roomId">;
  priorInspections!: EntityTable<PriorInspection, "id">;
  meta!: EntityTable<{ key: string; value: number | string }, "key">;

  constructor() {
    super("starrez-inspections-v2");
    this.version(1).stores({
      users: "id, role",
      buildings: "id",
      floors: "id, buildingId",
      rooms: "id, floorId",
      residents: "id, roomId",
      templates: "id, type, roomType",
      tasks: "id, raId, roomId, status, routeOrder",
      inspections: "id, taskId, roomId, raId, syncStatus, submitStatus",
      baselines: "roomId",
      priorInspections: "id, roomId",
      meta: "key",
    });
  }
}

export const db = new InspectionsDB();
