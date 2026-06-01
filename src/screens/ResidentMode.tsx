import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useInspection } from "@/store/useInspection";
import { TYPE_LABEL, SEVERITY_LABEL, RESPONSIBILITY_LABEL } from "@/lib/labels";
import { PersonIcon } from "@/components/icons";
import AnnotatedPhoto from "@/components/AnnotatedPhoto";

/**
 * Constrained hand-off (PRD §7.4). Shows ONLY the current issue and a comment
 * field. Rendered outside the app Layout — no navigation to other tasks,
 * residents, or RAs' data; the RA reclaims the device with the single action.
 */
export default function ResidentMode() {
  const { taskId = "", itemId = "" } = useParams();
  const navigate = useNavigate();
  const draft = useInspection((s) => s.draft);
  const ctx = useInspection((s) => s.context);
  const updateItem = useInspection((s) => s.updateItem);

  const item = draft?.items.find((i) => i.itemId === itemId);
  const templateItem = ctx?.template.sections.flatMap((s) => s.items).find((t) => t.id === itemId);
  const [comment, setComment] = useState(item?.residentComment ?? "");

  if (!draft || !ctx || !item || !templateItem || draft.taskId !== taskId) {
    navigate(`/task/${taskId}/inspect`, { replace: true });
    return null;
  }

  function handBack(save: boolean) {
    if (save) updateItem(itemId, { residentComment: comment.trim() });
    navigate(`/task/${taskId}/inspect`);
  }

  return (
    <div className="flex h-full justify-center bg-brand sm:py-6">
      <div className="flex h-full w-full max-w-md flex-col overflow-hidden bg-white sm:h-[860px] sm:rounded-3xl">
        <div className="flex items-center gap-2 bg-brand px-4 py-3 text-white">
          <PersonIcon className="h-5 w-5" />
          <h1 tabIndex={-1} className="text-lg font-bold outline-none">Resident comment</h1>
        </div>

        <main className="min-h-0 flex-1 overflow-y-auto p-4">
          <p className="text-sm text-slate-600">
            {ctx.resident ? `${ctx.resident.name}, ` : ""}your advisor recorded an issue.
            You can add a comment in your own words. Only this issue is shown.
          </p>

          <section className="mt-4 rounded-xl border border-slate-200 p-4">
            <h2 className="font-bold text-slate-900">{templateItem.label}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {TYPE_LABEL[item.issueType]} · {SEVERITY_LABEL[item.severity]} · {RESPONSIBILITY_LABEL[item.responsibility]}
              {item.chargeable ? " · marked chargeable" : ""}
            </p>
            {item.description && <p className="mt-2 text-sm text-slate-800">{item.description}</p>}
            {item.detail && <p className="mt-1 text-sm text-slate-600">{item.detail}</p>}
            {item.photos.length > 0 && (
              <ul className="mt-3 grid grid-cols-3 gap-2">
                {item.photos.map((p) => (
                  <li key={p.id}>
                    <AnnotatedPhoto src={p.imageDataUrl} alt={p.caption || "Inspection photo"} annotations={p.annotations} className="w-full" />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <label className="mt-4 block text-sm font-medium text-slate-700">
            Your comment
            <textarea
              autoFocus
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={5}
              placeholder="Add your comment here. You can also use your keyboard's dictation."
              className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-base"
            />
          </label>
        </main>

        <div className="space-y-2 border-t border-slate-200 p-4">
          <button type="button" onClick={() => handBack(true)} className="min-h-12 w-full rounded-xl bg-brand-gradient text-base font-semibold text-white hover:bg-brand-gradient-dark">
            Hand back to RA
          </button>
          <button type="button" onClick={() => handBack(false)} className="min-h-11 w-full rounded-xl border border-slate-300 font-semibold text-slate-600">
            Cancel without saving
          </button>
        </div>
      </div>
    </div>
  );
}
