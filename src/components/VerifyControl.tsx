import type { PriorFlaggedItem } from "@/types";
import { TYPE_LABEL, SEVERITY_LABEL, RESPONSIBILITY_LABEL } from "@/lib/labels";
import { OriginTag } from "./PriorIssue";
import { AlertIcon, CheckIcon } from "./icons";

export type VerifyState = "unresolved" | "issue" | "fixed";

/**
 * Verify-the-open-issue control, shown in place of the Good / Issue / N-A
 * control for an item carrying an open issue from the last inspection. It
 * states the prior finding once, then asks a direct question with two
 * unselected options. Selection is exposed via aria-pressed and shown by
 * icon + fill + border + bold (never colour alone); the unresolved state is
 * announced via role="status".
 */
export default function VerifyControl({
  prior,
  itemLabel,
  state,
  resolvedByLabel,
  onStillIssue,
  onFixed,
}: {
  prior: PriorFlaggedItem;
  itemLabel: string;
  state: VerifyState;
  /** Initials/name for the resolved confirmation, e.g. "AR". */
  resolvedByLabel?: string;
  onStillIssue: () => void;
  onFixed: () => void;
}) {
  const finding = prior.description || itemLabel;
  return (
    <div className="rounded-lg bg-amber-50 p-3">
      {/* Prior finding — one line. */}
      <p className="text-sm text-slate-800">
        Flagged <span className="font-semibold">“{finding}”</span> at last inspection ·{" "}
        {TYPE_LABEL[prior.issueType]} · {SEVERITY_LABEL[prior.severity]}
      </p>
      {/* The pre-existing / responsibility qualifier — shown once. */}
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <OriginTag origin={prior.origin} />
        <span className="text-xs text-slate-600">
          {RESPONSIBILITY_LABEL[prior.responsibility]}’s responsibility
        </span>
      </div>

      {/* The verify question. */}
      <p className="mt-3 text-sm font-semibold text-slate-900">Is it still an issue?</p>
      {state === "unresolved" && (
        <p role="status" className="mt-0.5 text-xs font-medium text-amber-800">
          Not verified yet — choose an option to continue.
        </p>
      )}
      <div
        role="group"
        aria-label={`Verify the open issue on ${itemLabel}`}
        className="mt-2 grid grid-cols-2 gap-2"
      >
        <button
          type="button"
          aria-pressed={state === "issue"}
          onClick={onStillIssue}
          className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
            state === "issue"
              ? "border-2 border-issue bg-issue font-bold text-white"
              : "border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50"
          }`}
        >
          <AlertIcon className="h-4 w-4" />
          Still an issue
        </button>
        <button
          type="button"
          aria-pressed={state === "fixed"}
          onClick={onFixed}
          className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
            state === "fixed"
              ? "border-2 border-ok bg-green-50 font-bold text-green-800"
              : "border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50"
          }`}
        >
          <CheckIcon className="h-4 w-4" />
          Fixed now
        </button>
      </div>

      {state === "fixed" && (
        <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-green-800">
          <CheckIcon className="h-4 w-4" />
          Fixed · verified by {resolvedByLabel ?? "RA"}
        </p>
      )}
    </div>
  );
}
