import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { formatDateShort } from "@/lib/dates";
import * as api from "@/services/api";
import { Loading, ProgressBar } from "@/components/States";
import { ChevronRight } from "@/components/icons";

/** Landing when an RA is assigned more than one building (PRD §7.1). */
export default function BuildingPicker() {
  const currentUser = useSession((s) => s.currentUser);
  const navigate = useNavigate();
  usePageChrome("Today", { subtitle: "Choose a building" });

  const buildings = useLiveQuery(
    () => (currentUser ? api.getAssignedBuildings(currentUser) : Promise.resolve([])),
    [currentUser?.id],
  );

  if (buildings === undefined) return <Loading />;

  return (
    <div className="space-y-3 p-4">
      <p className="text-sm text-slate-600">Your assigned buildings for this shift.</p>
      <ul className="space-y-3">
        {buildings.map(({ building, total, complete, skipped, nearestDue }) => (
          <li key={building.id}>
            <button
              type="button"
              onClick={() => navigate(`/b/${building.id}`)}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-4 text-left hover:border-good hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-good"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{building.name}</p>
                <p className="mt-0.5 text-sm text-slate-600">
                  {complete} of {total} complete
                  {skipped > 0 && ` · ${skipped} skipped`}
                  {nearestDue && ` · due ${formatDateShort(nearestDue)}`}
                </p>
                <div className="mt-2">
                  <ProgressBar complete={complete} total={total} />
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
