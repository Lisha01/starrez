import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { useInspection } from "@/store/useInspection";
import { useApi } from "@/hooks/useApi";
import { usePageChrome } from "@/hooks/usePageChrome";
import { formatDateLong } from "@/lib/dates";
import * as api from "@/services/api";
import type { RoomDetail } from "@/services/api";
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

  useEffect(() => {
    if (data && currentUser) start(data, currentUser.id);
  }, [data, currentUser, start]);

  usePageChrome(data ? `Room ${data.room.number}` : "Room", {
    subtitle: data ? `${data.room.type} · ${data.cycle.type} cycle` : undefined,
    back: data ? `/building/${data.buildingId}` : null,
  });

  if (loading) return <Loading />;
  if (error || !data)
    return <ErrorState message={error ?? "Not found"} onRetry={reload} />;

  const { room, cycle, resident, template, prior } = data;
  const residentPresent = draft?.residentPresent ?? false;

  return (
    <div>
      <div className="space-y-4 p-4">
        {/* room type + cycle context */}
        <p className="text-sm text-slate-600">
          {room.type} · {cycle.name}
        </p>

        {/* 1. Last inspection (recurring issues expandable inline) */}
        <LastInspection prior={prior} template={template} />

        {/* 2. Resident */}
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

        {/* 3. Resident present toggle (visible Yes/No state) */}
        <section className="rounded-xl border border-slate-200 p-4">
          <Toggle
            id="resident-present"
            checked={residentPresent}
            onChange={setResidentPresent}
            label="Resident present?"
            description="Enables resident comments and the acknowledgement step."
            stateLabels={{ on: "Yes", off: "No" }}
          />
        </section>

        {/* 4. Start */}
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
  template,
}: {
  prior: RoomDetail["prior"];
  template: RoomDetail["template"];
}) {
  const [open, setOpen] = useState(false);

  if (!prior) {
    return (
      <section className="rounded-xl border border-slate-200 p-4">
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          Last inspection
        </p>
        <p className="mt-1 text-sm text-slate-600">
          No previous inspection on record for this room.
        </p>
      </section>
    );
  }

  const flaggedLabels = prior.flaggedItemIds.map(
    (id) => template.items.find((t) => t.id === id)?.label ?? id,
  );
  const hasFlags = flaggedLabels.length > 0;

  return (
    <section
      className={`rounded-xl border ${hasFlags ? "border-amber-300 bg-amber-50" : "border-slate-200"}`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 p-4 text-left"
      >
        <span className="min-w-0">
          <span className="block text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Last inspection · {formatDateLong(prior.date)}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">{prior.outcome}</span>
            {hasFlags && <RecurringBadge />}
          </span>
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="border-t border-amber-200/60 p-4 text-sm">
          {hasFlags ? (
            <>
              <p className="font-medium text-slate-700">
                Re-check these items — flagged last time:
              </p>
              <ul className="mt-2 list-disc pl-5 text-slate-700">
                {flaggedLabels.map((label) => (
                  <li key={label}>{label}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-slate-700">No items were flagged last time.</p>
          )}
        </div>
      )}
    </section>
  );
}
