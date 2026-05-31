import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import Layout from "@/components/Layout";
import { Loading } from "@/components/States";
import Queue from "@/screens/Queue";

// Placeholder for screens built in later milestones.
function Stub({ name, back }: { name: string; back?: string }) {
  usePageChrome(name, { back: back ?? "/" });
  return <p className="p-6 text-sm text-slate-500">Built in a later milestone.</p>;
}

export default function App() {
  const ready = useSession((s) => s.ready);
  const initSession = useSession((s) => s.initSession);

  useEffect(() => {
    void initSession();
  }, [initSession]);

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loading label="Starting StarRez Inspections…" />
      </div>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Queue />} />
        <Route path="/task/:taskId" element={<Stub name="Task context" />} />
        <Route path="/task/:taskId/inspect" element={<Stub name="Inspection" back="/" />} />
        <Route path="/task/:taskId/review" element={<Stub name="Review & sign" back="/" />} />
        <Route path="/task/:taskId/comparison" element={<Stub name="Comparison report" back="/" />} />
        <Route path="/end-of-shift" element={<Stub name="End of shift" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      {/* Resident mode is intentionally outside the Layout (constrained hand-off). */}
    </Routes>
  );
}
