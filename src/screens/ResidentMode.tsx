import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useInspection } from "@/store/useInspection";
import { PersonIcon } from "@/components/icons";

const TYPE_LABEL: Record<string, string> = {
  damage: "Damage",
  maintenance: "Maintenance",
  cleanliness: "Cleanliness",
};
const SEVERITY_LABEL: Record<string, string> = {
  minor: "Minor",
  moderate: "Moderate",
  severe: "Severe",
};

/**
 * Constrained hand-off screen (PRD §5.5). Shows ONLY the current issue and a
 * comment field. Rendered outside the app Layout, so there is no navigation to
 * other rooms, residents, or RAs' data — the RA takes the device back with the
 * single "Hand back to RA" action.
 */
export default function ResidentMode() {
  const { roomId = "", itemId = "" } = useParams();
  const navigate = useNavigate();
  const draft = useInspection((s) => s.draft);
  const template = useInspection((s) => s.template);
  const resident = useInspection((s) => s.resident);
  const updateItem = useInspection((s) => s.updateItem);

  const item = draft?.items.find((i) => i.itemId === itemId);
  const templateItem = template?.items.find((t) => t.id === itemId);
  const [comment, setComment] = useState(item?.residentComment ?? "");

  if (!draft || !item || !templateItem || draft.roomId !== roomId) {
    navigate(`/room/${roomId}/inspect`, { replace: true });
    return null;
  }

  function handBack(save: boolean) {
    if (save) updateItem(itemId, { residentComment: comment.trim() });
    navigate(`/room/${roomId}/inspect`);
  }

  return (
    <div className="flex min-h-full justify-center bg-brand sm:py-6">
      <div className="flex min-h-full w-full max-w-md flex-col bg-white sm:min-h-0 sm:h-[860px] sm:rounded-3xl sm:overflow-hidden">
        <div className="flex items-center gap-2 bg-brand px-4 py-3 text-white">
          <PersonIcon className="h-5 w-5" />
          <h1
            tabIndex={-1}
            className="text-lg font-bold outline-none"
          >
            Resident comment
          </h1>
        </div>

        <main className="flex-1 overflow-y-auto p-4">
          <p className="text-sm text-slate-600">
            {resident ? `${resident.name}, ` : ""}your advisor has recorded an
            issue. You can add a comment in your own words. Only this issue is
            shown.
          </p>

          <section className="mt-4 rounded-xl border border-slate-200 p-4">
            <h2 className="font-bold text-slate-900">{templateItem.label}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {TYPE_LABEL[item.type]} · {SEVERITY_LABEL[item.severity]}
              {item.chargeable ? " · marked chargeable" : ""}
            </p>
            {item.description && (
              <p className="mt-2 text-sm text-slate-800">{item.description}</p>
            )}
            {item.detail && (
              <p className="mt-1 text-sm text-slate-600">{item.detail}</p>
            )}
            {item.photos.length > 0 && (
              <ul className="mt-3 grid grid-cols-3 gap-2">
                {item.photos.map((p) => (
                  <li key={p.id}>
                    <img
                      src={p.imageDataUrl}
                      alt={p.caption || "Inspection photo"}
                      className="aspect-square w-full rounded-lg border border-slate-200 object-cover"
                    />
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
          <button
            type="button"
            onClick={() => handBack(true)}
            className="min-h-12 w-full rounded-xl bg-brand text-base font-semibold text-white"
          >
            Hand back to RA
          </button>
          <button
            type="button"
            onClick={() => handBack(false)}
            className="min-h-11 w-full rounded-xl border border-slate-300 font-semibold text-slate-600"
          >
            Cancel without saving
          </button>
        </div>
      </div>
    </div>
  );
}
