import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { useInspection } from "@/store/useInspection";
import { computeOutcome, buildSummary } from "@/lib/outcome";
import { validateItem } from "@/lib/validation";
import { TYPE_LABEL, SEVERITY_LABEL, RESPONSIBILITY_LABEL } from "@/lib/labels";
import { usePageChrome } from "@/hooks/usePageChrome";
import AnnotatedPhoto from "@/components/AnnotatedPhoto";
import RequiredMark from "@/components/RequiredMark";
import * as api from "@/services/api";
import type { InspectionItem, Outcome } from "@/types";
import Segmented from "@/components/Segmented";
import { CheckIcon, AlertIcon } from "@/components/icons";

const OUTCOME_TONE: Record<Outcome, string> = {
  Pass: "bg-green-100 text-green-800",
  "Pass with chargeable damage": "bg-amber-100 text-amber-800",
  "Maintenance required": "bg-amber-100 text-amber-800",
  "Cleanliness fail": "bg-red-100 text-red-800",
};

function defaultRouting(item: InspectionItem): "charge" | "work_order" {
  if (item.chargeable) return "charge";
  if (item.issueType === "maintenance") return "work_order";
  return item.responsibility === "resident" ? "charge" : "work_order";
}

export default function Review() {
  const { taskId = "" } = useParams();
  const navigate = useNavigate();
  const currentUser = useSession((s) => s.currentUser);
  const online = useSession((s) => s.online);
  const draft = useInspection((s) => s.draft);
  const ctx = useInspection((s) => s.context);
  const updateItem = useInspection((s) => s.updateItem);
  const setResidentAck = useInspection((s) => s.setResidentAck);
  const setOutcome = useInspection((s) => s.setOutcome);
  const setNote = useInspection((s) => s.setNote);
  const markReviewed = useInspection((s) => s.markReviewed);
  const clear = useInspection((s) => s.clear);
  const [submitting, setSubmitting] = useState(false);
  // Once confirmed we clear the draft and navigate away; don't let the guard
  // below bounce us during that cleared-state re-render.
  const submittedRef = useRef(false);

  usePageChrome(ctx ? `Room ${ctx.room.number} · Review` : "Review", {
    subtitle: "Review, route, and confirm",
    back: `/task/${taskId}/inspect`,
  });

  // Lightweight audit: record that the RA reached the review screen (the store
  // only stamps it once; never blocks).
  useEffect(() => {
    if (draft) markReviewed();
  }, [draft, markReviewed]);

  if (!submittedRef.current && (!draft || !ctx || draft.taskId !== taskId)) {
    navigate(`/task/${taskId}`, { replace: true });
    return null;
  }
  if (!draft || !ctx) return null;

  const labelOf = (id: string) => ctx.template.sections.flatMap((s) => s.items).find((i) => i.id === id)?.label ?? id;
  const outcome = computeOutcome(draft.items);
  const summary = buildSummary(draft.items, labelOf);
  const issues = draft.items.filter((i) => i.status === "issue");
  // Includes flagged items missing required fields AND open issues the RA hasn't
  // yet verified (still-an-issue / fixed) — both block confirm.
  const invalid = draft.items.filter((i) => !validateItem(i).valid);
  const hasInvalid = invalid.length > 0;

  const needsAck = draft.residentPresent;
  const ackChosen = draft.residentAck === "agreed" || draft.residentAck === "disagreed";
  const canConfirm = !submitting && !hasInvalid && (!needsAck || ackChosen);

  // The sign-off names exactly what's being confirmed: the room + good/issue counts.
  const goodCount = draft.items.length - issues.length;
  const confirmLabel =
    issues.length === 0
      ? `Confirm Room ${ctx.room.number} — ${draft.items.length} items good, 0 issues`
      : `Confirm Room ${ctx.room.number} — ${goodCount} good, ${issues.length} issue${issues.length === 1 ? "" : "s"}`;

  async function confirm() {
    if (!currentUser || !draft || !ctx) return;
    setSubmitting(true);
    submittedRef.current = true;
    setOutcome(outcome);
    // Ensure each flagged item carries an explicit routing.
    const items = draft.items.map((i) =>
      i.status === "issue" ? { ...i, routedTo: i.routedTo ?? defaultRouting(i) } : i,
    );
    // Sign-off audit: who confirmed and when, captured once here at sign-off.
    const final = {
      ...draft,
      items,
      outcome,
      confirmedBy: currentUser.id,
      confirmedAt: new Date().toISOString(),
    };
    const saved = await api.submitInspection(final);
    if (ctx.task.type === "move_in") await api.saveBaselineFromInspection(saved);
    if (online) await api.syncPending(true);

    const routeOrder = ctx.task.routeOrder;
    const buildingId = ctx.building.id;
    clear();
    const next = await api.getNextTask(currentUser, routeOrder, buildingId);
    navigate(next ? `/task/${next.task.id}` : "/end-of-shift", { replace: true });
  }

  return (
    <div className="space-y-4 p-4 pb-28">
      <div className={`rounded-xl p-4 ${OUTCOME_TONE[outcome]}`}>
        <p className="text-xs font-semibold tracking-wide uppercase">Computed outcome</p>
        <p className="mt-0.5 text-xl font-bold">{outcome}</p>
        <p className="mt-1 text-sm">{summary}</p>
      </div>

      {issues.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl bg-green-50 p-4 text-sm font-medium text-green-800">
          <CheckIcon className="h-5 w-5" />
          All items good — nothing to route.
        </p>
      ) : (
        <section>
          <h2 className="mb-2 text-sm font-bold tracking-wide text-slate-500 uppercase">Flagged items ({issues.length})</h2>
          <ul className="space-y-3">
            {issues.map((item) => {
              const routed = item.routedTo ?? defaultRouting(item);
              return (
                <li key={item.itemId} className="rounded-xl border border-slate-200 p-3">
                  <p className="font-semibold text-slate-900">{labelOf(item.itemId)}</p>
                  <p className="text-sm text-slate-600">
                    {TYPE_LABEL[item.issueType]} · {SEVERITY_LABEL[item.severity]} · {RESPONSIBILITY_LABEL[item.responsibility]}
                    {item.chargeable && " · Chargeable"}
                  </p>
                  {item.description && <p className="mt-1 text-sm text-slate-800">{item.description}</p>}
                  {item.photos.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {item.photos.map((p) => (
                        <li key={p.id}>
                          <AnnotatedPhoto src={p.imageDataUrl} alt={p.caption || "Inspection photo"} annotations={p.annotations} className="w-20" />
                        </li>
                      ))}
                    </ul>
                  )}
                  {item.residentComment && (
                    <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-slate-700 italic">Resident: “{item.residentComment}”</p>
                  )}
                  <div className="mt-3">
                    <p className="mb-1 text-xs font-semibold text-slate-500 uppercase">Route to</p>
                    <Segmented
                      label={`Route ${labelOf(item.itemId)}`}
                      options={[{ value: "charge", label: "Charge resident" }, { value: "work_order", label: "Work order" }]}
                      value={routed}
                      onChange={(routedTo) => updateItem(item.itemId, { routedTo })}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {hasInvalid && (
        <section role="alert" className="rounded-xl border border-issue bg-red-50 p-4">
          <div className="flex items-center gap-2">
            <AlertIcon className="h-5 w-5 text-issue" />
            <h2 className="font-bold text-issue">{invalid.length} item{invalid.length === 1 ? "" : "s"} need attention</h2>
          </div>
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            {invalid.map((i) => (
              <li key={i.itemId}><span className="font-semibold">{labelOf(i.itemId)}</span> — needs {validateItem(i).missing.join(" and ")}</li>
            ))}
          </ul>
        </section>
      )}

      <button type="button" onClick={() => navigate(`/task/${taskId}/inspect`)} className="min-h-11 w-full rounded-xl border border-slate-300 font-semibold text-slate-700">
        Edit checklist
      </button>

      {/* Optional note for the record — never required, doesn't affect the outcome. */}
      <section className="rounded-xl border border-slate-200 p-4">
        <label htmlFor="ra-note" className="block text-sm font-semibold text-slate-900">
          Note <span className="font-normal text-slate-500">(optional)</span>
        </label>
        <p className="mt-0.5 text-xs text-slate-500">
          Context for the record or a future inspection — not a charge or work order.
        </p>
        <textarea
          id="ra-note"
          value={draft.note ?? ""}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="e.g. Room kept untidy — watch for damage at move-out."
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-good"
        />
      </section>

      {needsAck && (
        <section className="rounded-xl border border-slate-200 p-4">
          <h2 className="font-bold text-slate-900">
            Resident sign-off
            <RequiredMark />
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            In plain words: this room was assessed as <strong>{outcome.toLowerCase()}</strong>. {summary} Please confirm whether you agree.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={draft.residentAck === "agreed"} onClick={() => setResidentAck("agreed")} className={`min-h-11 rounded-lg border font-semibold ${draft.residentAck === "agreed" ? "border-good bg-good text-white" : "border-slate-300 text-slate-700"}`}>Agree</button>
            <button type="button" aria-pressed={draft.residentAck === "disagreed"} onClick={() => setResidentAck("disagreed")} className={`min-h-11 rounded-lg border font-semibold ${draft.residentAck === "disagreed" ? "border-issue bg-issue text-white" : "border-slate-300 text-slate-700"}`}>Disagree</button>
          </div>
          {draft.residentAck === "disagreed" && (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-issue"><AlertIcon className="h-4 w-4" />Disagreement recorded — flagged for the supervisor.</p>
          )}
        </section>
      )}

      <div className="sticky bottom-0 -mx-4 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button type="button" disabled={!canConfirm} onClick={confirm} className="min-h-12 w-full rounded-xl bg-brand-gradient text-base font-semibold text-white hover:bg-brand-gradient-dark disabled:opacity-40">
          {submitting ? "Saving…" : hasInvalid ? `Resolve ${invalid.length} item${invalid.length === 1 ? "" : "s"} to confirm` : needsAck && !ackChosen ? "Choose sign-off to confirm" : confirmLabel}
        </button>
        <p className="mt-1 text-center text-xs text-slate-500">Nothing is saved or routed until you confirm.</p>
      </div>
    </div>
  );
}
