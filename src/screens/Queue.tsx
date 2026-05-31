import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { formatDateShort } from "@/lib/dates";
import * as api from "@/services/api";
import type { QueueTask } from "@/services/api";
import { Loading } from "@/components/States";
import { TaskStatusBadge, TypeTag, RecurringBadge, BaselineReadyBadge } from "@/components/badges";
import { ChevronRight, PlayIcon } from "@/components/icons";

export default function Queue() {
  const currentUser = useSession((s) => s.currentUser);
  const navigate = useNavigate();

  const queue = useLiveQuery(
    () => (currentUser ? api.getQueue(currentUser) : Promise.resolve([])),
    [currentUser?.id],
  );
  const buildings = useLiveQuery(
    () => (currentUser ? api.getAssignedBuildings(currentUser) : Promise.resolve([])),
    [currentUser?.id],
  );
  const continueTask = useLiveQuery(
    () => (currentUser ? api.getContinueTask(currentUser) : Promise.resolve(null)),
    [currentUser?.id],
  );

  const multiBuilding = (buildings?.length ?? 0) > 1;
  const remaining = (queue ?? []).filter(
    (q) => q.task.status === "not_started" || q.task.status === "in_progress",
  ).length;
  const nearestDue = (queue ?? [])
    .map((q) => q.task.dueDate)
    .sort()[0];

  usePageChrome(multiBuilding ? "Today" : (buildings?.[0]?.building.name ?? "Queue"), {
    subtitle:
      queue === undefined
        ? undefined
        : `${remaining} to do${nearestDue ? ` · due ${formatDateShort(nearestDue)}` : ""}`,
  });

  if (queue === undefined) return <Loading />;

  // Group by building -> floor, preserving walking order.
  const byBuilding = new Map<string, { name: string; floors: Map<string, { label: string; tasks: QueueTask[] }> }>();
  for (const q of queue) {
    if (!byBuilding.has(q.building.id)) byBuilding.set(q.building.id, { name: q.building.name, floors: new Map() });
    const b = byBuilding.get(q.building.id)!;
    if (!b.floors.has(q.floor.id)) b.floors.set(q.floor.id, { label: q.floor.label, tasks: [] });
    b.floors.get(q.floor.id)!.tasks.push(q);
  }

  return (
    <div className="pb-6">
      {continueTask && (
        <div className="border-b border-slate-200 bg-slate-50 p-4">
          <button
            type="button"
            onClick={() => navigate(`/task/${continueTask.task.id}`)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-base font-semibold text-white hover:bg-brand-600"
          >
            <PlayIcon className="h-5 w-5" />
            Continue · Room {continueTask.room.number}
          </button>
        </div>
      )}

      {queue.length === 0 && (
        <p className="p-6 text-center text-sm text-slate-500">No tasks assigned.</p>
      )}

      {[...byBuilding.values()].map((b) => (
        <section key={b.name}>
          {multiBuilding && (
            <h2 className="bg-slate-100 px-4 py-1.5 text-sm font-bold text-slate-700">{b.name}</h2>
          )}
          {[...b.floors.values()].map((f) => {
            const done = f.tasks.filter((t) => t.task.status === "complete").length;
            return (
              <div key={f.label}>
                <h3 className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2">
                  <span className="text-sm font-bold text-slate-700">{f.label}</span>
                  <span className="text-xs font-medium text-slate-600">{done} of {f.tasks.length}</span>
                </h3>
                <ul className="divide-y divide-slate-100">
                  {f.tasks.map((q) => (
                    <li key={q.task.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/task/${q.task.id}`)}
                        aria-label={`Room ${q.room.number}, ${q.task.type.replace("_", "-")}, ${q.task.status.replace(/_/g, " ")}, open`}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-brand-50"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold text-slate-900">Room {q.room.number}</span>
                            <TypeTag type={q.task.type} />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-slate-500">Stop {q.task.routeOrder}</span>
                            <TaskStatusBadge status={q.task.status} />
                            {q.task.flags.recurring && <RecurringBadge />}
                            {q.task.flags.baselineReady && q.task.type === "move_out" && <BaselineReadyBadge />}
                          </div>
                        </div>
                        <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
