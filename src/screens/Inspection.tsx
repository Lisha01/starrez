import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useInspection } from "@/store/useInspection";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { hasIssueData, isUnresolvedVerify } from "@/lib/validation";
import { TYPE_LABEL, SEVERITY_LABEL } from "@/lib/labels";
import * as api from "@/services/api";
import type { InspectionItem, ItemStatus, TemplateItem } from "@/types";
import StatusControl from "@/components/StatusControl";
import VerifyControl, { type VerifyState } from "@/components/VerifyControl";
import ItemEditor from "@/components/ItemEditor";
import Modal from "@/components/Modal";
import { RecurringBadge } from "@/components/badges";
import { CheckIcon } from "@/components/icons";

const BASELINE_LABEL: Record<ItemStatus, string> = { good: "good", issue: "issue", na: "N/A" };

/** Initials for the resolution attribution, e.g. "Alex Rivera" → "AR". */
function initials(name: string): string {
  return name.trim().split(/\s+/).map((w) => w[0]?.toUpperCase() ?? "").join("").slice(0, 3);
}

export default function Inspection() {
  const { taskId = "" } = useParams();
  const navigate = useNavigate();
  const draft = useInspection((s) => s.draft);
  const ctx = useInspection((s) => s.context);
  const updateItem = useInspection((s) => s.updateItem);
  const resetItem = useInspection((s) => s.resetItem);
  const verifyStillIssue = useInspection((s) => s.verifyStillIssue);
  const verifyResolved = useInspection((s) => s.verifyResolved);
  const markAllGood = useInspection((s) => s.markAllGood);
  const markSectionGood = useInspection((s) => s.markSectionGood);
  const currentUser = useSession((s) => s.currentUser);
  const users = useSession((s) => s.users);

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [discard, setDiscard] = useState<{ itemId: string; next: ItemStatus } | null>(null);
  const inited = useRef(false);

  useEffect(() => {
    if (ctx && ctx.task.status === "not_started") void api.setTaskStatus(ctx.task.id, "in_progress");
  }, [ctx]);

  useEffect(() => {
    if (draft && !inited.current) {
      inited.current = true;
      const open = draft.items.filter((i) => i.status === "issue").map((i) => i.itemId);
      if (open.length) setExpanded(new Set(open));
    }
  }, [draft]);

  usePageChrome(ctx ? `Room ${ctx.room.number} · Inspect` : "Inspection", {
    subtitle: "Items default to Good — open one to flag a problem",
    back: `/task/${taskId}`,
  });

  if (!draft || !ctx || draft.taskId !== taskId) {
    navigate(`/task/${taskId}`, { replace: true });
    return null;
  }

  const isMoveOut = ctx.task.type === "move_out";
  const baselineItems = ctx.baseline?.items ?? {};
  const priorByItem = new Map((ctx.prior?.flaggedItems ?? []).map((f) => [f.itemId, f]));
  const byId = new Map(draft.items.map((i) => [i.itemId, i]));
  const flaggedCount = draft.items.filter((i) => i.status === "issue").length;
  const unresolvedCount = draft.items.filter(isUnresolvedVerify).length;
  // An open editor means an item is still being edited / not saved.
  const hasOpenEditor = expanded.size > 0;

  function collapse(id: string) {
    setExpanded((p) => { const n = new Set(p); n.delete(id); return n; });
  }
  function toggle(id: string) {
    setExpanded((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function applyStatus(id: string, next: ItemStatus) {
    if (next === "issue") {
      // Flagged items default to the property's responsibility / not chargeable;
      // turning on "Chargeable to resident" in the editor flips responsibility.
      updateItem(id, { status: "issue", responsibility: "property", chargeable: false });
      setExpanded((p) => new Set(p).add(id));
    } else { resetItem(id); if (next === "na") updateItem(id, { status: "na" }); collapse(id); }
  }
  function changeStatus(it: InspectionItem, next: ItemStatus) {
    if (it.status === "issue" && next !== "issue" && hasIssueData(it)) { setDiscard({ itemId: it.itemId, next }); return; }
    applyStatus(it.itemId, next);
  }

  return (
    <div>
      <div className="border-b border-slate-200 p-3">
        <button
          type="button"
          onClick={markAllGood}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-ok bg-green-50 font-semibold text-green-800 hover:bg-green-100"
        >
          <CheckIcon className="h-5 w-5" />
          Mark all good
        </button>
      </div>

      <div className="pb-28">
        {ctx.template.sections.map((section) => (
          <section key={section.id}>
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2">
              <h2 className="text-sm font-bold text-slate-700">{section.label}</h2>
              <button
                type="button"
                onClick={() => markSectionGood(section.items.map((i) => i.id))}
                className="min-h-9 rounded-md px-2 text-xs font-semibold text-brand hover:bg-brand-50"
              >
                Mark section good
              </button>
            </div>
            <ul className="divide-y divide-slate-200">
              {section.items.map((t: TemplateItem) => {
                const item = byId.get(t.id) as InspectionItem;
                const isIssue = item.status === "issue";
                const isOpen = expanded.has(t.id);
                const chip = `${TYPE_LABEL[item.issueType]} · ${SEVERITY_LABEL[item.severity]}${item.chargeable ? " · Chargeable" : ""}`;
                const baseState = isMoveOut ? (baselineItems[t.id]?.status ?? "good") : null;
                const baseDesc = baselineItems[t.id]?.description;

                // Verify mode: an open issue carried from the last inspection.
                const open = item.openIssueRef ?? priorByItem.get(t.id) ?? null;
                const verifyState: VerifyState = item.resolution?.resolved
                  ? "fixed"
                  : isIssue
                    ? "issue"
                    : "unresolved";
                const resolverName =
                  users.find((u) => u.id === item.resolution?.resolvedBy)?.name ?? currentUser?.name ?? "RA";

                const issueChip = (
                  <button
                    type="button"
                    onClick={() => toggle(t.id)}
                    aria-label={`Edit ${t.label} issue`}
                    className="mb-2 flex flex-wrap items-center gap-2 text-left"
                  >
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{chip}</span>
                    {item.description && <span className="text-xs text-slate-500">{item.description}</span>}
                    <span className="text-xs font-semibold text-brand">Edit</span>
                  </button>
                );

                return (
                  <li key={t.id}>
                    <div className="p-4">
                      <div className="mb-1 flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{t.label}</span>
                        {open && <RecurringBadge />}
                      </div>

                      {/* move-in baseline state, with the exact pre-existing problem */}
                      {isMoveOut && (
                        <p className="mb-1 text-xs text-violet-800">
                          Move-in baseline: <span className="font-semibold">{BASELINE_LABEL[baseState ?? "good"]}</span>
                          {baseState === "issue" && baseDesc ? ` — ${baseDesc}` : ""}
                          {baseState === "issue" ? " · pre-existing, property's" : ""}
                          {ctx.baseline ? "" : " (no baseline)"}
                        </p>
                      )}

                      {open ? (
                        <>
                          <VerifyControl
                            prior={open}
                            itemLabel={t.label}
                            state={verifyState}
                            resolvedByLabel={initials(resolverName)}
                            onStillIssue={() => { verifyStillIssue(t.id); setExpanded((p) => new Set(p).add(t.id)); }}
                            onFixed={() => { verifyResolved(t.id, currentUser?.id ?? draft.raId); collapse(t.id); }}
                          />
                          {isIssue && !isOpen && <div className="mt-2">{issueChip}</div>}
                        </>
                      ) : (
                        <>
                          {isIssue && !isOpen && issueChip}
                          <StatusControl itemLabel={t.label} value={item.status} onChange={(s) => changeStatus(item, s)} />
                        </>
                      )}
                    </div>

                    {isIssue && isOpen && (
                      <ItemEditor
                        item={item}
                        template={t}
                        residentPresent={draft.residentPresent}
                        chargeableAllowed={isMoveOut}
                        carriedOver={!!item.carriedOver}
                        onPatch={(patch) => updateItem(t.id, patch)}
                        onOpenResidentMode={() => navigate(`/task/${taskId}/resident/${t.id}`)}
                        onSave={() => collapse(t.id)}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <div className="sticky bottom-0 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p
          className={`mb-2 text-center text-sm font-medium ${hasOpenEditor || unresolvedCount > 0 ? "text-amber-800" : "text-slate-600"}`}
          aria-live="polite"
        >
          {hasOpenEditor
            ? "Save the open item to continue"
            : unresolvedCount > 0
              ? `${unresolvedCount} open issue${unresolvedCount === 1 ? "" : "s"} to verify`
              : flaggedCount === 0
                ? "All items good"
                : `${flaggedCount} issue${flaggedCount === 1 ? "" : "s"} flagged`}
        </p>
        <button
          type="button"
          disabled={hasOpenEditor}
          onClick={() => navigate(`/task/${taskId}/review`)}
          className="min-h-12 w-full rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-600 disabled:opacity-40"
        >
          Review &amp; confirm
        </button>
      </div>

      <Modal open={discard !== null} title="Discard this issue?" onClose={() => setDiscard(null)}>
        <p className="text-sm text-slate-600">You've entered details for this item. Changing the status will discard them.</p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => setDiscard(null)} className="min-h-11 flex-1 rounded-lg border border-slate-300 font-semibold text-slate-700">Keep editing</button>
          <button type="button" onClick={() => { if (discard) applyStatus(discard.itemId, discard.next); setDiscard(null); }} className="min-h-11 flex-1 rounded-lg bg-issue font-semibold text-white">Discard</button>
        </div>
      </Modal>
    </div>
  );
}
