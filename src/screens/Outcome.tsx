import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { useInspection } from "@/store/useInspection";
import { computeOutcome, buildSummary } from "@/lib/outcome";
import { validateItem } from "@/lib/validation";
import { TYPE_LABEL, SEVERITY_LABEL } from "@/lib/labels";
import { usePageChrome } from "@/hooks/usePageChrome";
import * as api from "@/services/api";
import type { Outcome as OutcomeType } from "@/types";
import { RoomStatusBadge } from "@/components/badges";
import { CheckIcon, AlertIcon } from "@/components/icons";

const OUTCOME_TONE: Record<OutcomeType, string> = {
  Pass: "bg-green-100 text-green-800",
  "Pass with chargeable damage": "bg-amber-100 text-amber-800",
  "Maintenance required": "bg-amber-100 text-amber-800",
  "Cleanliness fail": "bg-red-100 text-red-800",
};

export default function Outcome() {
  const { roomId = "" } = useParams();
  const navigate = useNavigate();
  const currentUser = useSession((s) => s.currentUser);
  const online = useSession((s) => s.online);
  const draft = useInspection((s) => s.draft);
  const template = useInspection((s) => s.template);
  const room = useInspection((s) => s.room);
  const setResidentAck = useInspection((s) => s.setResidentAck);
  const setOutcome = useInspection((s) => s.setOutcome);
  const setSubmitStatus = useInspection((s) => s.setSubmitStatus);
  const clear = useInspection((s) => s.clear);

  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  usePageChrome(room ? `Room ${room.number} outcome` : "Outcome", {
    subtitle: "Review, then confirm to save",
    back: `/room/${roomId}/inspect`,
  });

  if (!draft || !template || !room || draft.roomId !== roomId) {
    navigate(`/room/${roomId}`, { replace: true });
    return null;
  }

  const labelOf = (id: string) =>
    template.items.find((t) => t.id === id)?.label ?? id;
  const outcome = computeOutcome(draft.items);
  const summary = buildSummary(draft.items, labelOf);
  const issues = draft.items.filter((i) => i.status === "issue");

  // Items flagged as an issue but missing a required field block confirm.
  const invalid = issues
    .map((i) => ({ item: i, result: validateItem(i) }))
    .filter((x) => !x.result.valid);
  const hasInvalid = invalid.length > 0;

  const needsAck = draft.residentPresent;
  const ackChosen = draft.residentAck === "agreed" || draft.residentAck === "disagreed";
  const canConfirm = !submitting && !hasInvalid && (!needsAck || ackChosen);

  async function confirm() {
    if (!currentUser || !draft) return;
    setSubmitting(true);
    setFailed(false);
    setOutcome(outcome);
    const finalInspection = { ...draft, outcome, submitStatus: "pending" as const };
    try {
      await api.submitInspection(finalInspection, online);
      const next = await api.getNextRoom(currentUser, room!.id);
      clear();
      navigate(next ? `/room/${next.id}` : "/end-of-shift", { replace: true });
    } catch {
      // Keep the data; offer a retry (PRD §5.8). Connectivity milestone.
      setSubmitStatus("failed");
      setFailed(true);
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="space-y-4 p-4">
        {/* computed outcome */}
        <div className={`rounded-xl p-4 ${OUTCOME_TONE[outcome]}`}>
          <p className="text-xs font-semibold tracking-wide uppercase">
            Computed outcome
          </p>
          <p className="mt-0.5 text-xl font-bold">{outcome}</p>
          <p className="mt-1 text-sm">{summary}</p>
        </div>

        {/* flagged item list */}
        {issues.length > 0 ? (
          <section>
            <h2 className="mb-2 text-sm font-bold tracking-wide text-slate-500 uppercase">
              Flagged items ({issues.length})
            </h2>
            <ul className="space-y-3">
              {issues.map((item) => (
                <li
                  key={item.itemId}
                  className="rounded-xl border border-slate-200 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {labelOf(item.itemId)}
                      </p>
                      <p className="text-sm text-slate-600">
                        {TYPE_LABEL[item.type]} · {SEVERITY_LABEL[item.severity]}
                        {item.chargeable && " · Chargeable"}
                      </p>
                    </div>
                    {item.chargeable && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        Chargeable
                      </span>
                    )}
                  </div>
                  {item.description && (
                    <p className="mt-1 text-sm text-slate-800">{item.description}</p>
                  )}
                  {item.detail && (
                    <p className="mt-0.5 text-sm text-slate-600">{item.detail}</p>
                  )}
                  {item.photos.length > 0 && (
                    <ul className="mt-2 flex gap-2">
                      {item.photos.map((p) => (
                        <li key={p.id}>
                          <img
                            src={p.imageDataUrl}
                            alt={p.caption || "Inspection photo"}
                            className="h-14 w-14 rounded-lg border border-slate-200 object-cover"
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                  {item.residentComment && (
                    <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-slate-700 italic">
                      Resident comment: “{item.residentComment}”
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <p className="flex items-center gap-2 rounded-xl bg-green-50 p-4 text-sm font-medium text-ok">
            <CheckIcon className="h-5 w-5" />
            Clean room — no issues recorded.
          </p>
        )}

        {hasInvalid && (
          <section
            role="alert"
            className="rounded-xl border border-issue bg-red-50 p-4"
          >
            <div className="flex items-center gap-2">
              <AlertIcon className="h-5 w-5 text-issue" />
              <h2 className="font-bold text-issue">
                {invalid.length} item{invalid.length === 1 ? "" : "s"} need
                {invalid.length === 1 ? "s" : ""} attention
              </h2>
            </div>
            <ul className="mt-2 space-y-1 text-sm text-slate-700">
              {invalid.map(({ item, result }) => (
                <li key={item.itemId}>
                  <span className="font-semibold">{labelOf(item.itemId)}</span> —
                  needs {result.missing.join(" and ")}
                </li>
              ))}
            </ul>
          </section>
        )}

        <button
          type="button"
          onClick={() => navigate(`/room/${roomId}/inspect`)}
          className="min-h-11 w-full rounded-xl border border-slate-300 font-semibold text-slate-700"
        >
          Edit checklist
        </button>

        {/* resident acknowledgement (plain language) */}
        {needsAck && (
          <section className="rounded-xl border border-slate-200 p-4">
            <h2 className="font-bold text-slate-900">Resident acknowledgement</h2>
            <p className="mt-1 text-sm text-slate-600">
              In plain words: this room was assessed as{" "}
              <strong>{outcome.toLowerCase()}</strong>. {summary} Please confirm
              whether you agree.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={draft.residentAck === "agreed"}
                onClick={() => setResidentAck("agreed")}
                className={`min-h-11 rounded-lg border font-semibold ${
                  draft.residentAck === "agreed"
                    ? "border-ok bg-ok text-white"
                    : "border-slate-300 text-slate-700"
                }`}
              >
                Agree
              </button>
              <button
                type="button"
                aria-pressed={draft.residentAck === "disagreed"}
                onClick={() => setResidentAck("disagreed")}
                className={`min-h-11 rounded-lg border font-semibold ${
                  draft.residentAck === "disagreed"
                    ? "border-issue bg-issue text-white"
                    : "border-slate-300 text-slate-700"
                }`}
              >
                Disagree
              </button>
            </div>
            {draft.residentAck === "disagreed" && (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-issue">
                <AlertIcon className="h-4 w-4" />
                Disagreement recorded — this report will be flagged for the
                supervisor.
              </p>
            )}
          </section>
        )}

        {failed && (
          <div
            role="alert"
            className="rounded-xl border border-issue bg-red-50 p-4 text-sm"
          >
            <p className="font-semibold text-issue">Submission failed.</p>
            <p className="mt-1 text-slate-700">
              Your data is safe. Check the connection and retry.
            </p>
          </div>
        )}

        <button
          type="button"
          disabled={!canConfirm}
          onClick={confirm}
          className="min-h-12 w-full rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-600 disabled:opacity-40"
        >
          {submitting
            ? "Submitting…"
            : hasInvalid
              ? `Resolve ${invalid.length} item${invalid.length === 1 ? "" : "s"} to confirm`
              : failed
                ? "Retry submission"
                : needsAck && !ackChosen
                  ? "Choose acknowledgement to confirm"
                  : "Confirm & save report"}
        </button>
        <p className="text-center text-xs text-slate-500">
          Nothing is saved and no charge or work order is created until you
          confirm.
        </p>

        <div className="flex items-center justify-center gap-2 pt-1">
          <span className="text-xs text-slate-500">Saving as</span>
          <RoomStatusBadge status="complete" />
        </div>
      </div>
    </div>
  );
}
