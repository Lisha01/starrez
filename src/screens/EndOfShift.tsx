import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { useInspection } from "@/store/useInspection";
import { useApi } from "@/hooks/useApi";
import * as api from "@/services/api";
import ScreenHeading from "@/components/ScreenHeading";
import { Loading, ErrorState } from "@/components/States";
import { CheckIcon, RepeatIcon, AlertIcon } from "@/components/icons";

export default function EndOfShift() {
  const currentUser = useSession((s) => s.currentUser);
  const online = useSession((s) => s.online);
  const navigate = useNavigate();
  const draft = useInspection((s) => s.draft);
  const room = useInspection((s) => s.room);
  const setSubmitStatus = useInspection((s) => s.setSubmitStatus);
  const clear = useInspection((s) => s.clear);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const { data, loading, error, reload } = useApi(
    () =>
      currentUser
        ? api.getShiftSummary(currentUser)
        : Promise.reject(new Error("No user")),
    [currentUser?.id],
  );

  const failedDraft = draft?.submitStatus === "failed" ? draft : null;

  async function retry() {
    if (!failedDraft) return;
    setRetrying(true);
    setRetryError(null);
    try {
      await api.submitInspection({ ...failedDraft, submitStatus: "pending" }, online);
      clear();
      reload();
    } catch {
      setSubmitStatus("failed");
      setRetryError("Still no connection. Your data is safe — try again.");
    } finally {
      setRetrying(false);
    }
  }

  if (loading) return <Loading />;
  if (error || !data)
    return <ErrorState message={error ?? "Not found"} onRetry={reload} />;

  return (
    <div>
      <ScreenHeading title="End of shift" subtitle="Cycle summary" back="/" />

      <div className="space-y-5 p-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat value={data.completed.length} label="Complete" tone="text-ok" />
          <Stat value={data.skipped.length} label="Skipped" tone="text-na" />
          <Stat value={data.remaining} label="Remaining" tone="text-warn" />
        </div>

        {/* failed submission to retry */}
        {failedDraft && room && (
          <section
            className="rounded-xl border border-issue bg-red-50 p-4"
            role="alert"
          >
            <div className="flex items-center gap-2">
              <AlertIcon className="h-5 w-5 text-issue" />
              <h2 className="font-bold text-issue">Report not submitted</h2>
            </div>
            <p className="mt-1 text-sm text-slate-700">
              Room {room.number}'s report failed to submit and is held safely.
            </p>
            {retryError && (
              <p className="mt-1 text-sm font-medium text-issue">{retryError}</p>
            )}
            <button
              type="button"
              onClick={retry}
              disabled={retrying}
              className="mt-3 min-h-11 w-full rounded-lg bg-issue font-semibold text-white disabled:opacity-50"
            >
              {retrying ? "Retrying…" : "Retry submission"}
            </button>
          </section>
        )}

        <Section title="Completed" icon={<CheckIcon className="h-4 w-4 text-ok" />}>
          {data.completed.length === 0 ? (
            <Empty text="No rooms completed yet." />
          ) : (
            <RoomList rooms={data.completed.map((r) => ({ id: r.id, primary: `Room ${r.number}` }))} />
          )}
        </Section>

        <Section
          title="Skipped / inaccessible"
          icon={<RepeatIcon className="h-4 w-4 text-na" />}
        >
          {data.skipped.length === 0 ? (
            <Empty text="No rooms skipped." />
          ) : (
            <RoomList
              rooms={data.skipped.map((r) => ({
                id: r.id,
                primary: `Room ${r.number}`,
                secondary: r.skipReason || "No reason given",
              }))}
            />
          )}
        </Section>

        <button
          type="button"
          onClick={() => navigate("/")}
          className="min-h-11 w-full rounded-xl border border-slate-300 font-semibold text-slate-700"
        >
          Back to Today
        </button>
      </div>
    </div>
  );
}

function Stat({ value, label, tone }: { value: number; label: string; tone: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className={`text-2xl font-bold ${tone}`}>{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wide text-slate-500 uppercase">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">{text}</p>;
}

function RoomList({
  rooms,
}: {
  rooms: { id: string; primary: string; secondary?: string }[];
}) {
  return (
    <ul className="space-y-2">
      {rooms.map((r) => (
        <li key={r.id} className="rounded-lg border border-slate-200 p-3">
          <p className="font-semibold text-slate-900">{r.primary}</p>
          {r.secondary && <p className="text-sm text-slate-500">{r.secondary}</p>}
        </li>
      ))}
    </ul>
  );
}
