import { useLiveQuery } from "dexie-react-hooks";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import * as api from "@/services/api";
import { Loading, ErrorState } from "@/components/States";
import { SyncBadge, TypeLabel, AccentBar } from "@/components/badges";
import { CheckIcon, SkipIcon, SyncIcon } from "@/components/icons";
import type { TaskType } from "@/types";

const greenCheck = (
  <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-green-600">
    <CheckIcon className="h-3.5 w-3.5 text-white" />
  </span>
);

export default function EndOfShift() {
  const currentUser = useSession((s) => s.currentUser);
  const online = useSession((s) => s.online);
  const setOnline = useSession((s) => s.setOnline);

  const summary = useLiveQuery(
    () => (currentUser ? api.getShiftSummary(currentUser) : Promise.resolve(null)),
    [currentUser?.id],
  );
  usePageChrome("End of shift", { subtitle: "Shift summary", back: "/" });

  if (summary === undefined) return <Loading />;
  if (summary === null) return <ErrorState message="Could not load summary." />;

  const pending = summary.inspections.filter((i) => i.inspection.syncStatus !== "synced").length;

  return (
    <div className="space-y-5 p-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat value={summary.completed.length} label="Complete" tone="text-green-800" />
        <Stat value={summary.skipped.length + summary.inaccessible.length} label="Skipped" tone="text-slate-700" />
        <Stat value={summary.remaining} label="Remaining" tone="text-amber-800" />
      </div>

      {/* sync status */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-500 uppercase">
            <SyncIcon className="h-4 w-4" /> Sync
          </h2>
          {pending > 0 && (
            <button
              type="button"
              onClick={() => void setOnline(true)}
              className="min-h-9 rounded-lg bg-brand-gradient px-3 text-xs font-semibold text-white hover:bg-brand-gradient-dark"
            >
              {online ? "Retry sync" : "Go online & sync"}
            </button>
          )}
        </div>
        {summary.inspections.length === 0 ? (
          <Empty text="Nothing captured yet." />
        ) : (
          <ul className="space-y-2">
            {summary.inspections.map(({ inspection, roomNumber, raName }) => (
              <TaskLine
                key={inspection.id}
                type={inspection.type}
                roomNumber={roomNumber}
                secondary={`by ${raName}`}
                right={<SyncBadge status={inspection.syncStatus} />}
              />
            ))}
          </ul>
        )}
        {pending > 0 && !online && (
          <p className="mt-2 text-xs text-slate-500">{pending} report(s) will sync automatically when you're back online.</p>
        )}
      </section>

      <Section title="Completed" icon={<CheckIcon className="h-4 w-4 text-green-800" />}>
        {summary.completed.length === 0 ? <Empty text="No tasks completed yet." /> : (
          <ul className="space-y-2">
            {summary.completed.map((s) => (
              <TaskLine key={s.task.id} type={s.task.type} roomNumber={s.roomNumber} right={greenCheck} />
            ))}
          </ul>
        )}
      </Section>

      <Section title="Skipped / inaccessible" icon={<SkipIcon className="h-4 w-4 text-slate-700" />}>
        {summary.skipped.length + summary.inaccessible.length === 0 ? <Empty text="None." /> : (
          <ul className="space-y-2">
            {[...summary.skipped, ...summary.inaccessible].map((s) => (
              <TaskLine key={s.task.id} type={s.task.type} roomNumber={s.roomNumber} secondary={s.task.reason || "No reason given"} />
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function Stat({ value, label, tone }: { value: number; label: string; tone: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className={`text-2xl font-bold ${tone}`}>{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}
function Section({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-500 uppercase">{icon}{title}</h2>
      {children}
    </section>
  );
}
function Empty({ text }: { text: string }) {
  return <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">{text}</p>;
}

/** Shared list row: type accent bar + label + quiet secondary line + right slot. */
function TaskLine({
  type,
  roomNumber,
  secondary,
  right,
}: {
  type: TaskType;
  roomNumber: string;
  secondary?: string;
  right?: React.ReactNode;
}) {
  return (
    <li className="flex items-stretch gap-3 rounded-lg border border-slate-200 p-3">
      <AccentBar type={type} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-slate-900">Room {roomNumber}</span>
          <TypeLabel type={type} />
        </div>
        {secondary && <p className="mt-0.5 text-xs text-slate-500">{secondary}</p>}
      </div>
      {right && <div className="shrink-0 self-center">{right}</div>}
    </li>
  );
}
