import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { useApi } from "@/hooks/useApi";
import { usePageChrome } from "@/hooks/usePageChrome";
import * as api from "@/services/api";
import type { Room, RoomStatus } from "@/types";
import { Loading, ErrorState, ProgressBar } from "@/components/States";
import { RoomStatusBadge, RecurringBadge } from "@/components/badges";
import { ChevronRight, SkipIcon, PlayIcon, ClipboardIcon } from "@/components/icons";
import Modal from "@/components/Modal";

const SKIP_REASONS = [
  "No answer",
  "Resident asked to return later",
  "Locked / no access",
  "Maintenance in progress",
];

const STATUS_TEXT: Record<RoomStatus, string> = {
  not_started: "not started",
  in_progress: "in progress",
  complete: "complete",
  skipped: "skipped",
};

/** Short chip label for the floor jump (e.g. "Ground floor" -> "Ground"). */
function shortFloor(label: string): string {
  if (/ground/i.test(label)) return "Ground";
  const m = label.match(/first|second|third|fourth|fifth/i);
  if (m) {
    const order = ["first", "second", "third", "fourth", "fifth"];
    return String(order.indexOf(m[0].toLowerCase()) + 1);
  }
  return label;
}

export default function Building() {
  const { buildingId = "" } = useParams();
  const currentUser = useSession((s) => s.currentUser);
  const navigate = useNavigate();
  const [skipRoom, setSkipRoom] = useState<Room | null>(null);
  const floorRefs = useRef<Map<string, HTMLElement>>(new Map());

  const { data, loading, error, reload } = useApi(
    () =>
      currentUser
        ? api.getBuildingDetail(currentUser, buildingId)
        : Promise.reject(new Error("No user")),
    [currentUser?.id, buildingId],
  );

  usePageChrome(data?.building.name ?? "Building", {
    subtitle: "Rooms in walking order",
    back: "/",
  });

  async function setStatus(roomId: string, status: RoomStatus) {
    await api.setRoomStatus(roomId, status);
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
      {/* floor jump */}
      <div className="sticky top-0 z-20 flex h-12 items-center gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4">
        <span className="text-xs font-semibold text-slate-500">Jump to</span>
        {data.floors.map(({ floor }) => (
          <button
            key={floor.id}
            type="button"
            onClick={() =>
              floorRefs.current
                .get(floor.id)
                ?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
            className="shrink-0 rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {shortFloor(floor.label)}
          </button>
        ))}
      </div>

      <div className="p-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-700">
              {complete} of {total} complete
            </span>
            {skipped > 0 && <span className="text-slate-600">{skipped} skipped</span>}
          </div>
          <ProgressBar complete={complete} total={total} />
        </div>
      </div>

      {data.floors.map(({ floor, rooms }) => {
        const floorSkipped = rooms.filter((r) => r.status === "skipped").length;
        const floorComplete = rooms.filter((r) => r.status === "complete").length;
        const floorTotal = rooms.length - floorSkipped;
        return (
          <section
            key={floor.id}
            ref={(el) => {
              if (el) floorRefs.current.set(floor.id, el);
            }}
            className="scroll-mt-12"
          >
            <h2 className="sticky top-12 z-10 flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2">
              <span className="text-sm font-bold text-slate-700">{floor.label}</span>
              <span className="text-xs font-medium text-slate-600">
                {floorComplete} of {floorTotal}
              </span>
            </h2>

            <ul className="divide-y divide-slate-100">
              {rooms.map((room) => {
                const recurring = data.recurringRoomIds.has(room.id);
                const ariaLabel = `Room ${room.number}, stop ${room.routeOrder}, ${STATUS_TEXT[room.status]}, open`;

                if (room.status === "complete") {
                  // Compact single row — status already conveys "submitted".
                  return (
                    <li key={room.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/room/${room.id}`)}
                        aria-label={ariaLabel}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50"
                      >
                        <span className="font-semibold text-slate-900">
                          Room {room.number}
                        </span>
                        <span className="text-xs text-slate-500">
                          Stop {room.routeOrder}
                        </span>
                        {recurring && <RecurringBadge />}
                        <span className="ml-auto" />
                        <RoomStatusBadge status="complete" />
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </button>
                    </li>
                  );
                }

                return (
                  <li key={room.id} className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/room/${room.id}`)}
                      aria-label={ariaLabel}
                      className="flex w-full items-center gap-3 rounded-lg text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-bold text-slate-900">
                            Room {room.number}
                          </span>
                          {recurring && <RecurringBadge />}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-xs font-medium text-slate-500">
                            Stop {room.routeOrder}
                          </span>
                          <RoomStatusBadge status={room.status} />
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                    </button>

                    {/* skip / resume — a distinct target, separated from the card body */}
                    {room.status === "skipped" ? (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-50 p-2">
                        <span className="min-w-0 truncate text-xs text-slate-600">
                          Reason: {room.skipReason || "—"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setStatus(room.id, "not_started")}
                          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-brand px-3 text-sm font-semibold text-brand hover:bg-brand-50"
                        >
                          <PlayIcon className="h-4 w-4" />
                          Resume
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setSkipRoom(room)}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          <SkipIcon className="h-4 w-4" />
                          Skip / come back
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <div className="p-4">
        <button
          type="button"
          onClick={() => navigate("/end-of-shift")}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ClipboardIcon className="h-5 w-5" />
          Finish shift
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
