import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { useApi } from "@/hooks/useApi";
import * as api from "@/services/api";
import type { Room } from "@/types";
import ScreenHeading from "@/components/ScreenHeading";
import { Loading, ErrorState, ProgressBar } from "@/components/States";
import { RoomStatusBadge, RecurringBadge } from "@/components/badges";
import { ChevronRight } from "@/components/icons";
import Modal from "@/components/Modal";

const SKIP_REASONS = [
  "No answer",
  "Resident asked to return later",
  "Locked / no access",
  "Maintenance in progress",
];

export default function Building() {
  const { buildingId = "" } = useParams();
  const currentUser = useSession((s) => s.currentUser);
  const navigate = useNavigate();
  const [skipRoom, setSkipRoom] = useState<Room | null>(null);

  const { data, loading, error, reload } = useApi(
    () =>
      currentUser
        ? api.getBuildingDetail(currentUser, buildingId)
        : Promise.reject(new Error("No user")),
    [currentUser?.id, buildingId],
  );

  async function undoSkip(roomId: string) {
    await api.setRoomStatus(roomId, "not_started");
    reload();
  }

  if (loading) return <Loading />;
  if (error || !data)
    return <ErrorState message={error ?? "Not found"} onRetry={reload} />;

  const allRooms = data.floors.flatMap((f) => f.rooms);
  const skipped = allRooms.filter((r) => r.status === "skipped").length;
  const complete = allRooms.filter((r) => r.status === "complete").length;
  const total = allRooms.length - skipped;

  return (
    <div>
      <ScreenHeading title={data.building.name} subtitle="Rooms in walking order" back="/" />

      <div className="p-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-700">
              {complete} of {total} complete
            </span>
            {skipped > 0 && <span className="text-slate-500">{skipped} skipped</span>}
          </div>
          <ProgressBar complete={complete} total={total} />
        </div>

        {data.floors.map(({ floor, rooms }) => (
          <section key={floor.id} className="mt-5">
            <h2 className="mb-2 text-sm font-bold tracking-wide text-slate-500 uppercase">
              {floor.label}
            </h2>
            <ul className="space-y-2">
              {rooms.map((room) => {
                const recurring = data.recurringRoomIds.has(room.id);
                return (
                  <li
                    key={room.id}
                    className="overflow-hidden rounded-xl border border-slate-200"
                  >
                    <button
                      type="button"
                      onClick={() => navigate(`/room/${room.id}`)}
                      className="flex w-full items-center gap-3 p-3 text-left hover:bg-brand-50"
                    >
                      {/* route-order step — deliberately differs from room number */}
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white"
                        aria-label={`Stop ${room.routeOrder} on the route`}
                      >
                        {room.routeOrder}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            Room {room.number}
                          </span>
                          {recurring && <RecurringBadge />}
                        </div>
                        <div className="mt-1">
                          <RoomStatusBadge status={room.status} />
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                    </button>

                    <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-3 py-1.5">
                      {room.status === "skipped" ? (
                        <>
                          <span className="truncate text-xs text-slate-500">
                            Reason: {room.skipReason || "—"}
                          </span>
                          <button
                            type="button"
                            onClick={() => undoSkip(room.id)}
                            className="min-h-9 px-2 text-xs font-semibold text-brand hover:underline"
                          >
                            Undo skip
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="text-xs text-slate-400">
                            {room.status === "complete"
                              ? "Inspection submitted"
                              : "Tap to inspect"}
                          </span>
                          {room.status !== "complete" && (
                            <button
                              type="button"
                              onClick={() => setSkipRoom(room)}
                              className="min-h-9 px-2 text-xs font-semibold text-slate-600 hover:underline"
                            >
                              Skip / come back
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <button
          type="button"
          onClick={() => navigate("/end-of-shift")}
          className="mt-6 min-h-11 w-full rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
        >
          End of shift summary
        </button>
      </div>

      <SkipDialog
        room={skipRoom}
        onClose={() => setSkipRoom(null)}
        onConfirm={async (reason) => {
          if (skipRoom) await api.setRoomStatus(skipRoom.id, "skipped", reason);
          setSkipRoom(null);
          reload();
        }}
      />
    </div>
  );
}

function SkipDialog({
  room,
  onClose,
  onConfirm,
}: {
  room: Room | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");

  return (
    <Modal
      open={room !== null}
      title={room ? `Skip Room ${room.number}?` : ""}
      onClose={onClose}
    >
      <p className="text-sm text-slate-600">
        Give a reason. Skipped rooms are excluded from the completion count and
        listed at end of shift.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {SKIP_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setReason(r)}
            aria-pressed={reason === r}
            className={`min-h-9 rounded-full border px-3 text-xs font-semibold ${
              reason === r
                ? "border-brand bg-brand text-white"
                : "border-slate-300 text-slate-700"
            }`}
          >
            {r}
          </button>
        ))}
      </div>
      <label className="mt-3 block text-sm font-medium text-slate-700">
        Reason
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm"
          placeholder="e.g. No answer at the door"
        />
      </label>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 flex-1 rounded-lg border border-slate-300 font-semibold text-slate-700"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={reason.trim() === ""}
          onClick={() => onConfirm(reason.trim())}
          className="min-h-11 flex-1 rounded-lg bg-brand font-semibold text-white disabled:opacity-40"
        >
          Skip room
        </button>
      </div>
    </Modal>
  );
}
