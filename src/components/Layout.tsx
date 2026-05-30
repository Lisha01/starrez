import { Outlet, useLocation } from "react-router-dom";
import TopAppBar from "./TopAppBar";
import BottomNav from "./BottomNav";

/**
 * The "device" shell: a phone-width column centred on larger screens, with a
 * settled top app bar (header) and bottom navigation (footer). The bottom nav
 * is hidden during the focused inspection flow (room context → inspection →
 * outcome), where each screen provides its own primary action.
 */
export default function Layout() {
  const { pathname } = useLocation();
  const inInspectionFlow = pathname.startsWith("/room/");

  return (
    <div className="flex min-h-full justify-center sm:py-6">
      <div className="flex min-h-full w-full max-w-md flex-col bg-white shadow-sm sm:min-h-0 sm:h-[860px] sm:rounded-3xl sm:overflow-hidden">
        <TopAppBar />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
        {!inInspectionFlow && <BottomNav />}
      </div>
    </div>
  );
}
