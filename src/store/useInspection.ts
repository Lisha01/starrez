import { create } from "zustand";
import type { Inspection, InspectionItem, PriorInspection } from "@/types";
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

/**
 * A reset item, preserving any open issue carried from the last inspection so
 * the item stays in "verify mode" (it must not silently fall back to Good).
 */
function freshItem(itemId: string, prior: PriorInspection | null): InspectionItem {
  const open = prior?.flaggedItems.find((f) => f.itemId === itemId);
  return open ? { ...defaultItem(itemId), openIssueRef: open } : defaultItem(itemId);
}

/** Attach openIssueRef to any item that has a last-inspection open issue but
 *  lacks the reference (e.g. a draft created before this existed). */
function attachOpenIssues(items: InspectionItem[], prior: PriorInspection | null): InspectionItem[] {
  const open = new Map((prior?.flaggedItems ?? []).map((f) => [f.itemId, f]));
  if (open.size === 0) return items;
  return items.map((it) =>
    open.has(it.itemId) && !it.openIssueRef ? { ...it, openIssueRef: open.get(it.itemId) } : it,
  );
}

interface InspectionState {
  draft: Inspection | null;
  context: TaskContext | null;

  /** Begin or resume an inspection for a task; loads any saved draft from Dexie. */
  start: (context: TaskContext, raId: string) => Promise<void>;
  setResidentPresent: (present: boolean) => void;
  updateItem: (itemId: string, patch: Partial<InspectionItem>) => void;
  resetItem: (itemId: string) => void;
  /** Verify an open issue: confirm it's still present, carrying its prior details forward. */
  verifyStillIssue: (itemId: string) => void;
  /** Verify an open issue: mark it resolved (fixed) by the given RA. */
  verifyResolved: (itemId: string, resolvedBy: string) => void;
  /** Mark the given not-yet-reviewed good items as explicitly good (bulk Good).
   *  Skips issues, open-issue verify items, and already-confirmed items. */
  confirmItems: (itemIds: string[], by: string) => void;
  /** Revert the given items to not-reviewed (undo a bulk Good). */
  unconfirmItems: (itemIds: string[]) => void;
  /** Set a single item explicitly good, clearing any issue (the row's Good tap). */
  confirmGoodItem: (itemId: string, by: string) => void;
  /** Lightweight audit: record that the RA reached the review screen. */
  markReviewed: () => void;
  /** Optional free-text note left at review. */
  setNote: (note: string) => void;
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
      const items = attachOpenIssues(existing.items, context.prior);
      const draft = items === existing.items ? existing : { ...existing, items };
      if (draft !== existing) persist(draft);
      set({ draft, context });
      return;
    }
    const items = context.template.sections
      .flatMap((s) => s.items)
      .map((i) => freshItem(i.id, context.prior));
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
      const prior = s.context?.prior ?? null;
      const draft = {
        ...s.draft,
        items: s.draft.items.map((it) => (it.itemId === itemId ? freshItem(itemId, prior) : it)),
      };
      persist(draft);
      return { draft };
    }),

  verifyStillIssue: (itemId) =>
    set((s) => {
      if (!s.draft) return s;
      const isMoveOut = s.context?.task.type === "move_out";
      const draft = {
        ...s.draft,
        items: s.draft.items.map((it) => {
          if (it.itemId !== itemId || !it.openIssueRef) return it;
          const o = it.openIssueRef;
          return {
            ...it,
            status: "issue" as const,
            carriedOver: true,
            resolution: null,
            // Carry the prior finding forward so the RA needn't re-enter it.
            issueType: o.issueType,
            severity: o.severity,
            responsibility: o.responsibility,
            description: o.description,
            // Charges are move-out only; resident-responsibility carries the charge.
            chargeable: isMoveOut && o.responsibility === "resident",
            // Fresh evidence required for this inspection — never reuse the old photo.
            photos: [],
          };
        }),
      };
      persist(draft);
      return { draft };
    }),

  verifyResolved: (itemId, resolvedBy) =>
    set((s) => {
      if (!s.draft) return s;
      const draft = {
        ...s.draft,
        items: s.draft.items.map((it) =>
          it.itemId === itemId && it.openIssueRef
            ? {
                ...defaultItem(itemId),
                openIssueRef: it.openIssueRef,
                carriedOver: false,
                resolution: { resolved: true, resolvedBy, resolvedAt: new Date().toISOString() },
              }
            : it,
        ),
      };
      persist(draft);
      return { draft };
    }),

  confirmItems: (itemIds, by) =>
    set((s) => {
      if (!s.draft) return s;
      const ids = new Set(itemIds);
      const at = new Date().toISOString();
      const draft = {
        ...s.draft,
        items: s.draft.items.map((it) =>
          // Only plain, not-yet-confirmed good items; leave issues & open issues.
          ids.has(it.itemId) && it.status === "good" && !it.openIssueRef && !it.confirmedAt
            ? { ...it, confirmedBy: by, confirmedAt: at }
            : it,
        ),
      };
      persist(draft);
      return { draft };
    }),

  unconfirmItems: (itemIds) =>
    set((s) => {
      if (!s.draft) return s;
      const ids = new Set(itemIds);
      const draft = {
        ...s.draft,
        items: s.draft.items.map((it) =>
          ids.has(it.itemId) ? { ...it, confirmedBy: undefined, confirmedAt: undefined } : it,
        ),
      };
      persist(draft);
      return { draft };
    }),

  confirmGoodItem: (itemId, by) =>
    set((s) => {
      if (!s.draft) return s;
      const prior = s.context?.prior ?? null;
      const at = new Date().toISOString();
      const draft = {
        ...s.draft,
        items: s.draft.items.map((it) =>
          it.itemId === itemId ? { ...freshItem(itemId, prior), confirmedBy: by, confirmedAt: at } : it,
        ),
      };
      persist(draft);
      return { draft };
    }),

  markReviewed: () =>
    set((s) => {
      if (!s.draft || s.draft.reviewedAt) return s;
      const draft = { ...s.draft, reviewedAt: new Date().toISOString() };
      persist(draft);
      return { draft };
    }),

  setNote: (note) =>
    set((s) => {
      if (!s.draft) return s;
      const draft = { ...s.draft, note };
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
