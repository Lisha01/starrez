import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useInspection } from "@/store/useInspection";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { isUnresolvedVerify } from "@/lib/validation";
import { TYPE_LABEL, SEVERITY_LABEL } from "@/lib/labels";
import * as api from "@/services/api";
import type { InspectionItem, TaskType, TemplateItem } from "@/types";
import VerifyControl, { type VerifyState } from "@/components/VerifyControl";
import ItemEditor from "@/components/ItemEditor";
import Sheet from "@/components/Sheet";
import { RecurringBadge } from "@/components/badges";
import { CheckIcon, AlertIcon, ChevronRight } from "@/components/icons";

/** What each inspection type is for — shown in the context strip. */
const TYPE_MEANING: Record<TaskType, { label: string; meaning: string }> = {
  move_in: { label: "Move-in", meaning: "Setting the baseline for the incoming resident." },
  move_out: { label: "Move-out", meaning: "Comparing against the move-in baseline." },
  routine: { label: "Routine", meaning: "Health and safety check." },
};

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

  // The item whose editor sheet is open (one at a time, over the list).
  // Opening the sheet never changes status on its own — the item only becomes
  // an issue when the RA saves, so an accidental open can't create one.
  const [sheetId, setSheetId] = useState<string | null>(null);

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
  const templateById = new Map(
    ctx.template.sections.flatMap((s) => s.items).map((i) => [i.id, i]),
  );
  const flaggedCount = draft.items.filter((i) => i.status === "issue").length;
  const unresolvedCount = draft.items.filter(isUnresolvedVerify).length;

  // The item currently being edited in the sheet, and its context.
  const sheetItem = sheetId ? byId.get(sheetId) ?? null : null;
  const sheetTemplate = sheetId ? templateById.get(sheetId) ?? null : null;
  const sheetPrior = sheetItem
    ? sheetItem.openIssueRef ?? priorByItem.get(sheetItem.itemId) ?? null
    : null;
  const sheetIsVerify = !!sheetPrior;
  const sheetIsIssue = sheetItem?.status === "issue";

  /** Dismiss the sheet (✕ / backdrop / Esc / Cancel). A never-saved good item
   *  is reset so an abandoned open leaves no partial data; an existing issue is
   *  left untouched (revert is the explicit "Looks good after all"). */
  function dismissSheet() {
    if (sheetItem && !sheetIsVerify && sheetItem.status !== "issue") resetItem(sheetItem.itemId);
    setSheetId(null);
  }
  /** Save: flag the item as an issue (defaults to property unless chargeable). */
  function saveSheet() {
    if (sheetItem && !sheetIsVerify) {
      updateItem(sheetItem.itemId, {
        status: "issue",
        responsibility: sheetItem.chargeable ? "resident" : "property",
      });
    }
    setSheetId(null);
  }
  /** Secondary action — reverts/leaves the item Good (kept for verify items,
   *  whose "looks good" path is the inline "Fixed now"). */
  function secondarySheet() {
    if (sheetItem && !sheetIsVerify) resetItem(sheetItem.itemId);
    setSheetId(null);
  }

  const typeInfo = TYPE_MEANING[ctx.task.type];

  return (
    <div>
      {/* Context strip — what this inspection is for. */}
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-2">
        <p className="text-xs leading-snug">
          <span className="font-semibold text-slate-700">{typeInfo.label}</span>
          <span className="text-slate-500"> · {typeInfo.meaning}</span>
        </p>
      </div>

      <div className="border-b border-slate-200 p-3">
        <button
          type="button"
          onClick={markAllGood}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <CheckIcon className="h-4 w-4 text-slate-400" />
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

                // Move-in baseline shown on every move-out row so the RA records
                // the delta; "No move-in baseline" when none was stored.
                const baselineNote = isMoveOut ? (
                  <p className="mt-0.5 text-xs text-violet-800">
                    {!ctx.baseline
                      ? "No move-in baseline"
                      : `Move-in: ${baseState === "issue" ? baseDesc || "issue" : "good"}`}
                  </p>
                ) : null;

                // VERIFY ROW — an open issue carried over: always a coloured
                // attention row asking the verify question inline. The editor
                // (for "Still an issue") opens in the shared sheet below.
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
                          onStillIssue={() => { verifyStillIssue(t.id); setSheetId(t.id); }}
                          onFixed={() => verifyResolved(t.id, currentUser?.id ?? draft.raId)}
                        />
                        {isIssue && (
                          <button
                            type="button"
                            onClick={() => setSheetId(t.id)}
                            className="mt-2 inline-flex min-h-9 items-center text-sm font-semibold text-brand hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                          >
                            Edit issue details
                          </button>
                        )}
                      </div>
                    </li>
                  );
                }

                // ISSUE ROW — the only colour among good rows: warning icon,
                // soft amber tint, heavier name, one-line summary. Opens the sheet.
                if (isIssue) {
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => setSheetId(t.id)}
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

                // GOOD ROW — near-silent default: the name + a faint trailing
                // chevron (the "tap to open" cue). The whole row opens the sheet.
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setSheetId(t.id)}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                    >
                      <span className="sr-only">Good. </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-slate-900">{t.label}</span>
                        {baselineNote}
                      </span>
                      <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" aria-hidden="true" />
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
          className={`mb-2 text-center text-sm font-medium ${unresolvedCount > 0 ? "text-amber-800" : "text-slate-600"}`}
          aria-live="polite"
        >
          {unresolvedCount > 0
            ? `${unresolvedCount} open issue${unresolvedCount === 1 ? "" : "s"} to verify`
            : flaggedCount === 0
              ? "All items good"
              : `${flaggedCount} issue${flaggedCount === 1 ? "" : "s"} flagged`}
        </p>
        <button
          type="button"
          onClick={() => navigate(`/task/${taskId}/review`)}
          className="min-h-12 w-full rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-600"
        >
          Review &amp; confirm
        </button>
      </div>

      <Sheet open={sheetId !== null} title={sheetTemplate?.label ?? ""} onClose={dismissSheet}>
        {sheetItem && sheetTemplate && (
          <ItemEditor
            item={sheetItem}
            template={sheetTemplate}
            residentPresent={draft.residentPresent}
            chargeableAllowed={isMoveOut}
            carriedOver={!!sheetItem.carriedOver}
            onPatch={(patch) => updateItem(sheetItem.itemId, patch)}
            onOpenResidentMode={() => navigate(`/task/${taskId}/resident/${sheetItem.itemId}`)}
            onSave={saveSheet}
            secondaryLabel={sheetIsVerify ? "Cancel" : sheetIsIssue ? "Looks good after all" : "Cancel"}
            onSecondary={secondarySheet}
          />
        )}
      </Sheet>
    </div>
  );
}
