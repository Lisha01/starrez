import type { RoomStatus } from "@/types";
import { CheckIcon, AlertIcon, MinusIcon, RepeatIcon } from "./icons";

const STATUS_META: Record<
  RoomStatus,
  { label: string; classes: string; Icon: typeof CheckIcon }
> = {
  not_started: {
    label: "Not started",
    classes: "bg-slate-100 text-slate-700",
    Icon: MinusIcon,
  },
  in_progress: {
    label: "In progress",
    classes: "bg-amber-100 text-warn",
    Icon: AlertIcon,
  },
  complete: {
    label: "Complete",
    classes: "bg-green-100 text-ok",
    Icon: CheckIcon,
  },
  skipped: {
    label: "Skipped",
    classes: "bg-slate-100 text-na",
    Icon: RepeatIcon,
  },
};

/** Status chip: icon + text + colour together (PRD §7 — never colour alone). */
export function RoomStatusBadge({ status }: { status: RoomStatus }) {
  const { label, classes, Icon } = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${classes}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

/** Marks an item/room flagged in the last inspection (recurring issue). */
export function RecurringBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-warn ${className}`}
    >
      <RepeatIcon className="h-3.5 w-3.5" />
      Recurring
    </span>
  );
}
