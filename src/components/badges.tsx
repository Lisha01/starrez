import type { SyncStatus, TaskStatus, TaskType } from "@/types";
import { CheckIcon, AlertIcon, MinusIcon, RepeatIcon, SkipIcon, SyncIcon } from "./icons";

// --- task status ------------------------------------------------------------

const STATUS_META: Record<
  TaskStatus,
  { label: string; classes: string; Icon: typeof CheckIcon }
> = {
  not_started: { label: "Not started", classes: "bg-slate-200 text-slate-700", Icon: MinusIcon },
  in_progress: { label: "In progress", classes: "bg-amber-100 text-amber-800", Icon: AlertIcon },
  complete: { label: "Complete", classes: "bg-green-100 text-green-800", Icon: CheckIcon },
  skipped: { label: "Skipped", classes: "bg-slate-200 text-slate-700", Icon: SkipIcon },
  could_not_access: { label: "No access", classes: "bg-slate-200 text-slate-700", Icon: SkipIcon },
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const { label, classes, Icon } = STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${classes}`}>
      <Icon className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

// --- task type tag ----------------------------------------------------------

const TYPE_META: Record<TaskType, { label: string; classes: string }> = {
  move_in: { label: "Move-in", classes: "bg-sky-100 text-sky-800" },
  move_out: { label: "Move-out", classes: "bg-violet-100 text-violet-800" },
  routine: { label: "Routine", classes: "bg-slate-200 text-slate-700" },
};

export function TypeTag({ type }: { type: TaskType }) {
  const { label, classes } = TYPE_META[type];
  return (
    <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-bold ${classes}`}>
      {label}
    </span>
  );
}

export const typeLabel = (type: TaskType): string => TYPE_META[type].label;

// --- flags ------------------------------------------------------------------

export function RecurringBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 ${className}`}>
      <RepeatIcon className="h-3.5 w-3.5" />
      Recurring
    </span>
  );
}

export function BaselineReadyBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800">
      <CheckIcon className="h-3.5 w-3.5" />
      Baseline ready
    </span>
  );
}

// --- sync status ------------------------------------------------------------

const SYNC_META: Record<SyncStatus, { label: string; classes: string }> = {
  synced: { label: "Synced", classes: "bg-green-100 text-green-800" },
  pending: { label: "Pending", classes: "bg-amber-100 text-amber-800" },
  failed: { label: "Failed", classes: "bg-red-100 text-red-800" },
};

export function SyncBadge({ status }: { status: SyncStatus }) {
  const { label, classes } = SYNC_META[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${classes}`}>
      <SyncIcon className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}
