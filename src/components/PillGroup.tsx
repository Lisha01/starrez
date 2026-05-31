interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * Lightweight single-select pills. The selected pill is conveyed by a soft
 * tonal tint + coloured border + bold weight together (not colour alone, and
 * never a solid navy fill — navy is reserved for action buttons). Each pill is
 * a labelled control exposing its pressed state; 44px targets.
 */
export default function PillGroup<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(opt.value)}
            className={`min-h-11 rounded-full border px-3.5 text-sm transition-colors ${
              selected
                ? "border-brand bg-brand-50 font-semibold text-brand"
                : "border-slate-300 font-medium text-slate-700 hover:bg-slate-50"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
