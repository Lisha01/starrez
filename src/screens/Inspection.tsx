import { useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useInspection } from "@/store/useInspection";
import { recurringItemIds } from "@/lib/recurring";
import * as api from "@/services/api";
import type { InspectionItem } from "@/types";
import ScreenHeading from "@/components/ScreenHeading";
import StatusControl from "@/components/StatusControl";
import ItemEditor from "@/components/ItemEditor";
import { RecurringBadge } from "@/components/badges";

export default function Inspection() {
  const { roomId = "" } = useParams();
  const navigate = useNavigate();
  const draft = useInspection((s) => s.draft);
  const template = useInspection((s) => s.template);
  const room = useInspection((s) => s.room);
  const prior = useInspection((s) => s.prior);
  const updateItem = useInspection((s) => s.updateItem);
  const resetItem = useInspection((s) => s.resetItem);

  const itemRefs = useRef<Map<string, HTMLLIElement>>(new Map());

  // Mark the room in-progress once, so a held/failed room is visible in the
  // building list and end-of-shift summary while it's being inspected.
  useEffect(() => {
    if (room && room.status === "not_started") {
      void api.setRoomStatus(room.id, "in_progress");
    }
  }, [room]);

  // Guard: draft must exist for this room (re-initialised from Room context).
  if (!draft || !template || !room || draft.roomId !== roomId) {
    navigate(`/room/${roomId}`, { replace: true });
    return null;
  }

  const recurring = recurringItemIds(prior);
  const itemsById = new Map(draft.items.map((i) => [i.itemId, i]));
  const issues = draft.items.filter((i) => i.status === "issue");
  const firstInvalid = issues.find((i) => i.chargeable && i.photos.length === 0);

  function handleReview() {
    if (firstInvalid) {
      const el = itemRefs.current.get(firstInvalid.itemId);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.querySelector<HTMLElement>("[role=alert]")?.focus();
      return;
    }
    navigate(`/room/${roomId}/outcome`);
  }

  return (
    <div>
      <ScreenHeading
        title={`Inspect Room ${room.number}`}
        subtitle="Every item starts OK — open an item only if there's a problem"
        back={`/room/${roomId}`}
      />

      <ul className="divide-y divide-slate-200">
        {template.items.map((t) => {
          const item = itemsById.get(t.id) as InspectionItem;
          const isRecurring = recurring.has(t.id);
          return (
            <li
              key={t.id}
              ref={(el) => {
                if (el) itemRefs.current.set(t.id, el);
              }}
            >
              <div className="p-4">
                <div className="mb-2 flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{t.label}</span>
                  {isRecurring && <RecurringBadge />}
                  {item.status === "issue" && (
                    <button
                      type="button"
                      onClick={() => resetItem(t.id)}
                      className="ml-auto min-h-9 text-xs font-semibold text-slate-500 hover:underline"
                    >
                      Clear / set OK
                    </button>
                  )}
                </div>
                <StatusControl
                  itemLabel={t.label}
                  value={item.status}
                  onChange={(status) => updateItem(t.id, { status })}
                />
              </div>

              {item.status === "issue" && (
                <ItemEditor
                  item={item}
                  template={t}
                  residentPresent={draft.residentPresent}
                  onPatch={(patch) => updateItem(t.id, patch)}
                  onOpenResidentMode={() =>
                    navigate(`/room/${roomId}/resident/${t.id}`)
                  }
                />
              )}
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-0 border-t border-slate-200 bg-white p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="text-slate-600">
            {issues.length === 0
              ? "No issues — clean room"
              : `${issues.length} issue${issues.length === 1 ? "" : "s"} recorded`}
          </span>
          {firstInvalid && (
            <span className="font-medium text-issue">Photo required</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleReview}
          className="min-h-12 w-full rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-600"
        >
          Review outcome
        </button>
      </div>
    </div>
  );
}
