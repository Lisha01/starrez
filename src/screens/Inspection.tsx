import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useInspection } from "@/store/useInspection";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { TYPE_LABEL, SEVERITY_LABEL } from "@/lib/labels";
import * as api from "@/services/api";
import type { InspectionItem, TaskType, TemplateItem } from "@/types";
import VerifyControl, { type VerifyState } from "@/components/VerifyControl";
import ItemEditor from "@/components/ItemEditor";
import Sheet from "@/components/Sheet";
import { RecurringBadge } from "@/components/badges";
import { CheckIcon, AlertIcon, ChevronDown, PersonIcon } from "@/components/icons";

/** What each inspection type is for — shown in the context strip. */
const TYPE_MEANING: Record<TaskType, { label: string; meaning: string }> = {
  move_in: { label: "Move-in", meaning: "Setting the baseline for the incoming resident." },
  move_out: { label: "Move-out", meaning: "Comparing against the move-in baseline." },
  routine: { label: "Routine", meaning: "Health and safety check." },
};

type ReviewState = "not_reviewed" | "confirmed_good" | "issue";

/** The item's review state: actively confirmed vs. still the untouched default. */
function reviewStateOf(item: InspectionItem): ReviewState {
  if (item.status === "issue") return "issue";
  if (item.confirmedAt || item.resolution?.resolved) return "confirmed_good";
  return "not_reviewed";
}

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
  const setResidentPresent = useInspection((s) => s.setResidentPresent);
  const verifyStillIssue = useInspection((s) => s.verifyStillIssue);
  const verifyResolved = useInspection((s) => s.verifyResolved);
  const confirmItems = useInspection((s) => s.confirmItems);
  const unconfirmItems = useInspection((s) => s.unconfirmItems);
  const confirmGoodItem = useInspection((s) => s.confirmGoodItem);
  const currentUser = useSession((s) => s.currentUser);
  const users = useSession((s) => s.users);

  // The item whose editor sheet is open (one at a time, over the list).
  // Opening the sheet never changes status on its own — the item only becomes
  // an issue when the RA saves, so an accidental open can't create one.
  const [sheetId, setSheetId] = useState<string | null>(null);
  // The item's state when the sheet opened, restored on dismiss so an
  // abandoned edit / accidental open changes nothing.
  const snapshotRef = useRef<InspectionItem | null>(null);
  // Undo affordance for a bulk confirm: the message + the ids it confirmed.
  const [bulkUndo, setBulkUndo] = useState<{ message: string; ids: string[] } | null>(null);
  // Measured sticky-bar height so the list reserves exactly that much bottom
  // padding — content stays reachable even when the bar grows at 200% text.
  const barRef = useRef<HTMLDivElement>(null);
  const [barHeight, setBarHeight] = useState(112);

  useEffect(() => {
    if (ctx && ctx.task.status === "not_started") void api.setTaskStatus(ctx.task.id, "in_progress");
  }, [ctx]);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const measure = () => setBarHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The undo affordance is brief — clear it after a few seconds.
  useEffect(() => {
    if (!bulkUndo) return;
    const id = setTimeout(() => setBulkUndo(null), 6000);
    return () => clearTimeout(id);
  }, [bulkUndo]);

  usePageChrome(ctx ? `Room ${ctx.room.number} · Inspect` : "Inspection", {
    subtitle: "Tap an item to flag a problem",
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
  const by = currentUser?.id ?? draft.raId;
  const allIds = draft.items.map((i) => i.itemId);
  const totalCount = draft.items.length;
  const flaggedCount = draft.items.filter((i) => i.status === "issue").length;
  const notReviewedCount = draft.items.filter((i) => reviewStateOf(i) === "not_reviewed").length;
  const reviewedCount = totalCount - notReviewedCount;
  const canConfirm = notReviewedCount === 0;

  // Items a bulk "good" affirms: untouched plain-good items (not issues, not
  // open-issue verify items, not already confirmed).
  const eligibleIds = (ids: string[]) =>
    ids.filter((id) => {
      const it = byId.get(id);
      return !!it && !it.openIssueRef && reviewStateOf(it) === "not_reviewed";
    });
  function onMarkAll() {
    const ids = eligibleIds(allIds);
    if (ids.length === 0) return;
    confirmItems(ids, by);
    setBulkUndo({ message: "All items marked good", ids });
  }
  function onMarkSection(ids: string[]) {
    const eligible = eligibleIds(ids);
    if (eligible.length === 0) return;
    confirmItems(eligible, by);
    setBulkUndo({ message: "Section marked good", ids: eligible });
  }
  function undoBulk() {
    if (bulkUndo) unconfirmItems(bulkUndo.ids);
    setBulkUndo(null);
  }

  // The item currently being edited in the sheet, and its context.
  const sheetItem = sheetId ? byId.get(sheetId) ?? null : null;
  const sheetTemplate = sheetId ? templateById.get(sheetId) ?? null : null;
  const sheetPrior = sheetItem
    ? sheetItem.openIssueRef ?? priorByItem.get(sheetItem.itemId) ?? null
    : null;
  const sheetIsVerify = !!sheetPrior;

  function openSheet(id: string, snapshot: InspectionItem | null) {
    snapshotRef.current = snapshot;
    setSheetId(id);
  }
  /** Dismiss (✕ / backdrop / Esc): restore a non-verify item to how it was when
   *  opened, so an accidental open or abandoned edit changes nothing. */
  function dismissSheet() {
    if (sheetItem && !sheetIsVerify && snapshotRef.current) {
      updateItem(sheetItem.itemId, snapshotRef.current);
    }
    snapshotRef.current = null;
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
    snapshotRef.current = null;
    setSheetId(null);
  }
  /** "Looks good after all" — confirm the item good. Verify items use the
   *  inline "Fixed now" instead, so there we just close. */
  function secondarySheet() {
    if (sheetItem && !sheetIsVerify) confirmGoodItem(sheetItem.itemId, by);
    snapshotRef.current = null;
    setSheetId(null);
  }

  const typeInfo = TYPE_MEANING[ctx.task.type];

  return (
    <div>
      {/* Context strip — what this inspection is for, plus resident presence. */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2">
        <p className="min-w-0 text-xs leading-snug">
          <span className="font-semibold text-slate-700">{typeInfo.label}</span>
          <span className="text-slate-500"> · {typeInfo.meaning}</span>
        </p>
        <button
          type="button"
          onClick={() => setResidentPresent(!draft.residentPresent)}
          aria-pressed={draft.residentPresent}
          title="Resident present — enables resident comments and the sign-off step"
          className={`inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
            draft.residentPresent ? "bg-brand-50 text-brand" : "bg-slate-200 text-slate-600"
          }`}
        >
          <PersonIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {draft.residentPresent ? "Resident present" : "Resident away"}
        </button>
      </div>

      <div className="border-b border-slate-200 p-3">
        <button
          type="button"
          onClick={onMarkAll}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <CheckIcon className="h-4 w-4 text-slate-500" />
          Mark all good
        </button>
      </div>

      <div style={{ paddingBottom: barHeight }}>
        {ctx.template.sections.map((section) => {
          const secTotal = section.items.length;
          const secReviewed = section.items.filter((i) => {
            const it = byId.get(i.id);
            return it && reviewStateOf(it) !== "not_reviewed";
          }).length;
          return (
          <section key={section.id}>
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2">
              <h2 className="text-sm font-bold text-slate-700">
                {section.label} <span className="font-medium text-slate-500">· {secReviewed} of {secTotal}</span>
              </h2>
              <button
                type="button"
                onClick={() => onMarkSection(section.items.map((i) => i.id))}
                className="inline-flex min-h-9 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Section good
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
                          onStillIssue={() => { verifyStillIssue(t.id); openSheet(t.id, null); }}
                          onFixed={() => verifyResolved(t.id, by)}
                        />
                        {isIssue && (
                          <button
                            type="button"
                            onClick={() => openSheet(t.id, null)}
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
                        onClick={() => openSheet(t.id, item)}
                        aria-label={`${t.label}, issue${item.description ? `, ${item.description}` : ""}`}
                        className="flex w-full items-start gap-3 bg-amber-50 px-4 py-3.5 text-left hover:bg-amber-100 active:bg-amber-200/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-warn"
                      >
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

                // GOOD ROW — calm default. not_reviewed: name + a tap cue, no
                // check. confirmed_good: a muted leading check (it is now done).
                // The whole row opens the sheet either way.
                const confirmed = reviewStateOf(item) === "confirmed_good";
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => openSheet(t.id, item)}
                      aria-label={`${t.label}, ${confirmed ? "confirmed good" : "not yet reviewed"}`}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50 active:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center" aria-hidden="true">
                        {confirmed && <CheckIcon className="h-5 w-5 text-slate-500" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-slate-900">{t.label}</span>
                        {baselineNote}
                      </span>
                      {/* Expand cue (not a right chevron): tapping opens a sheet, not a page. */}
                      <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          );
        })}
      </div>

      <div ref={barRef} className="sticky bottom-0 z-20 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {bulkUndo && (
          <div
            role="status"
            className="mb-2 flex items-center justify-between gap-3 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white"
          >
            <span>{bulkUndo.message}</span>
            <button
              type="button"
              onClick={undoBulk}
              className="min-h-9 shrink-0 px-1 font-bold text-white underline focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Undo
            </button>
          </div>
        )}
        <p className="mb-2 text-center text-sm font-medium text-slate-600" aria-live="polite">
          {reviewedCount} of {totalCount} reviewed · {flaggedCount} issue{flaggedCount === 1 ? "" : "s"}
        </p>
        <button
          type="button"
          disabled={!canConfirm}
          aria-disabled={!canConfirm}
          onClick={() => navigate(`/task/${taskId}/review`)}
          className={`min-h-12 w-full rounded-xl text-base font-semibold ${
            canConfirm
              ? "bg-brand-gradient text-white hover:bg-brand-gradient-dark"
              : "cursor-not-allowed border border-slate-300 bg-white text-slate-400"
          }`}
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
            secondaryLabel={sheetIsVerify ? "Cancel" : "Looks good after all"}
            onSecondary={secondarySheet}
          />
        )}
      </Sheet>
    </div>
  );
}
