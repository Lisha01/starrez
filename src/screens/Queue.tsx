import { useCallback, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { formatDateShort } from "@/lib/dates";
import * as api from "@/services/api";
import type { QueueTask } from "@/services/api";
import type { TaskType } from "@/types";
import { Loading } from "@/components/States";
import { RecurringBadge, TypeLabel, AccentBar, TYPE_STYLE } from "@/components/badges";
import Modal from "@/components/Modal";
import { ChevronRight, PlayIcon, SearchIcon, CloseIcon, CheckIcon, FilterIcon, SkipIcon } from "@/components/icons";

const FILTER_GROUPS: { title: string; chips: { key: string; label: string }[] }[] = [
  { title: "Status", chips: [{ key: "remaining", label: "Remaining" }, { key: "skipped", label: "Skipped" }] },
  { title: "Type", chips: [{ key: "move_in", label: "Move-in" }, { key: "move_out", label: "Move-out" }, { key: "routine", label: "Routine" }] },
  { title: "Flag", chips: [{ key: "recurring", label: "Open issue" }] },
];

export default function Queue() {
  const { buildingId } = useParams();
  const currentUser = useSession((s) => s.currentUser);
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<Set<string>>(new Set());
  const [filterOpen, setFilterOpen] = useState(false);
  const [buildingMenuOpen, setBuildingMenuOpen] = useState(false);
  const openBuildingMenu = useCallback(() => setBuildingMenuOpen(true), []);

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
    back: null,
    onTitlePress: buildings && buildings.length > 1 ? openBuildingMenu : null,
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

  // Open a task — completed or not — at its task context.
  const openTask = (q: QueueTask) => navigate(`/task/${q.task.id}`);

  if (queue === undefined) return <Loading />;

  const searching = search.trim().length > 0;
  // Group filtered tasks by floor (skip grouping while searching — flat results).
  const floors = new Map<string, { label: string; tasks: QueueTask[] }>();
  for (const q of filtered) {
    if (!floors.has(q.floor.id)) floors.set(q.floor.id, { label: q.floor.label, tasks: [] });
    floors.get(q.floor.id)!.tasks.push(q);
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1">
      <div className="border-b border-slate-200 p-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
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
          <button
            type="button"
            onClick={() => setFilterOpen(true)}
            aria-label={`Filter tasks${active.size ? ` (${active.size} active)` : ""}`}
            className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <FilterIcon className="h-5 w-5" />
            {active.size > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-xs font-bold text-white">
                {active.size}
              </span>
            )}
          </button>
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
            <TaskRow key={q.task.id} q={q} onOpen={() => openTask(q)} />
          ))}
        </ul>
      ) : (
        [...floors.values()].map((f) => {
          const done = f.tasks.filter((t) => t.task.status === "complete").length;
          return (
            <section key={f.label}>
              <h3 className="sticky top-0 z-10 flex items-center justify-between bg-slate-50 px-4 py-2 text-slate-500">
                <span className="text-xs font-semibold tracking-wide uppercase">{f.label}</span>
                <span className="text-xs font-medium">{done} of {f.tasks.length}</span>
              </h3>
              <ul className="divide-y divide-slate-100">
                {f.tasks.map((q) => (
                  <TaskRow key={q.task.id} q={q} onOpen={() => openTask(q)} />
                ))}
              </ul>
            </section>
          );
        })
      )}
      </div>

      {continueTask && (
        <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => navigate(`/task/${continueTask.task.id}`)}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-gradient text-base font-semibold text-white hover:bg-brand-gradient-dark"
          >
            <PlayIcon className="h-5 w-5" />
            Continue · Room {continueTask.room.number}
          </button>
        </div>
      )}

      {/* building switcher */}
      <Modal open={buildingMenuOpen} title="Switch building" onClose={() => setBuildingMenuOpen(false)}>
        <ul className="space-y-2">
          {(buildings ?? []).map((bp) => {
            const current = bp.building.id === scopedId;
            return (
              <li key={bp.building.id}>
                <button
                  type="button"
                  aria-current={current}
                  onClick={() => {
                    setBuildingMenuOpen(false);
                    navigate(`/b/${bp.building.id}`);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border p-3 text-left ${
                    current ? "border-good bg-blue-50" : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-slate-900">{bp.building.name}</span>
                    <span className="text-xs text-slate-500">
                      {bp.remaining} to do · {bp.complete} of {bp.total} complete
                    </span>
                  </span>
                  {current && <CheckIcon className="h-5 w-5 shrink-0 text-good" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      </Modal>

      {/* filter sheet */}
      <Modal open={filterOpen} title="Filter tasks" onClose={() => setFilterOpen(false)}>
        <div className="space-y-4">
          {FILTER_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="mb-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">{group.title}</p>
              <div className="flex flex-wrap gap-2">
                {group.chips.map(({ key, label }) => {
                  const on = active.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleChip(key)}
                      className={`min-h-9 rounded-full border px-3 text-sm font-semibold ${
                        on ? "border-good bg-good text-white" : "border-slate-300 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              disabled={active.size === 0}
              onClick={() => setActive(new Set())}
              className="min-h-11 flex-1 rounded-lg border border-slate-300 font-semibold text-slate-700 disabled:opacity-40"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => setFilterOpen(false)}
              className="min-h-11 flex-1 rounded-lg bg-brand-gradient font-semibold text-white hover:bg-brand-gradient-dark"
            >
              Show results
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function TaskRow({ q, onOpen }: { q: QueueTask; onOpen: () => void }) {
  const t = TYPE_STYLE[q.task.type];
  const recurring = q.task.flags.recurring;

  // Completed tasks stay in the list at the same height as active rows, still
  // openable so the RA can reopen a room to recheck it.
  if (q.task.status === "complete") {
    return (
      <li>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Room ${q.room.number}, ${t.word}, complete, open to review`}
          className="flex w-full items-stretch gap-3 px-4 py-3.5 text-left hover:bg-slate-50"
        >
          <AccentBar type={q.task.type} muted />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold text-slate-700">Room {q.room.number}</span>
              <TypeLabel type={q.task.type} />
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">
                <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Complete
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">Stop {q.task.routeOrder} · tap to review</p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 self-center text-slate-400" />
        </button>
      </li>
    );
  }

  // Skipped / couldn't-access tasks stay in the list as a muted line so the RA
  // can still see and reopen them.
  if (q.task.status === "skipped" || q.task.status === "could_not_access") {
    const label = q.task.status === "could_not_access" ? "No access" : "Skipped";
    return (
      <li>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Room ${q.room.number}, ${t.word}, ${label}${q.task.reason ? `, ${q.task.reason}` : ""}, open`}
          className="flex w-full items-stretch gap-3 px-4 py-3 text-left hover:bg-slate-50"
        >
          <AccentBar type={q.task.type} muted />
          <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 text-slate-500">
            <span className="flex items-center gap-2">
              <span className="font-medium">Room {q.room.number}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">
                <SkipIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </span>
            </span>
            {q.task.reason && <span className="truncate text-xs">{q.task.reason}</span>}
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 self-center text-slate-400" />
        </button>
      </li>
    );
  }

  const inProgress = q.task.status === "in_progress";
  const detail = [`Stop ${q.task.routeOrder}`];
  if (inProgress) detail.push("in progress");
  if (q.task.flags.baselineReady) detail.push("baseline ready");

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Room ${q.room.number}, ${t.word}${inProgress ? ", in progress" : ""}${recurring ? ", open issue" : ""}, stop ${q.task.routeOrder}, open`}
        className="flex w-full items-stretch gap-3 px-4 py-3.5 text-left hover:bg-brand-50"
      >
        <AccentBar type={q.task.type} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-bold text-slate-900">Room {q.room.number}</span>
            <TypeLabel type={q.task.type} />
            {recurring && <RecurringBadge />}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{detail.join(" · ")}</p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 self-center text-slate-400" />
      </button>
    </li>
  );
}
