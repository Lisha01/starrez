import type { ItemStatus } from "@/types";
import { CheckIcon, AlertIcon, MinusIcon } from "./icons";

const OPTIONS: {
  value: ItemStatus;
  label: string;
  Icon: typeof CheckIcon;
  active: string;
}[] = [
  { value: "ok", label: "OK", Icon: CheckIcon, active: "bg-ok text-white" },
  { value: "issue", label: "Issue", Icon: AlertIcon, active: "bg-issue text-white" },
  { value: "na", label: "N/A", Icon: MinusIcon, active: "bg-na text-white" },
];

/**
 * The per-item status control. Each option pairs an icon, a text label, and a
 * colour (PRD §7). 44px targets. Used inline on every checklist row.
 */
export default function StatusControl({
  value,
  onChange,
  itemLabel,
}: {
  value: ItemStatus;
  onChange: (status: ItemStatus) => void;
  itemLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={`Status for ${itemLabel}`}
      className="grid grid-cols-3 gap-1"
    >
      {OPTIONS.map(({ value: v, label, Icon, active }) => {
        const isActive = v === value;
        return (
          <button
            key={v}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(v)}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold transition-colors ${
              isActive
                ? `${active} border-transparent`
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
