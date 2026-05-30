// Domain model for the StarRez Mobile Inspections prototype.
// Mirrors the data model in the build spec. Strict types, no `any`.

export type Role = "ra" | "supervisor" | "admin";

export interface User {
  id: string;
  name: string;
  role: Role;
  assignedAreaIds: string[]; // area == building id in this prototype
}

export interface Building {
  id: string;
  name: string;
}

/** The active inspection cycle (move-in / move-out / routine). */
export interface Cycle {
  id: string;
  name: string; // e.g. "Move-out — May 2026"
  type: string; // e.g. "Move-out"
  dueDate: string; // ISO date
}

export interface Floor {
  id: string;
  buildingId: string;
  label: string;
}

export type RoomStatus =
  | "not_started"
  | "in_progress"
  | "complete"
  | "skipped";

export interface Room {
  id: string;
  floorId: string;
  number: string;
  /** Room type, e.g. "Standard single". */
  type: string;
  /** Walking-route order within the building; deliberately != room number. */
  routeOrder: number;
  status: RoomStatus;
  currentResidentId: string | null;
  /** Reason captured when a room is skipped / could not be accessed. */
  skipReason?: string;
}

export interface Resident {
  id: string;
  name: string;
  roomId: string;
}

export interface TemplateItem {
  id: string;
  label: string;
  cannedDescriptions: string[];
}

export interface InspectionTemplate {
  id: string;
  name: string;
  items: TemplateItem[];
}

export interface PriorInspection {
  id: string;
  roomId: string;
  date: string; // ISO date
  outcome: Outcome;
  flaggedItemIds: string[];
}

// --- Inspection (the thing the RA produces) ---

export type ItemStatus = "ok" | "issue" | "na";
export type IssueType = "damage" | "maintenance" | "cleanliness";
export type Severity = "minor" | "moderate" | "severe";

export type AnnotationKind = "draw" | "marker";

export interface Annotation {
  kind: AnnotationKind;
  /** Normalised 0..1 coordinates so annotations scale with the image. */
  points: { x: number; y: number }[];
  label?: string; // text shown for marker annotations / a11y list
}

export interface Photo {
  id: string;
  imageDataUrl: string;
  caption: string;
  annotations: Annotation[];
}

export interface InspectionItem {
  itemId: string; // -> TemplateItem.id
  status: ItemStatus;
  type: IssueType;
  severity: Severity;
  chargeable: boolean;
  description: string; // chosen from cannedDescriptions
  detail: string; // optional free text
  photos: Photo[];
  residentComment: string;
}

export type Outcome =
  | "Pass"
  | "Pass with chargeable damage"
  | "Maintenance required"
  | "Cleanliness fail";

export type ResidentAck = "agreed" | "disagreed" | "not_present";

export type SubmitStatus = "pending" | "submitted" | "failed";

export interface Inspection {
  id: string;
  roomId: string;
  raId: string;
  startedAt: string; // ISO
  residentPresent: boolean;
  items: InspectionItem[];
  outcome: Outcome;
  residentAck: ResidentAck;
  submitStatus: SubmitStatus;
}
