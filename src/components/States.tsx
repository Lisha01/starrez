interface LoadingProps {
  label?: string;
}

export function Loading({ label = "Loading…" }: LoadingProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 p-10 text-slate-500">
      <span
        className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-brand"
        aria-hidden="true"
      />
      <p role="status">{label}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
      <p className="font-medium text-issue" role="alert">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-lg bg-brand-gradient px-4 font-semibold text-white hover:bg-brand-gradient-dark"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function ProgressBar({
  complete,
  total,
}: {
  complete: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((complete / total) * 100) : 0;
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
      role="progressbar"
      aria-valuenow={complete}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-label={`${complete} of ${total} complete`}
    >
      <div className="h-full rounded-full bg-good" style={{ width: `${pct}%` }} />
    </div>
  );
}
