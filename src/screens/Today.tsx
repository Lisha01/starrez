import { useNavigate } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { useApi } from "@/hooks/useApi";
import * as api from "@/services/api";
import ScreenHeading from "@/components/ScreenHeading";
import { Loading, ErrorState, ProgressBar } from "@/components/States";
import { ChevronRight } from "@/components/icons";

export default function Today() {
  const currentUser = useSession((s) => s.currentUser);
  const navigate = useNavigate();

  const { data, loading, error, reload } = useApi(
    () =>
      currentUser
        ? api.getAssignedBuildings(currentUser)
        : Promise.resolve([]),
    [currentUser?.id],
  );

  if (!currentUser) return null;

  return (
    <div>
      <ScreenHeading
        title="Today"
        subtitle={`${currentUser.name} · ${roleLabel(currentUser.role)}`}
      />

      <div className="space-y-4 p-4">
        <p className="text-sm text-slate-600">
          {currentUser.role === "admin"
            ? "You can view every area and configure routes, templates, and canned descriptions."
            : currentUser.role === "supervisor"
              ? "You can review inspections across all RAs in your area."
              : "Your assigned buildings for this inspection cycle."}
        </p>

        {loading && <Loading />}
        {error && <ErrorState message={error} onRetry={reload} />}

        {data && data.length === 0 && (
          <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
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
                  <p className="mt-0.5 text-sm text-slate-500">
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
      </div>
    </div>
  );
}

function roleLabel(role: string): string {
  if (role === "ra") return "Resident Advisor";
  if (role === "supervisor") return "Supervisor";
  return "Admin";
}
