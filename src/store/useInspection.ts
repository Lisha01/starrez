import { create } from "zustand";
import type { Inspection, InspectionItem } from "@/types";
import type { TaskContext } from "@/services/api";
import * as api from "@/services/api";

/** Default per-item state: every item starts Good (PRD §7.3 — fast path). */
function defaultItem(itemId: string): InspectionItem {
  return {
    itemId,
    status: "good",
    issueType: "damage",
    responsibility: "resident",
    severity: "minor",
    chargeable: false,
    description: "",
    detail: "",
    photos: [],
    residentComment: "",
    routedTo: null,
  };
}

interface InspectionState {
  draft: Inspection | null;
  context: TaskContext | null;

  /** Begin or resume an inspection for a task; loads any saved draft from Dexie. */
  start: (context: TaskContext, raId: string) => Promise<void>;
  setResidentPresent: (present: boolean) => void;
  updateItem: (itemId: string, patch: Partial<InspectionItem>) => void;
  resetItem: (itemId: string) => void;
  markAllGood: () => void;
  markSectionGood: (itemIds: string[]) => void;
  setResidentAck: (ack: Inspection["residentAck"]) => void;
  setOutcome: (outcome: Inspection["outcome"]) => void;
  clear: () => void;
}

/** Auto-save the current draft to IndexedDB so it survives reload (offline-first). */
function persist(draft: Inspection | null): void {
  if (draft) void api.saveDraft(draft);
}

export const useInspection = create<InspectionState>((set, get) => ({
  draft: null,
  context: null,

  start: async (context, raId) => {
    if (get().draft?.taskId === context.task.id) {
      set({ context });
      return;
    }
    const existing = await api.getDraft(context.task.id);
    if (existing) {
      set({ draft: existing, context });
      return;
    }
    const items = context.template.sections.flatMap((s) => s.items).map((i) => defaultItem(i.id));
    const draft: Inspection = {
      id: crypto.randomUUID(),
      taskId: context.task.id,
      roomId: context.room.id,
      raId,
      type: context.task.type,
      startedAt: new Date().toISOString(),
      residentPresent: false,
      items,
      outcome: "Pass",
      residentAck: "not_present",
      submitStatus: "pending",
      syncStatus: "pending",
    };
    persist(draft);
    set({ draft, context });
  },

  setResidentPresent: (present) =>
    set((s) => {
      if (!s.draft) return s;
      const draft = {
        ...s.draft,
        residentPresent: present,
        residentAck: present ? s.draft.residentAck : "not_present",
      };
      persist(draft);
      return { draft };
    }),

  updateItem: (itemId, patch) =>
    set((s) => {
      if (!s.draft) return s;
      const draft = {
        ...s.draft,
        items: s.draft.items.map((it) => (it.itemId === itemId ? { ...it, ...patch } : it)),
      };
      persist(draft);
      return { draft };
    }),

  resetItem: (itemId) =>
    set((s) => {
      if (!s.draft) return s;
      const draft = {
        ...s.draft,
        items: s.draft.items.map((it) => (it.itemId === itemId ? defaultItem(itemId) : it)),
      };
      persist(draft);
      return { draft };
    }),

  markAllGood: () =>
    set((s) => {
      if (!s.draft) return s;
      const draft = { ...s.draft, items: s.draft.items.map((it) => defaultItem(it.itemId)) };
      persist(draft);
      return { draft };
    }),

  markSectionGood: (itemIds) =>
    set((s) => {
      if (!s.draft) return s;
      const ids = new Set(itemIds);
      const draft = {
        ...s.draft,
        items: s.draft.items.map((it) => (ids.has(it.itemId) ? defaultItem(it.itemId) : it)),
      };
      persist(draft);
      return { draft };
    }),

  setResidentAck: (ack) =>
    set((s) => {
      if (!s.draft) return s;
      const draft = { ...s.draft, residentAck: ack };
      persist(draft);
      return { draft };
    }),

  setOutcome: (outcome) =>
    set((s) => {
      if (!s.draft) return s;
      const draft = { ...s.draft, outcome };
      persist(draft);
      return { draft };
    }),

  clear: () => set({ draft: null, context: null }),
}));
