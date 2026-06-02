// Domain model for the StarRez Mobile Inspections prototype (v2, task-queue).
// Strict types, no `any`.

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

export interface Floor {
  id: string;
  buildingId: string;
  label: string;
}

export interface Room {
  id: string;
  floorId: string;
  number: string;
  /** Walking-route order within the building; deliberately != room number. */
  routeOrder: number;
  roomType: string; // e.g. "standard_single"
  currentResidentId: string | null;
}

export interface Resident {
  id: string;
  name: string;
  roomId: string;
}

// --- Templates (type × room type) -------------------------------------------

export interface TemplateItem {
  id: string;
  label: string;
  descriptions: string[]; // shared description library for this fixture
}

export interface TemplateSection {
  id: string;
  label: string;
  items: TemplateItem[];
}

export type TaskType = "move_in" | "move_out" | "routine";

export interface Template {
  id: string;
  type: TaskType;
  roomType: string;
  sections: TemplateSection[];
}

// --- Tasks (the unit of work) -----------------------------------------------

export type TaskStatus =
  | "not_started"
  | "in_progress"
  | "complete"
  | "skipped"
  | "could_not_access";

export interface TaskFlags {
  recurring: boolean;
  baselineReady: boolean;
}

export interface Task {
  id: string;
  roomId: string;
  raId: string;
  type: TaskType;
  status: TaskStatus;
  dueDate: string; // ISO date
  routeOrder: number;
  flags: TaskFlags;
  /** Reason captured when skipped / could not access. */
  reason?: string;
}

// --- Inspections (what the RA produces) -------------------------------------

export type ItemStatus = "good" | "issue";
export type IssueType = "damage" | "maintenance" | "cleanliness";
export type Responsibility = "resident" | "property";
export type Severity = "minor" | "moderate" | "severe";

export type AnnotationKind = "draw" | "marker" | "arrow";

export interface Annotation {
  kind: AnnotationKind;
  /**
   * Normalised 0..1 coordinates so annotations scale with the image.
   * draw: the freehand path. marker: a single anchor point.
   * arrow: [tail, head].
   */
  points: { x: number; y: number }[];
  label?: string;
  /** Stroke / marker colour (hex). Defaults to the issue red when absent. */
  color?: string;
}

export interface Photo {
  id: string;
  imageDataUrl: string;
  caption: string;
  annotations: Annotation[];
  timestamp: string; // ISO — defensibility
}

/** Resolution metadata recorded when an open issue is verified as fixed. */
export interface ItemResolution {
  resolved: boolean;
  resolvedBy: string; // RA user id
  resolvedAt: string; // ISO
}

export interface InspectionItem {
  itemId: string; // -> TemplateItem.id
  status: ItemStatus;
  issueType: IssueType;
  responsibility: Responsibility;
  severity: Severity;
  chargeable: boolean;
  description: string;
  detail: string;
  photos: Photo[];
  residentComment: string;
  /** Confirmed routing on the review screen. */
  routedTo: "charge" | "work_order" | null;
  /**
   * The open issue carried from the last inspection that this item is
   * verifying. Its presence puts the item into "verify mode": it has no
   * pre-selected status and asks "Is it still an issue?" instead of the
   * generic Good / Issue / N-A control.
   */
  openIssueRef?: PriorFlaggedItem;
  /** Set when the RA confirms the prior open issue is still present this time. */
  carriedOver?: boolean;
  /** Set when the RA marks the prior open issue resolved at this inspection. */
  resolution?: ItemResolution | null;
  /**
   * Set when the RA explicitly marks the item good (the green check, or a bulk
   * mark-good). With status this gives the row's review state: issue → "issue";
   * good + confirmedAt (or a resolution) → "good"; otherwise → "not reviewed".
   * Per-item accountability for the explicit Good action.
   */
  confirmedBy?: string;
  confirmedAt?: string;
}

export type Outcome =
  | "Pass"
  | "Pass with chargeable damage"
  | "Maintenance required"
  | "Cleanliness fail";

export type ResidentAck = "agreed" | "disagreed" | "not_present";
export type SubmitStatus = "pending" | "submitted" | "failed";
export type SyncStatus = "synced" | "pending" | "failed";

export interface Inspection {
  id: string;
  taskId: string;
  roomId: string;
  raId: string;
  type: TaskType;
  startedAt: string;
  residentPresent: boolean;
  items: InspectionItem[];
  outcome: Outcome;
  residentAck: ResidentAck;
  submitStatus: SubmitStatus;
  syncStatus: SyncStatus;
  /** Optional free-text note the RA leaves at review (e.g. context for a future
   *  inspection). Never required; does not affect the outcome. */
  note?: string;
  /** Lightweight audit: when the RA reached the review screen. */
  reviewedAt?: string;
  /** Sign-off audit — who confirmed the inspection and when (captured once at
   *  sign-off, not per item). */
  confirmedBy?: string;
  confirmedAt?: string;
}

/**
 * A stored move-in inspection per room, used for inline baseline state on a
 * move-out and for the comparison report. Holds the item states captured at
 * move-in.
 */
export interface Baseline {
  roomId: string;
  inspectionId: string;
  date: string;
  /** itemId -> the state recorded at move-in. */
  items: Record<string, BaselineItem>;
}

export interface BaselineItem {
  status: ItemStatus;
  issueType?: IssueType;
  severity?: Severity;
  description?: string;
}

/** Where a flagged item's problem originated, which drives responsibility. */
export type IssueOrigin = "pre_existing" | "during_stay";

/** A flagged item recorded on a prior inspection, with its exact detail. */
export interface PriorFlaggedItem {
  itemId: string;
  issueType: IssueType;
  severity: Severity;
  responsibility: Responsibility;
  description: string;
  /**
   * pre_existing — present at move-in; the property/owner is responsible.
   * during_stay — raised during the resident's stay (per the previous notes).
   */
  origin: IssueOrigin;
}

/** A prior (non-baseline) inspection summary used for "last inspection" context. */
export interface PriorInspection {
  id: string;
  roomId: string;
  date: string;
  type: TaskType;
  outcome: Outcome;
  flaggedItems: PriorFlaggedItem[];
}
