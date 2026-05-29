import { useSession } from "@/store/useSession";
import { useApi } from "@/hooks/useApi";
import { usePageChrome } from "@/hooks/usePageChrome";
import * as api from "@/services/api";
import { Loading } from "@/components/States";

/** RA profile. Single role in this build — Resident Advisor. */
export default function Profile() {
  const currentUser = useSession((s) => s.currentUser);
  usePageChrome("Profile");

  const { data, loading } = useApi(
    () =>
      currentUser
        ? api.getAssignedBuildings(currentUser)
        : Promise.resolve([]),
    [currentUser?.id],
  );

  if (!currentUser) return null;

  const initials = currentUser.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="space-y-5 p-4">
      <div className="flex flex-col items-center pt-4 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-brand text-2xl font-bold text-white">
          {initials}
        </span>
        <h2 className="mt-3 text-xl font-bold text-slate-900">
          {currentUser.name}
        </h2>
        <p className="text-sm text-slate-600">Resident Advisor</p>
      </div>

      <section className="rounded-xl border border-slate-200">
        <h3 className="border-b border-slate-100 px-4 py-3 text-sm font-bold tracking-wide text-slate-500 uppercase">
          Assigned areas
        </h3>
        {loading ? (
          <Loading />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data?.map(({ building, complete, total }) => (
              <li key={building.id} className="flex items-center justify-between px-4 py-3">
                <span className="font-medium text-slate-900">{building.name}</span>
                <span className="text-sm text-slate-500">
                  {complete}/{total} done
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="px-1 text-xs text-slate-500">
        You can see only rooms in your assigned areas and only your own
        inspections.
      </p>
    </div>
  );
}
