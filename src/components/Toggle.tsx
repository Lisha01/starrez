interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  id?: string;
  /** When set, shows the current state in text next to the switch (e.g. No / Yes). */
  stateLabels?: { on: string; off: string };
}

/** Accessible switch (role="switch"), 44px target, label carries the meaning. */
export default function Toggle({
  checked,
  onChange,
  label,
  description,
  id,
  stateLabels,
}: Props) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-center justify-between gap-3 py-1"
    >
      <span>
        <span className="font-medium text-slate-900">{label}</span>
        {description && (
          <span className="block text-sm text-slate-500">{description}</span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {stateLabels && (
          <span
            aria-hidden="true"
            className={`text-sm font-semibold ${checked ? "text-brand" : "text-slate-500"}`}
          >
            {checked ? stateLabels.on : stateLabels.off}
          </span>
        )}
        <button
          type="button"
          id={id}
          role="switch"
          aria-checked={checked}
          aria-label={label}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
            checked ? "bg-brand" : "bg-slate-300"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow ring-1 ring-black/10 transition-transform ${
              checked ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </span>
    </label>
  );
}
