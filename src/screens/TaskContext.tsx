import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { useSession } from "@/store/useSession";
import { useInspection } from "@/store/useInspection";
import { usePageChrome } from "@/hooks/usePageChrome";
import { formatDateLong } from "@/lib/dates";
import * as api from "@/services/api";
import type { TaskContext as TaskCtx } from "@/services/api";
import { Loading, ErrorState } from "@/components/States";
import { TypeTag, RecurringBadge } from "@/components/badges";
import { PriorIssueDetail } from "@/components/PriorIssue";
import Toggle from "@/components/Toggle";
import Modal from "@/components/Modal";
import { ChevronDown, PersonIcon } from "@/components/icons";

const MEANING: Record<TaskCtx["task"]["type"], string> = {
  move_in: "Setting the baseline for the incoming resident. No charges.",
  move_out: "Comparing against the move-in baseline — flag only what changed.",
  routine: "Health & safety check. Routes maintenance only; no charges.",
};

export default function TaskContext() {
  const { taskId = "" } = useParams();
  const navigate = useNavigate();
  const currentUser = useSession((s) => s.currentUser);
  const start = useInspection((s) => s.start);
  const draft = useInspection((s) => s.draft);
  const setResidentPresent = useInspection((s) => s.setResidentPresent);
  const [accessOpen, setAccessOpen] = useState(false);

  const ctx = useLiveQuery(
    () => (currentUser ? api.getTaskContext(currentUser, taskId).catch(() => null) : Promise.resolve(null)),
    [currentUser?.id, taskId],
  );

  useEffect(() => {
    if (ctx && currentUser) void start(ctx, currentUser.id);
  }, [ctx, currentUser, start]);

  usePageChrome(ctx ? `Room ${ctx.room.number}` : "Task", {
    subtitle: ctx ? `${ctx.room.roomType.replace(/_/g, " ")}` : undefined,
    back: ctx ? `/b/${ctx.building.id}` : "/",
  });

  if (ctx === undefined) return <Loading />;
  if (ctx === null) return <ErrorState message="Task not found or not authorized." />;

  const { task, room, resident, template, baseline, prior } = ctx;
  const labelOf = (id: string) =>
    template.sections.flatMap((s) => s.items).find((i) => i.id === id)?.label ?? id;
  const residentPresent = draft?.residentPresent ?? false;
  const flagged = prior?.flaggedItems ?? [];
  const preExisting = flagged.filter((f) => f.origin === "pre_existing");
  const duringStay = flagged.filter((f) => f.origin === "during_stay");

  return (
    <div className="space-y-4 p-4">
      {/* type + meaning */}
      <section className="rounded-xl border border-slate-200 p-4">
        <div className="flex items-center gap-2">
          <TypeTag type={task.type} />
          <span className="text-sm font-semibold text-slate-900">Inspection</span>
        </div>
        <p className="mt-2 text-sm text-slate-600">{MEANING[task.type]}</p>
      </section>

      {/* move-out baseline / last inspection */}
      {task.type === "move_out" ? (
        <BaselineCard baseline={baseline} labelOf={labelOf} />
      ) : (
        <LastInspection prior={prior} labelOf={labelOf} />
      )}

      {/* recurring — exact prior issues, split by who is responsible */}
      {flagged.length > 0 && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-4">
          <div className="flex items-center gap-2">
            <RecurringBadge />
            <h2 className="font-semibold text-slate-900">Re-check these issues</h2>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Recorded on the last inspection ({formatDateLong(prior!.date)}).
          </p>

          {preExisting.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Pre-existing at move-in · property's responsibility
              </p>
              <ul className="mt-2 space-y-2">
                {preExisting.map((f) => (
                  <li key={f.itemId} className="rounded-lg bg-white/70 p-2">
                    <PriorIssueDetail item={f} label={labelOf(f.itemId)} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {duringStay.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Raised during the stay
              </p>
              <ul className="mt-2 space-y-2">
                {duringStay.map((f) => (
                  <li key={f.itemId} className="rounded-lg bg-white/70 p-2">
                    <PriorIssueDetail item={f} label={labelOf(f.itemId)} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* resident */}
      <section className="rounded-xl border border-slate-200 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand">
            <PersonIcon />
          </span>
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Resident</p>
            <p className="font-semibold text-slate-900">
              {resident ? resident.name : "Vacant — no current resident"}
            </p>
          </div>
        </div>
      </section>

      {/* resident present toggle */}
      <section className="rounded-xl border border-slate-200 p-4">
        <Toggle
          id="resident-present"
          checked={residentPresent}
          onChange={setResidentPresent}
          label="Resident present?"
          description="Enables resident comments and the sign-off step."
          stateLabels={{ on: "Yes", off: "No" }}
        />
      </section>

      <button
        type="button"
        onClick={() => navigate(`/task/${task.id}/inspect`)}
        className="min-h-12 w-full rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-600"
      >
        {task.status === "in_progress" ? "Continue inspection" : "Start inspection"}
      </button>

      <button
        type="button"
        onClick={() => setAccessOpen(true)}
        className="min-h-11 w-full rounded-xl border border-slate-300 text-sm font-semibold text-slate-600 hover:bg-slate-50"
      >
        Can't access this room
      </button>

      <AccessModal
        open={accessOpen}
        roomNumber={room.number}
        onClose={() => setAccessOpen(false)}
        onConfirm={async (reason) => {
          await api.setTaskStatus(task.id, "could_not_access", reason);
          setAccessOpen(false);
          navigate(`/b/${ctx.building.id}`);
        }}
      />
    </div>
  );
}

function BaselineCard({
  baseline,
  labelOf,
}: {
  baseline: TaskCtx["baseline"];
  labelOf: (id: string) => string;
}) {
  const [open, setOpen] = useState(false);
  if (!baseline) {
    return (
      <section className="rounded-xl border border-amber-300 bg-amber-50 p-4">
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Move-in baseline</p>
        <p className="mt-1 text-sm text-slate-700">
          No move-in baseline on record — this will be a standalone move-out report.
        </p>
      </section>
    );
  }
  const flagged = Object.entries(baseline.items).filter(([, v]) => v.status !== "good");
  return (
    <section className="rounded-xl border border-violet-200 bg-violet-50">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 p-4 text-left"
      >
        <span>
          <span className="block text-xs font-semibold tracking-wide text-slate-600 uppercase">
            Move-in baseline · {formatDateLong(baseline.date)}
          </span>
          <span className="font-semibold text-slate-900">
            {flagged.length === 0 ? "All items good at move-in" : `${flagged.length} item(s) flagged at move-in`}
          </span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-violet-200/60 p-4 text-sm text-slate-700">
          {flagged.length === 0 ? (
            <p>Every item was recorded as good at move-in.</p>
          ) : (
            <ul className="list-disc pl-5">
              {flagged.map(([id, v]) => (
                <li key={id}>
                  <span className="font-medium">{labelOf(id)}</span>
                  {v.description ? ` — ${v.description}` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function LastInspection({
  prior,
  labelOf,
}: {
  prior: TaskCtx["prior"];
  labelOf: (id: string) => string;
}) {
  const [open, setOpen] = useState(false);
  if (!prior) {
    return (
      <section className="rounded-xl border border-slate-200 p-4">
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Last inspection</p>
        <p className="mt-1 text-sm text-slate-600">No previous inspection on record.</p>
      </section>
    );
  }
  return (
    <section className="rounded-xl border border-slate-200">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 p-4 text-left"
      >
        <span>
          <span className="block text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Last inspection · {formatDateLong(prior.date)}
          </span>
          <span className="font-semibold text-slate-900">{prior.outcome}</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-slate-100 p-4 text-sm text-slate-700">
          {prior.flaggedItems.length > 0 ? (
            <ul className="space-y-2">
              {prior.flaggedItems.map((f) => (
                <li key={f.itemId}>
                  <PriorIssueDetail item={f} label={labelOf(f.itemId)} />
                </li>
              ))}
            </ul>
          ) : (
            <p>No items were flagged last time.</p>
          )}
        </div>
      )}
    </section>
  );
}

function AccessModal({
  open,
  roomNumber,
  onClose,
  onConfirm,
}: {
  open: boolean;
  roomNumber: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <Modal open={open} title={`Can't access Room ${roomNumber}?`} onClose={onClose}>
      <p className="text-sm text-slate-600">
        It will be marked "Could not access", excluded from the completed count, and
        listed at end of shift.
      </p>
      <label className="mt-3 block text-sm font-medium text-slate-700">
        Reason
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm"
          placeholder="e.g. No answer, door double-locked"
        />
      </label>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={onClose} className="min-h-11 flex-1 rounded-lg border border-slate-300 font-semibold text-slate-700">
          Cancel
        </button>
        <button
          type="button"
          disabled={reason.trim() === ""}
          onClick={() => onConfirm(reason.trim())}
          className="min-h-11 flex-1 rounded-lg bg-brand font-semibold text-white disabled:opacity-40"
        >
          Mark inaccessible
        </button>
      </div>
    </Modal>
  );
}
