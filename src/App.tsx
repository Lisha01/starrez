import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useSession } from "@/store/useSession";
import Layout from "@/components/Layout";
import { Loading } from "@/components/States";
import Today from "@/screens/Today";
import Building from "@/screens/Building";
import RoomContext from "@/screens/RoomContext";
import Inspection from "@/screens/Inspection";
import ResidentMode from "@/screens/ResidentMode";

// Screens built in later milestones.
function Stub({ name }: { name: string }) {
  return (
    <div className="p-6 text-slate-500">
      <h1 tabIndex={-1} className="text-lg font-bold text-slate-900 outline-none">
        {name}
      </h1>
      <p className="mt-2 text-sm">Built in a later milestone.</p>
    </div>
  );
}

export default function App() {
  const ready = useSession((s) => s.ready);
  const initSession = useSession((s) => s.initSession);

  useEffect(() => {
    void initSession();
  }, [initSession]);

  if (!ready) {
    return (
      <div className="flex min-h-full items-center justify-center">
        <Loading label="Starting StarRez Inspections…" />
      </div>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Today />} />
        <Route path="/building/:buildingId" element={<Building />} />
        <Route path="/room/:roomId" element={<RoomContext />} />
        <Route path="/room/:roomId/inspect" element={<Inspection />} />
        <Route path="/room/:roomId/outcome" element={<Stub name="Outcome" />} />
        <Route path="/end-of-shift" element={<Stub name="End of shift" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      {/* Resident mode is intentionally outside the Layout: no demo bar, no
          role chrome, and no navigation to other rooms/residents (PRD §5.5). */}
      <Route
        path="/room/:roomId/resident/:itemId"
        element={<ResidentMode />}
      />
    </Routes>
  );
}
