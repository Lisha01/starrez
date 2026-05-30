import { useNavigate } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { useApi } from "@/hooks/useApi";
import { usePageChrome } from "@/hooks/usePageChrome";
import { formatDateShort } from "@/lib/dates";
import * as api from "@/services/api";
import { Loading, ErrorState, ProgressBar } from "@/components/States";
import { ChevronRight, ClipboardIcon } from "@/components/icons";

export default function Today() {
  const currentUser = useSession((s) => s.currentUser);
  const navigate = useNavigate();

  const cycleQ = useApi(() => api.getCurrentCycle(), []);
  const { data, loading, error, reload } = useApi(
    () =>
      currentUser
        ? api.getAssignedBuildings(currentUser)
        : Promise.resolve([]),
    [currentUser?.id],
  );

  usePageChrome("Today", {
    subtitle: cycleQ.data ? `${cycleQ.data.type} cycle` : undefined,
  });

  if (!currentUser) return null;

  const totals = (data ?? []).reduce(
    (acc, b) => ({
      complete: acc.complete + b.complete,
      skipped: acc.skipped + b.skipped,
      remaining: acc.remaining + (b.total - b.complete),
    }),
    { complete: 0, skipped: 0, remaining: 0 },
  );

  return (
    <div>
      <div className="space-y-4 p-4">
        {/* cycle summary */}
        {cycleQ.data && (
          <section className="rounded-xl border border-brand/15 bg-brand-50 p-4">
            <p className="text-base font-bold text-brand">{cycleQ.data.name}</p>
            <p className="mt-0.5 text-sm text-slate-600">
              Due {formatDateShort(cycleQ.data.dueDate)}
            </p>
            <p className="mt-2 text-sm font-medium text-slate-700">
              {totals.complete} complete · {totals.remaining} remaining ·{" "}
              {totals.skipped} skipped
            </p>
          </section>
        )}

        <h2 className="text-sm font-bold tracking-wide text-slate-500 uppercase">
          Assigned buildings
        </h2>

        {loading && <Loading />}
        {error && <ErrorState message={error} onRetry={reload} />}

        {data && data.length === 0 && (
          <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
            No buildings are assigned to you.
          </p>
        )}

        <ul className="space-y-3">
          {data?.map(({ building, total, complete, skipped }) => (
            <li key={building.id}>
              <button
                type="button"
                onClick={() => navigate(`/building/${building.id}`)}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-4 text-left hover:border-brand hover:bg-brand-50"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">{building.name}</p>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {complete} of {total} complete
                    {skipped > 0 && ` · ${skipped} skipped`}
                  </p>
                  <div className="mt-2">
                    <ProgressBar complete={complete} total={total} />
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" />
              </button>
            </li>
          ))}
        </ul>

        {data && data.length > 0 && (
          <button
            type="button"
            onClick={() => navigate("/end-of-shift")}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ClipboardIcon className="h-5 w-5" />
            Finish shift
          </button>
        )}
      </div>
    </div>
  );
}
