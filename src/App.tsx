import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { usePageChrome } from "@/hooks/usePageChrome";
import { useLiveQuery } from "dexie-react-hooks";
import Layout from "@/components/Layout";
import { Loading } from "@/components/States";
import Queue from "@/screens/Queue";
import BuildingPicker from "@/screens/BuildingPicker";
import TaskContext from "@/screens/TaskContext";
import Inspection from "@/screens/Inspection";
import ResidentMode from "@/screens/ResidentMode";
import * as api from "@/services/api";

/** Landing: building picker when >1 building is assigned, else the queue. */
function Home() {
  const currentUser = useSession((s) => s.currentUser);
  const buildings = useLiveQuery(
    () => (currentUser ? api.getAssignedBuildings(currentUser) : Promise.resolve([])),
    [currentUser?.id],
  );
  if (buildings === undefined) return <Loading />;
  return buildings.length > 1 ? <BuildingPicker /> : <Queue />;
}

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
        <Route path="/" element={<Home />} />
        <Route path="/b/:buildingId" element={<Queue />} />
        <Route path="/task/:taskId" element={<TaskContext />} />
        <Route path="/task/:taskId/inspect" element={<Inspection />} />
        <Route path="/task/:taskId/review" element={<Stub name="Review & sign" back="/" />} />
        <Route path="/task/:taskId/comparison" element={<Stub name="Comparison report" back="/" />} />
        <Route path="/end-of-shift" element={<Stub name="End of shift" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      {/* Resident mode is intentionally outside the Layout (constrained hand-off). */}
      <Route path="/task/:taskId/resident/:itemId" element={<ResidentMode />} />
    </Routes>
  );
}
