import { create } from "zustand";
import type {
  Inspection,
  InspectionItem,
  InspectionTemplate,
  PriorInspection,
  Resident,
  Room,
} from "@/types";
import type { RoomDetail } from "@/services/api";

/** Default per-item state: every item starts OK (PRD §5.4 — favour speed). */
function defaultItem(itemId: string): InspectionItem {
  return {
    itemId,
    status: "ok",
    type: "damage",
    severity: "minor",
    chargeable: false,
    description: "",
    detail: "",
    photos: [],
    residentComment: "",
  };
}

interface InspectionState {
  draft: Inspection | null;
  template: InspectionTemplate | null;
  prior: PriorInspection | null;
  room: Room | null;
  resident: Resident | null;

  /** Begin (or resume) an inspection for a room. */
  start: (detail: RoomDetail, raId: string) => void;
  setResidentPresent: (present: boolean) => void;
  updateItem: (itemId: string, patch: Partial<InspectionItem>) => void;
  resetItem: (itemId: string) => void;
  setResidentAck: (ack: Inspection["residentAck"]) => void;
  setOutcome: (outcome: Inspection["outcome"]) => void;
  setSubmitStatus: (status: Inspection["submitStatus"]) => void;
  clear: () => void;
}

export const useInspection = create<InspectionState>((set, get) => ({
  draft: null,
  template: null,
  prior: null,
  room: null,
  resident: null,

  start: (detail, raId) => {
    const existing = get().draft;
    // Resume if we already hold a draft for this room (e.g. context -> back).
    if (existing && existing.roomId === detail.room.id) {
      set({
        template: detail.template,
        prior: detail.prior,
        room: detail.room,
        resident: detail.resident,
      });
      return;
    }
    const draft: Inspection = {
      id: crypto.randomUUID(),
      roomId: detail.room.id,
      raId,
      startedAt: new Date().toISOString(),
      residentPresent: false,
      items: detail.template.items.map((t) => defaultItem(t.id)),
      outcome: "Pass",
      residentAck: "not_present",
      submitStatus: "pending",
    };
    set({
      draft,
      template: detail.template,
      prior: detail.prior,
      room: detail.room,
      resident: detail.resident,
    });
  },

  setResidentPresent: (present) =>
    set((s) =>
      s.draft
        ? {
            draft: {
              ...s.draft,
              residentPresent: present,
              residentAck: present ? s.draft.residentAck : "not_present",
            },
          }
        : s,
    ),

  updateItem: (itemId, patch) =>
    set((s) =>
      s.draft
        ? {
            draft: {
              ...s.draft,
              items: s.draft.items.map((it) =>
                it.itemId === itemId ? { ...it, ...patch } : it,
              ),
            },
          }
        : s,
    ),

  resetItem: (itemId) =>
    set((s) =>
      s.draft
        ? {
            draft: {
              ...s.draft,
              items: s.draft.items.map((it) =>
                it.itemId === itemId ? defaultItem(itemId) : it,
              ),
            },
          }
        : s,
    ),

  setResidentAck: (ack) =>
    set((s) => (s.draft ? { draft: { ...s.draft, residentAck: ack } } : s)),

  setOutcome: (outcome) =>
    set((s) => (s.draft ? { draft: { ...s.draft, outcome } } : s)),

  setSubmitStatus: (status) =>
    set((s) => (s.draft ? { draft: { ...s.draft, submitStatus: status } } : s)),

  clear: () =>
    set({ draft: null, template: null, prior: null, room: null, resident: null }),
}));
