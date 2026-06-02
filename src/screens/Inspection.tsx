import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useInspection } from "@/store/useInspection";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { hasIssueData } from "@/lib/validation";
import { TYPE_LABEL, SEVERITY_LABEL } from "@/lib/labels";
import * as api from "@/services/api";
import type { InspectionItem, TaskType, TemplateItem } from "@/types";
import VerifyControl, { type VerifyState } from "@/components/VerifyControl";
import ItemEditor from "@/components/ItemEditor";
import AnnotatedPhoto from "@/components/AnnotatedPhoto";
import Sheet from "@/components/Sheet";
import Modal from "@/components/Modal";
import { RecurringBadge } from "@/components/badges";
import { CheckIcon, ChevronDown, ChevronRight, PersonIcon } from "@/components/icons";

/** What each inspection type is for — shown in the context strip. */
const TYPE_MEANING: Record<TaskType, { label: string; meaning: string }> = {
  move_in: { label: "Move-in", meaning: "Setting the baseline for the incoming resident." },
  move_out: { label: "Move-out", meaning: "Comparing against the move-in baseline." },
  routine: { label: "Routine", meaning: "Health and safety check." },
};

type ReviewState = "not_reviewed" | "good" | "issue";

/** A row's review state: explicitly good (check / resolved) vs flagged vs untouched. */
function reviewStateOf(item: InspectionItem): ReviewState {
  if (item.status === "issue") return "issue";
  if (item.confirmedAt || item.resolution?.resolved) return "good";
  return "not_reviewed";
}

/** A small filled flag glyph (no shared-icon change needed). */
function FlagIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 21V4" />
      <path d="M5 4h11l-2.4 3.75L16 11.5H5z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Initials for the resolution attribution, e.g. "Alex Rivera" → "AR". */
function initials(name: string): string {
  return name.trim().split(/\s+/).map((w) => w[0]?.toUpperCase() ?? "").join("").slice(0, 3);
}

