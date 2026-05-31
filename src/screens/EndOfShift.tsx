import { useLiveQuery } from "dexie-react-hooks";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import * as api from "@/services/api";
import { Loading, ErrorState } from "@/components/States";
import { TypeTag, SyncBadge } from "@/components/badges";
import { CheckIcon, SkipIcon, SyncIcon } from "@/components/icons";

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
              className="min-h-9 rounded-lg bg-brand px-3 text-xs font-semibold text-white"
            >
              {online ? "Retry sync" : "Go online & sync"}
            </button>
          )}
        </div>
        {summary.inspections.length === 0 ? (
          <Empty text="Nothing captured yet." />
        ) : (
          <ul className="space-y-2">
            {summary.inspections.map(({ inspection, roomNumber }) => (
              <li key={inspection.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                <span className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">Room {roomNumber}</span>
                  <TypeTag type={inspection.type} />
                </span>
                <SyncBadge status={inspection.syncStatus} />
              </li>
            ))}
          </ul>
        )}
        {pending > 0 && !online && (
          <p className="mt-2 text-xs text-slate-500">{pending} report(s) will sync automatically when you're back online.</p>
        )}
      </section>

      <Section title="Completed" icon={<CheckIcon className="h-4 w-4 text-green-800" />}>
        {summary.completed.length === 0 ? <Empty text="No tasks completed yet." /> : (
          <List rows={summary.completed.map((s) => ({ id: s.task.id, primary: `Room ${s.roomNumber}`, type: s.task.type }))} />
        )}
      </Section>

      <Section title="Skipped / inaccessible" icon={<SkipIcon className="h-4 w-4 text-slate-700" />}>
        {summary.skipped.length + summary.inaccessible.length === 0 ? <Empty text="None." /> : (
          <List rows={[...summary.skipped, ...summary.inaccessible].map((s) => ({ id: s.task.id, primary: `Room ${s.roomNumber}`, type: s.task.type, secondary: s.task.reason || "No reason given" }))} />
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
function List({ rows }: { rows: { id: string; primary: string; type: "move_in" | "move_out" | "routine"; secondary?: string }[] }) {
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id} className="rounded-lg border border-slate-200 p-3">
          <span className="flex items-center gap-2">
            <span className="font-semibold text-slate-900">{r.primary}</span>
            <TypeTag type={r.type} />
          </span>
          {r.secondary && <p className="mt-0.5 text-sm text-slate-500">{r.secondary}</p>}
        </li>
      ))}
    </ul>
  );
}
