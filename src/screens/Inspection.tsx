import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useInspection } from "@/store/useInspection";
import { recurringItemIds } from "@/lib/recurring";
import { validateItem, hasIssueData } from "@/lib/validation";
import { TYPE_LABEL, SEVERITY_LABEL } from "@/lib/labels";
import { usePageChrome } from "@/hooks/usePageChrome";
import * as api from "@/services/api";
import type { InspectionItem, ItemStatus } from "@/types";
import StatusControl from "@/components/StatusControl";
import ItemEditor from "@/components/ItemEditor";
import Modal from "@/components/Modal";
import { RecurringBadge } from "@/components/badges";
import { ChevronDown, AlertIcon } from "@/components/icons";

export default function Inspection() {
  const { roomId = "" } = useParams();
  const navigate = useNavigate();
  const draft = useInspection((s) => s.draft);
  const template = useInspection((s) => s.template);
  const room = useInspection((s) => s.room);
  const prior = useInspection((s) => s.prior);
  const updateItem = useInspection((s) => s.updateItem);
  const resetItem = useInspection((s) => s.resetItem);

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [discard, setDiscard] = useState<{ itemId: string; next: ItemStatus } | null>(null);
  const initedRef = useRef(false);

  useEffect(() => {
    if (room && room.status === "not_started") {
      void api.setRoomStatus(room.id, "in_progress");
    }
  }, [room]);

  // Expand any items that are already flagged when arriving (e.g. on return).
  useEffect(() => {
    if (draft && !initedRef.current) {
      initedRef.current = true;
      const open = draft.items.filter((i) => i.status === "issue").map((i) => i.itemId);
      if (open.length) setExpanded(new Set(open));
    }
  }, [draft]);

  usePageChrome(room ? `Room ${room.number} · Inspect` : "Inspection", {
    subtitle: "Every item starts OK — open one only if there's a problem",
    back: `/room/${roomId}`,
  });

  if (!draft || !template || !room || draft.roomId !== roomId) {
    navigate(`/room/${roomId}`, { replace: true });
    return null;
  }

  const recurring = recurringItemIds(prior);
  const itemsById = new Map(draft.items.map((i) => [i.itemId, i]));
  const flaggedCount = draft.items.filter((i) => i.status === "issue").length;

  function collapse(itemId: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.delete(itemId);
      return next;
    });
  }

  function toggleExpand(itemId: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(itemId) ? next.delete(itemId) : next.add(itemId);
      return next;
    });
  }

  function applyStatus(itemId: string, next: ItemStatus) {
    if (next === "issue") {
      updateItem(itemId, { status: "issue" });
      setExpanded((prev) => new Set(prev).add(itemId));
    } else {
      resetItem(itemId); // clears any issue data back to default OK
      if (next === "na") updateItem(itemId, { status: "na" });
      collapse(itemId);
    }
  }

  function changeStatus(item: InspectionItem, next: ItemStatus) {
    // Confirm before discarding entered issue data.
    if (item.status === "issue" && next !== "issue" && hasIssueData(item)) {
      setDiscard({ itemId: item.itemId, next });
      return;
    }
    applyStatus(item.itemId, next);
  }

  return (
    <div>
      <ul className="divide-y divide-slate-200 pb-28">
        {template.items.map((t) => {
          const item = itemsById.get(t.id) as InspectionItem;
          const isRecurring = recurring.has(t.id);
          const isIssue = item.status === "issue";
          const isExpanded = expanded.has(t.id);
          const validation = validateItem(item);
          const chip = `${TYPE_LABEL[item.type]} · ${SEVERITY_LABEL[item.severity]}${
            item.chargeable ? " · Chargeable" : ""
          }`;
          return (
            <li key={t.id}>
              <div className="p-4">
                <div className="mb-2 flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{t.label}</span>
                  {isRecurring && <RecurringBadge />}
                  {isIssue && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(t.id)}
                      aria-expanded={isExpanded}
                      className="ml-auto inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-brand hover:bg-brand-50"
                    >
                      {isExpanded ? "Collapse" : "Edit"}
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                      />
                    </button>
                  )}
                </div>

                {/* summary chip when an issue is collapsed */}
                {isIssue && !isExpanded && (
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {chip}
                    </span>
                    {item.description && (
                      <span className="text-xs text-slate-500">{item.description}</span>
                    )}
                    {!validation.valid && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-issue">
                        <AlertIcon className="h-3.5 w-3.5" />
                        Needs {validation.missing.join(" and ")}
                      </span>
                    )}
                  </div>
                )}

                <StatusControl
                  itemLabel={t.label}
                  value={item.status}
                  onChange={(status) => changeStatus(item, status)}
                />
              </div>

              {isIssue && isExpanded && (
                <ItemEditor
                  item={item}
                  template={t}
                  residentPresent={draft.residentPresent}
                  onPatch={(patch) => updateItem(t.id, patch)}
                  onOpenResidentMode={() => navigate(`/room/${roomId}/resident/${t.id}`)}
                  onDone={() => collapse(t.id)}
                />
              )}
            </li>
          );
        })}
      </ul>

      {/* sticky confirm bar — always available; the Outcome screen gates confirm */}
      <div className="sticky bottom-0 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="mb-2 text-center text-sm font-medium text-slate-600" aria-live="polite">
          {flaggedCount === 0
            ? "No issues — all items OK"
            : `${flaggedCount} issue${flaggedCount === 1 ? "" : "s"} flagged`}
        </p>
        <button
          type="button"
          onClick={() => navigate(`/room/${roomId}/outcome`)}
          className="min-h-12 w-full rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-600"
        >
          Review &amp; confirm
        </button>
      </div>

      <Modal
        open={discard !== null}
        title="Discard this issue?"
        onClose={() => setDiscard(null)}
      >
        <p className="text-sm text-slate-600">
          You've entered details for this item. Changing the status will discard
          them.
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setDiscard(null)}
            className="min-h-11 flex-1 rounded-lg border border-slate-300 font-semibold text-slate-700"
          >
            Keep editing
          </button>
          <button
            type="button"
            onClick={() => {
              if (discard) applyStatus(discard.itemId, discard.next);
              setDiscard(null);
            }}
            className="min-h-11 flex-1 rounded-lg bg-issue font-semibold text-white"
          >
            Discard
          </button>
        </div>
      </Modal>
    </div>
  );
}
