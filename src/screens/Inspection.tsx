import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useInspection } from "@/store/useInspection";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { isUnresolvedVerify } from "@/lib/validation";
import { TYPE_LABEL, SEVERITY_LABEL } from "@/lib/labels";
import * as api from "@/services/api";
import type { InspectionItem, TemplateItem } from "@/types";
import VerifyControl, { type VerifyState } from "@/components/VerifyControl";
import ItemEditor from "@/components/ItemEditor";
import { RecurringBadge } from "@/components/badges";
import { CheckIcon, AlertIcon } from "@/components/icons";

/** Initials for the resolution attribution, e.g. "Alex Rivera" → "AR". */
function initials(name: string): string {
  return name.trim().split(/\s+/).map((w) => w[0]?.toUpperCase() ?? "").join("").slice(0, 3);
}

/** One-line summary for a flagged item, e.g. "Not working · Maintenance · Moderate · 1 photo". */
function issueSummary(item: InspectionItem, label: string): string {
  const n = item.photos.length;
  return [
    item.description || label,
    TYPE_LABEL[item.issueType],
    SEVERITY_LABEL[item.severity],
    item.chargeable ? "Chargeable" : null,
    n ? `${n} photo${n === 1 ? "" : "s"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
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

  // Which items have their editor open. Opening never changes status on its
  // own — a tap just reveals the editor; the item only becomes an issue when
  // the RA saves it, so an accidental tap can't create a phantom issue.
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (ctx && ctx.task.status === "not_started") void api.setTaskStatus(ctx.task.id, "in_progress");
  }, [ctx]);

  usePageChrome(ctx ? `Room ${ctx.room.number} · Inspect` : "Inspection", {
    subtitle: "Silence means good — tap an item to flag a problem",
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
  function open(id: string) {
    setExpanded((p) => new Set(p).add(id));
  }
  /** Commit the open editor as an issue (flag defaults to property unless the
   *  RA marked it chargeable, which makes it the resident's). */
  function saveIssue(id: string, chargeable: boolean) {
    updateItem(id, { status: "issue", responsibility: chargeable ? "resident" : "property" });
    collapse(id);
  }
  /** Leave / revert the item to Good and close it (used by Cancel and
   *  "Looks good after all"). resetItem keeps any open-issue reference. */
  function revertToGood(id: string) {
    resetItem(id);
    collapse(id);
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
        <p className="mt-2 text-center text-xs text-slate-500">
          Tap any item to record a problem — anything you don&apos;t flag stays good.
        </p>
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
                const baseState = isMoveOut ? (baselineItems[t.id]?.status ?? "good") : null;
                const baseDesc = baselineItems[t.id]?.description;

                // Verify mode: an open issue carried from the last inspection.
                const prior = item.openIssueRef ?? priorByItem.get(t.id) ?? null;
                const verifyState: VerifyState = item.resolution?.resolved
                  ? "fixed"
                  : isIssue
                    ? "issue"
                    : "unresolved";
                const resolverName =
                  users.find((u) => u.id === item.resolution?.resolvedBy)?.name ?? currentUser?.name ?? "RA";

                // Pre-existing problem from the move-in baseline (move-out only) —
                // surfaced because it shifts responsibility; quiet otherwise.
                const baselineNote =
                  isMoveOut && baseState === "issue" ? (
                    <p className="mt-0.5 text-xs text-violet-800">
                      Move-in baseline: issue{baseDesc ? ` — ${baseDesc}` : ""} · pre-existing, property&apos;s
                    </p>
                  ) : null;

                // VERIFY ROW — an open issue carried over: always a coloured
                // attention row asking the verify question inline.
                if (prior) {
                  return (
                    <li key={t.id}>
                      <div className="bg-amber-50 p-4">
                        <div className="mb-1 flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{t.label}</span>
                          <RecurringBadge />
                        </div>
                        {baselineNote}
                        <VerifyControl
                          prior={prior}
                          itemLabel={t.label}
                          state={verifyState}
                          resolvedByLabel={initials(resolverName)}
                          onStillIssue={() => { verifyStillIssue(t.id); open(t.id); }}
                          onFixed={() => { verifyResolved(t.id, currentUser?.id ?? draft.raId); collapse(t.id); }}
                        />
                        {isIssue && !isOpen && (
                          <button
                            type="button"
                            onClick={() => open(t.id)}
                            className="mt-2 inline-flex min-h-9 items-center gap-2 text-left text-sm font-semibold text-brand hover:underline"
                          >
                            Edit issue details
                          </button>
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
                          secondaryLabel="Cancel"
                          onSecondary={() => collapse(t.id)}
                        />
                      )}
                    </li>
                  );
                }

                // OPEN EDITOR — a row whose editor is showing (status unchanged
                // until the RA saves it as an issue).
                if (isOpen) {
                  return (
                    <li key={t.id}>
                      <div className="px-4 pt-4">
                        <p className="font-semibold text-slate-900">{t.label}</p>
                        {baselineNote}
                      </div>
                      <ItemEditor
                        item={item}
                        template={t}
                        residentPresent={draft.residentPresent}
                        chargeableAllowed={isMoveOut}
                        onPatch={(patch) => updateItem(t.id, patch)}
                        onOpenResidentMode={() => navigate(`/task/${taskId}/resident/${t.id}`)}
                        onSave={() => saveIssue(t.id, item.chargeable)}
                        secondaryLabel={isIssue ? "Looks good after all" : "Cancel"}
                        onSecondary={() => revertToGood(t.id)}
                      />
                    </li>
                  );
                }

                // ISSUE ROW — the only colour among good rows: warning icon,
                // soft amber tint, heavier name, one-line summary.
                if (isIssue) {
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => open(t.id)}
                        className="flex w-full items-start gap-3 bg-amber-50 px-4 py-3.5 text-left hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-warn"
                      >
                        <span className="sr-only">Issue: </span>
                        <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-warn" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block font-semibold text-slate-900">{t.label}</span>
                          {baselineNote}
                          <span className="mt-0.5 block text-sm text-slate-700">{issueSummary(item, t.label)}</span>
                        </span>
                      </button>
                    </li>
                  );
                }

                // GOOD ROW — near-silent default: a muted marker + the name,
                // the whole row a tap target that opens the editor.
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => open(t.id)}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                    >
                      <span className="sr-only">Good. </span>
                      <span
                        aria-hidden="true"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100"
                      >
                        <CheckIcon className="h-3 w-3 text-slate-400" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-slate-900">{t.label}</span>
                        {baselineNote}
                      </span>
                    </button>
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
            ? "Finish the open item to continue"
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
    </div>
  );
}
