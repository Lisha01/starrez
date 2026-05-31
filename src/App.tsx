import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useSession } from "@/store/useSession";
import { useLiveQuery } from "dexie-react-hooks";
import Layout from "@/components/Layout";
import { Loading } from "@/components/States";
import Queue from "@/screens/Queue";
import BuildingPicker from "@/screens/BuildingPicker";
import TaskContext from "@/screens/TaskContext";
import Inspection from "@/screens/Inspection";
import ResidentMode from "@/screens/ResidentMode";
import Review from "@/screens/Review";
import Comparison from "@/screens/Comparison";
import EndOfShift from "@/screens/EndOfShift";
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
        <Route path="/task/:taskId/review" element={<Review />} />
        <Route path="/task/:taskId/comparison" element={<Comparison />} />
        <Route path="/end-of-shift" element={<EndOfShift />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      {/* Resident mode is intentionally outside the Layout (constrained hand-off). */}
      <Route path="/task/:taskId/resident/:itemId" element={<ResidentMode />} />
    </Routes>
  );
}