/** One-line summary for a flagged row (the thumbnail carries the photo). */
function issueSummary(item: InspectionItem, label: string): string {
  return [
    item.description || label,
    TYPE_LABEL[item.issueType],
    SEVERITY_LABEL[item.severity],
    item.chargeable ? "Chargeable" : null,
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
  const [sheetId, setSheetId] = useState<string | null>(null);
  // The item's state when the sheet opened, restored on dismiss so an abandoned
  // edit / accidental open changes nothing.
  const snapshotRef = useRef<InspectionItem | null>(null);
  // Undo affordance for a bulk Good: the message + the ids it confirmed.
  const [bulkUndo, setBulkUndo] = useState<{ message: string; ids: string[] } | null>(null);
  // Confirm before discarding issue data when marking an issue good.
  const [discardId, setDiscardId] = useState<string | null>(null);
  // All-good sections collapse; this holds the ones the RA manually expanded.
  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => new Set());
  // Measured sticky-bar height so the list reserves matching bottom padding —
  // content stays reachable even when the bar grows at 200% text.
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
    subtitle: "Mark each item good, or flag a problem",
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
  const templateById = new Map(ctx.template.sections.flatMap((s) => s.items).map((i) => [i.id, i]));
  const by = currentUser?.id ?? draft.raId;
  const items = draft.items;
  const totalCount = items.length;
  const flaggedCount = items.filter((i) => i.status === "issue").length;
  const reviewedCount = items.filter((i) => reviewStateOf(i) !== "not_reviewed").length;
  // Every section reviewed = every item is good or an issue (none left untouched).
  const allReviewed = reviewedCount === totalCount;

  // Items a bulk Good affirms: untouched plain-good items (not issues, not
  // open-issue verify items, not already confirmed).
  const eligibleIds = (ids: string[]) =>
    ids.filter((id) => {
      const it = byId.get(id);
      return !!it && !it.openIssueRef && reviewStateOf(it) === "not_reviewed";
    });
  function onMarkAll() {
    const ids = eligibleIds(items.map((i) => i.itemId));
    if (ids.length === 0) return;
    confirmItems(ids, by);
    setBulkUndo({ message: "All items marked good", ids });
  }
  function onMarkSection(sectionIds: string[]) {
    const ids = eligibleIds(sectionIds);
    if (ids.length === 0) return;
    confirmItems(ids, by);
    setBulkUndo({ message: "Section marked good", ids });
  }
  function undoBulk() {
    if (bulkUndo) unconfirmItems(bulkUndo.ids);
    setBulkUndo(null);
  }

  function onGood(item: InspectionItem) {
    // Confirm before discarding a flagged item's details.
    if (reviewStateOf(item) === "issue" && hasIssueData(item)) setDiscardId(item.itemId);
    else confirmGoodItem(item.itemId, by);
  }
  function confirmDiscard() {
    if (discardId) confirmGoodItem(discardId, by);
    setDiscardId(null);
  }

  function toggleSection(id: string) {
    setExpandedSections((p) => {
      const n = new Set(p);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  // Sheet context.
  const sheetItem = sheetId ? byId.get(sheetId) ?? null : null;
  const sheetTemplate = sheetId ? templateById.get(sheetId) ?? null : null;
  const sheetPrior = sheetItem ? sheetItem.openIssueRef ?? priorByItem.get(sheetItem.itemId) ?? null : null;
  const sheetIsVerify = !!sheetPrior;

  function openSheet(id: string, snapshot: InspectionItem | null) {
    snapshotRef.current = snapshot;
    setSheetId(id);
  }
  function dismissSheet() {
    if (sheetItem && !sheetIsVerify && snapshotRef.current) {
      updateItem(sheetItem.itemId, snapshotRef.current);
    }
    snapshotRef.current = null;
    setSheetId(null);
  }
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

      {/* Speed valve: affirm every item good at once. */}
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
          const secItems = section.items.map((i) => byId.get(i.id)).filter(Boolean) as InspectionItem[];
          const secTotal = section.items.length;
          const secReviewed = secItems.filter((it) => reviewStateOf(it) !== "not_reviewed").length;
          const secAllGood = secItems.length > 0 && secItems.every((it) => reviewStateOf(it) === "good");
          const collapsed = secAllGood && !expandedSections.has(section.id);
          const progress = secAllGood ? `${secTotal} of ${secTotal} good` : `${secReviewed} of ${secTotal} reviewed`;

          return (
            <section key={section.id}>
              <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2">
                <h2 className="min-w-0 truncate text-sm font-bold text-slate-700">
                  {section.label} <span className="font-medium text-slate-500">· {progress}</span>
                </h2>
                {secAllGood ? (
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    aria-expanded={!collapsed}
                    aria-label={`${collapsed ? "Expand" : "Collapse"} ${section.label}, all good`}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs font-semibold text-ok hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    Section good
                    {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onMarkSection(section.items.map((i) => i.id))}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    Section good
                  </button>
                )}
              </div>

              {!collapsed && (
                <ul className="divide-y divide-slate-200">
                  {section.items.map((t: TemplateItem) => {
                    const item = byId.get(t.id) as InspectionItem;
                    const state = reviewStateOf(item);
                    const baseState = isMoveOut ? (baselineItems[t.id]?.status ?? "good") : null;
                    const baseDesc = baselineItems[t.id]?.description;

                    const prior = item.openIssueRef ?? priorByItem.get(t.id) ?? null;
                    const verifyState: VerifyState = item.resolution?.resolved
                      ? "fixed"
                      : item.status === "issue"
                        ? "issue"
                        : "unresolved";
                    const resolverName =
                      users.find((u) => u.id === item.resolution?.resolvedBy)?.name ?? currentUser?.name ?? "RA";

                    const baselineNote = isMoveOut ? (
                      <p className="mt-0.5 text-xs text-violet-800">
                        {!ctx.baseline
                          ? "No move-in baseline"
                          : `Move-in: ${baseState === "issue" ? baseDesc || "issue" : "good"}`}
                      </p>
                    ) : null;

                    // VERIFY ROW — open issue carried from the last inspection.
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
                            {item.status === "issue" && (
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

                    // STANDARD ROW — name + the two Good / Flag circular buttons.
                    const firstPhoto = item.photos[0];
                    return (
                      <li key={t.id}>
                        <div className="flex items-center gap-3 px-4 py-3">
                          <div className="min-w-0 flex-1">
                            <span className={`block text-slate-900 ${state === "issue" ? "font-semibold" : ""}`}>
                              {t.label}
                            </span>
                            {baselineNote}
                            {state === "issue" && (
                              <>
                                <span className="mt-0.5 block text-sm text-slate-700">{issueSummary(item, t.label)}</span>
                                {firstPhoto && (
                                  <div className="mt-1 w-16">
                                    <AnnotatedPhoto
                                      src={firstPhoto.imageDataUrl}
                                      alt={firstPhoto.caption || "Issue photo"}
                                      annotations={firstPhoto.annotations}
                                      className="w-16"
                                    />
                                  </div>
                                )}
                              </>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onGood(item)}
                              aria-pressed={state === "good"}
                              aria-label={`Mark ${t.label} good`}
                              className={`flex h-11 w-11 items-center justify-center rounded-full border-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ok ${
                                state === "good"
                                  ? "border-ok bg-ok text-white"
                                  : "border-slate-500 text-slate-500 hover:bg-slate-100"
                              }`}
                            >
                              <CheckIcon className="h-5 w-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openSheet(t.id, item)}
                              aria-pressed={state === "issue"}
                              aria-label={`Flag ${t.label}`}
                              className={`flex h-11 w-11 items-center justify-center rounded-full border-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-warn ${
                                state === "issue"
                                  ? "border-warn bg-warn text-white"
                                  : "border-slate-500 text-slate-500 hover:bg-slate-100"
                              }`}
                            >
                              <FlagIcon className="h-5 w-5" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <div ref={barRef} className="sticky bottom-0 z-20 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {bulkUndo && (
          <div role="status" className="mb-2 flex items-center justify-between gap-3 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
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
          {allReviewed
            ? `All items reviewed · ${flaggedCount} issue${flaggedCount === 1 ? "" : "s"}`
            : `${reviewedCount} of ${totalCount} reviewed — review every item to confirm`}
        </p>
        <button
          type="button"
          disabled={!allReviewed}
          aria-disabled={!allReviewed}
          onClick={() => navigate(`/task/${taskId}/review`)}
          className={`min-h-12 w-full rounded-xl text-base font-semibold ${
            allReviewed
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
            secondaryLabel="Cancel"
            onSecondary={dismissSheet}
          />
        )}
      </Sheet>

      <Modal open={discardId !== null} title="Mark good and discard the issue?" onClose={() => setDiscardId(null)}>
        <p className="text-sm text-slate-600">
          This clears the flagged details (type, severity, description, and photos) for this item.
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setDiscardId(null)}
            className="min-h-11 flex-1 rounded-lg border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Keep issue
          </button>
          <button
            type="button"
            onClick={confirmDiscard}
            className="min-h-11 flex-1 rounded-lg bg-ok font-semibold text-white"
          >
            Mark good
          </button>
        </div>
      </Modal>
    </div>
  );
}
