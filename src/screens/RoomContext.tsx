import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { useInspection } from "@/store/useInspection";
import { useApi } from "@/hooks/useApi";
import * as api from "@/services/api";
import type { RoomDetail } from "@/services/api";
import ScreenHeading from "@/components/ScreenHeading";
import { Loading, ErrorState } from "@/components/States";
import { RecurringBadge } from "@/components/badges";
import Toggle from "@/components/Toggle";
import { ChevronDown, PersonIcon } from "@/components/icons";

export default function RoomContext() {
  const { roomId = "" } = useParams();
  const navigate = useNavigate();
  const currentUser = useSession((s) => s.currentUser);
  const start = useInspection((s) => s.start);
  const draft = useInspection((s) => s.draft);
  const setResidentPresent = useInspection((s) => s.setResidentPresent);

  const { data, loading, error, reload } = useApi<RoomDetail>(
    () =>
      currentUser
        ? api.getRoomDetail(currentUser, roomId)
        : Promise.reject(new Error("No user")),
    [currentUser?.id, roomId],
  );

  // Initialise the inspection draft once room detail loads.
  useEffect(() => {
    if (data && currentUser) start(data, currentUser.id);
  }, [data, currentUser, start]);

  if (loading) return <Loading />;
  if (error || !data)
    return <ErrorState message={error ?? "Not found"} onRetry={reload} />;

  const { room, resident, template, prior } = data;
  const buildingBack = `/building/${data.buildingId}`;
  const recurringLabels = (prior?.flaggedItemIds ?? []).map(
    (id) => template.items.find((t) => t.id === id)?.label ?? id,
  );
  const residentPresent = draft?.residentPresent ?? false;

  return (
    <div>
      <ScreenHeading
        title={`Room ${room.number}`}
        subtitle="Review context before inspecting"
        back={buildingBack}
      />

      <div className="space-y-4 p-4">
        {/* Resident */}
        <section className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand">
              <PersonIcon />
            </span>
            <div>
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Resident
              </p>
              <p className="font-semibold text-slate-900">
                {resident ? resident.name : "Vacant — no current resident"}
              </p>
            </div>
          </div>
        </section>

        {/* Recurring flags */}
        {recurringLabels.length > 0 && (
          <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-center gap-2">
              <RecurringBadge />
              <h2 className="font-semibold text-slate-900">Re-check these items</h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Flagged in the last inspection. Confirm whether they were fixed.
            </p>
            <ul className="mt-2 list-disc pl-5 text-sm text-slate-700">
              {recurringLabels.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Last inspection (collapsed) */}
        <LastInspection prior={prior} />

        {/* Resident present toggle */}
        <section className="rounded-xl border border-slate-200 p-4">
          <Toggle
            id="resident-present"
            checked={residentPresent}
            onChange={setResidentPresent}
            label="Resident present?"
            description="Enables resident comments and the acknowledgement step."
          />
        </section>

        <button
          type="button"
          onClick={() => navigate(`/room/${room.id}/inspect`)}
          className="min-h-12 w-full rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-600"
        >
          {room.status === "in_progress" ? "Continue inspection" : "Start inspection"}
        </button>
      </div>
    </div>
  );
}

function LastInspection({
  prior,
}: {
  prior: RoomDetail["prior"];
}) {
  const [open, setOpen] = useState(false);

  if (!prior) {
    return (
      <section className="rounded-xl border border-slate-200 p-4 text-sm text-slate-500">
        No previous inspection on record for this room.
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 p-4 text-left"
      >
        <span>
          <span className="block text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Last inspection · {prior.date}
          </span>
          <span className="font-semibold text-slate-900">{prior.outcome}</span>
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="border-t border-slate-100 p-4 text-sm text-slate-700">
          {prior.flaggedItemIds.length > 0 ? (
            <p>
              {prior.flaggedItemIds.length} item(s) were flagged. See the
              recurring list above.
            </p>
          ) : (
            <p>No items were flagged last time.</p>
          )}
        </div>
      )}
    </section>
  );
}
