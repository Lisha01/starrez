import type { ItemStatus } from "@/types";
import { CheckIcon, AlertIcon, MinusIcon } from "./icons";

const OPTIONS: {
  value: ItemStatus;
  label: string;
  Icon: typeof CheckIcon;
  /** Selected styling. Border weight + bold keep it identifiable without colour. */
  selected: string;
}[] = [
  {
    value: "ok",
    label: "OK",
    Icon: CheckIcon,
    // Calm resting state: soft tint + outline, not a saturated fill (P3.14).
    selected: "border-2 border-ok bg-green-50 text-green-800",
  },
  {
    value: "issue",
    label: "Issue",
    Icon: AlertIcon,
    // Strong fill — an explicitly flagged problem.
    selected: "border-2 border-issue bg-issue text-white",
  },
  {
    value: "na",
    label: "N/A",
    Icon: MinusIcon,
    selected: "border-2 border-na bg-slate-100 text-na",
  },
];

/**
 * The per-item status control. The selected option is conveyed by icon + fill
 * + a thicker coloured border + bold text together — identifiable even in
 * greyscale, not by colour alone (PRD §7). 44px targets.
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
      className="grid grid-cols-3 gap-1.5"
    >
      {OPTIONS.map(({ value: v, label, Icon, selected }) => {
        const isActive = v === value;
        return (
          <button
            key={v}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(v)}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-sm transition-colors ${
              isActive
                ? `${selected} font-bold`
                : "border border-slate-300 bg-white font-semibold text-slate-600 hover:bg-slate-50"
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
