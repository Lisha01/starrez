import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { buildComparison } from "@/lib/comparison";
import { TYPE_LABEL, SEVERITY_LABEL } from "@/lib/labels";
import { formatDateTime } from "@/lib/dates";
import AnnotatedPhoto from "@/components/AnnotatedPhoto";
import * as api from "@/services/api";
import type { ItemStatus } from "@/types";
import { Loading, ErrorState } from "@/components/States";

const STATE_CLASS: Record<ItemStatus, string> = {
  good: "bg-green-100 text-green-800",
  issue: "bg-red-100 text-red-800",
  na: "bg-slate-200 text-slate-700",
};
const STATE_LABEL: Record<ItemStatus, string> = { good: "Good", issue: "Issue", na: "N/A" };

export default function Comparison() {
  const { taskId = "" } = useParams();
  const navigate = useNavigate();
  const currentUser = useSession((s) => s.currentUser);

  const data = useLiveQuery(() => api.getComparisonData(taskId), [taskId]);
  usePageChrome("Comparison report", { subtitle: data ? `Room ${data.room.number} · move-out` : undefined, back: "/" });

  if (data === undefined) return <Loading />;
  if (data === null) return <ErrorState message="No inspection found for this task." />;

  const rows = buildComparison(data.template, data.baseline, data.inspection);
  const changed = rows.filter((r) => r.changed);

  async function next() {
    if (!currentUser || !data) return;
    const n = await api.getNextTask(currentUser, data.task.routeOrder, data.building.id);
    navigate(n ? `/task/${n.task.id}` : "/end-of-shift", { replace: true });
  }

  return (
    <div className="space-y-4 p-4">
      <div className="rounded-xl bg-violet-50 p-4">
        <p className="text-xs font-semibold tracking-wide text-violet-800 uppercase">Move-in vs move-out</p>
        <p className="mt-0.5 text-lg font-bold text-slate-900">{data.inspection.outcome}</p>
        <p className="mt-1 text-sm text-slate-600">
          {changed.length === 0 ? "No items changed since move-in." : `${changed.length} item(s) changed since move-in.`}
        </p>
        {/* audit record — who inspected and when (evidence for disputes) */}
        {data.inspection.confirmedAt && (
          <p className="mt-2 border-t border-violet-200/70 pt-2 text-xs text-slate-600">
            Inspected by {data.inspectorName} · {formatDateTime(data.inspection.confirmedAt)}
          </p>
        )}
      </div>

      {!data.baseline && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-slate-700">
          No move-in baseline existed — this is a standalone move-out report.
        </p>
      )}

      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.itemId} className={`rounded-xl border p-3 ${r.changed ? "border-violet-300 bg-violet-50/40" : "border-slate-200"}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">{r.label}</span>
              {r.newProblem && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">New</span>}
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs">
              <span className="text-slate-500">Move-in</span>
              <span className={`rounded-full px-2 py-0.5 font-semibold ${STATE_CLASS[r.baseline]}`}>{STATE_LABEL[r.baseline]}</span>
              <span aria-hidden="true" className="text-slate-400">→</span>
              <span className="text-slate-500">Move-out</span>
              <span className={`rounded-full px-2 py-0.5 font-semibold ${STATE_CLASS[r.moveOut]}`}>{STATE_LABEL[r.moveOut]}</span>
            </div>
            {r.moveOut === "issue" && (
              <p className="mt-1 text-sm text-slate-700">
                {r.issueType && TYPE_LABEL[r.issueType]}{r.severity ? ` · ${SEVERITY_LABEL[r.severity]}` : ""}
                {r.chargeable ? " · Chargeable" : ""}{r.description ? ` — ${r.description}` : ""}
              </p>
            )}
            {r.photos.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-3">
                {r.photos.map((p) => (
                  <li key={p.id} className="w-20">
                    <AnnotatedPhoto src={p.imageDataUrl} alt={p.caption || "Inspection photo"} annotations={p.annotations} className="w-full" />
                    <p className="mt-0.5 text-[10px] leading-tight text-slate-500">{formatDateTime(p.timestamp)}</p>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <button type="button" onClick={next} className="min-h-12 w-full rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-600">
        Continue to next task
      </button>
    </div>
  );
}
