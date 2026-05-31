import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { formatDateShort } from "@/lib/dates";
import * as api from "@/services/api";
import type { QueueTask } from "@/services/api";
import type { TaskType } from "@/types";
import { Loading } from "@/components/States";
import { TaskStatusBadge, TypeTag, RecurringBadge, BaselineReadyBadge } from "@/components/badges";
import { ChevronRight, PlayIcon, SearchIcon, CloseIcon, CheckIcon, ClipboardIcon } from "@/components/icons";

const CHIPS: { key: string; label: string }[] = [
  { key: "remaining", label: "Remaining" },
  { key: "skipped", label: "Skipped" },
  { key: "move_in", label: "Move-in" },
  { key: "move_out", label: "Move-out" },
  { key: "routine", label: "Routine" },
  { key: "recurring", label: "Recurring" },
];

export default function Queue() {
  const { buildingId } = useParams();
  const currentUser = useSession((s) => s.currentUser);
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<Set<string>>(new Set());

  const buildings = useLiveQuery(
    () => (currentUser ? api.getAssignedBuildings(currentUser) : Promise.resolve([])),
    [currentUser?.id],
  );
  const scopedId = buildingId ?? buildings?.[0]?.building.id;
  const buildingName = buildings?.find((b) => b.building.id === scopedId)?.building.name;

  const queue = useLiveQuery(
    () => (currentUser && scopedId ? api.getQueue(currentUser, scopedId) : Promise.resolve([])),
    [currentUser?.id, scopedId],
  );
  const continueTask = useLiveQuery(
    () => (currentUser && scopedId ? api.getContinueTask(currentUser, scopedId) : Promise.resolve(null)),
    [currentUser?.id, scopedId],
  );

  const remaining = (queue ?? []).filter(
    (q) => q.task.status === "not_started" || q.task.status === "in_progress",
  ).length;
  const nearestDue = (queue ?? []).map((q) => q.task.dueDate).sort()[0];

  usePageChrome(buildingName ?? "Queue", {
    subtitle: queue === undefined ? undefined : `${remaining} to do${nearestDue ? ` · due ${formatDateShort(nearestDue)}` : ""}`,
    back: buildingId ? "/" : undefined,
  });

  const filtered = useMemo(() => {
    let list = queue ?? [];
    const statusChips = ["remaining", "skipped"].filter((c) => active.has(c));
    const typeChips = (["move_in", "move_out", "routine"] as TaskType[]).filter((c) => active.has(c));
    list = list.filter((q) => {
      const isRemaining = q.task.status === "not_started" || q.task.status === "in_progress";
      const isSkipped = q.task.status === "skipped" || q.task.status === "could_not_access";
      if (statusChips.length && !((active.has("remaining") && isRemaining) || (active.has("skipped") && isSkipped))) return false;
      if (typeChips.length && !typeChips.includes(q.task.type)) return false;
      if (active.has("recurring") && !q.task.flags.recurring) return false;
      return true;
    });
    const term = search.trim().toLowerCase();
    if (term) {
      list = list.filter(
        (q) =>
          q.room.number.toLowerCase().includes(term) ||
          (q.resident?.name.toLowerCase().includes(term) ?? false),
      );
    }
    return list;
  }, [queue, active, search]);

  function toggleChip(key: string) {
    setActive((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  if (queue === undefined) return <Loading />;

  const searching = search.trim().length > 0;
  // Group filtered tasks by floor (skip grouping while searching — flat results).
  const floors = new Map<string, { label: string; tasks: QueueTask[] }>();
  for (const q of filtered) {
    if (!floors.has(q.floor.id)) floors.set(q.floor.id, { label: q.floor.label, tasks: [] });
    floors.get(q.floor.id)!.tasks.push(q);
  }

  return (
    <div className="pb-6">
      <div className="space-y-3 border-b border-slate-200 p-3">
        {continueTask && (
          <button
            type="button"
            onClick={() => navigate(`/task/${continueTask.task.id}`)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-base font-semibold text-white hover:bg-brand-600"
          >
            <PlayIcon className="h-5 w-5" />
            Continue · Room {continueTask.room.number}
          </button>
        )}

        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search room or resident"
            aria-label="Search room or resident"
            className="min-h-11 w-full rounded-lg border border-slate-300 pl-10 pr-9 text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-500 hover:bg-slate-100"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1" role="group" aria-label="Filter tasks">
          {CHIPS.map(({ key, label }) => {
            const on = active.has(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => toggleChip(key)}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
                  on ? "border-brand bg-brand text-white" : "border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 && (
        <p className="p-6 text-center text-sm text-slate-500">
          {searching || active.size ? "No tasks match." : "No tasks assigned."}
        </p>
      )}

      {searching ? (
        <ul className="divide-y divide-slate-100">
          {filtered.map((q) => (
            <TaskRow key={q.task.id} q={q} onOpen={() => navigate(`/task/${q.task.id}`)} />
          ))}
        </ul>
      ) : (
        [...floors.values()].map((f) => {
          const done = f.tasks.filter((t) => t.task.status === "complete").length;
          return (
            <section key={f.label}>
              <h3 className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2">
                <span className="text-sm font-bold text-slate-700">{f.label}</span>
                <span className="text-xs font-medium text-slate-600">{done} of {f.tasks.length}</span>
              </h3>
              <ul className="divide-y divide-slate-100">
                {f.tasks.map((q) => (
                  <TaskRow key={q.task.id} q={q} onOpen={() => navigate(`/task/${q.task.id}`)} />
                ))}
              </ul>
            </section>
          );
        })
      )}

      {!searching && queue.length > 0 && (
        <div className="p-4">
          <button
            type="button"
            onClick={() => navigate("/end-of-shift")}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ClipboardIcon className="h-5 w-5" />
            Finish shift
          </button>
        </div>
      )}
    </div>
  );
}

function TaskRow({ q, onOpen }: { q: QueueTask; onOpen: () => void }) {
  const ariaLabel = `Room ${q.room.number}, ${q.task.type.replace("_", "-")}, ${q.task.status.replace(/_/g, " ")}, open`;

  // Completed tasks collapse to a compact one-line row.
  if (q.task.status === "complete") {
    return (
      <li>
        <button
          type="button"
          onClick={onOpen}
          aria-label={ariaLabel}
          className="flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-slate-50"
        >
          <span className="font-semibold text-slate-900">Room {q.room.number}</span>
          <TypeTag type={q.task.type} />
          <span className="text-xs text-slate-500">Stop {q.task.routeOrder}</span>
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-green-800">
            <CheckIcon className="h-3.5 w-3.5" />
            Complete
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={ariaLabel}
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
  );
}
