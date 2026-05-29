import { Outlet } from "react-router-dom";
import { useSession } from "@/store/useSession";
import DemoBar from "./DemoBar";
import { WifiOffIcon } from "./icons";

/**
 * The "device" shell: a phone-width column centred on larger screens. Holds a
 * slim brand bar, the offline banner, the routed screen, and the demo bar.
 */
export default function Layout() {
  const online = useSession((s) => s.online);
  const currentUser = useSession((s) => s.currentUser);

  return (
    <div className="flex min-h-full justify-center sm:py-6">
      <div className="flex min-h-full w-full max-w-md flex-col bg-white shadow-sm sm:min-h-0 sm:h-[860px] sm:rounded-3xl sm:overflow-hidden">
        {/* Brand bar */}
        <div className="flex items-center justify-between bg-brand px-4 py-2.5 text-white">
          <span className="text-sm font-semibold tracking-tight">
            StarRez Inspections
          </span>
          {currentUser && (
            <span className="text-xs text-white/80">
              {currentUser.name} · {currentUser.role.toUpperCase()}
            </span>
          )}
        </div>

        {/* Offline banner (PRD §5.8) */}
        {!online && (
          <div
            role="status"
            className="flex items-center gap-2 bg-issue px-4 py-2 text-sm font-medium text-white"
          >
            <WifiOffIcon className="h-4 w-4" />
            No connection — your in-progress room is safe. Submissions will retry.
          </div>
        )}

        {/* Routed screen */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>

        <DemoBar />
      </div>
    </div>
  );
}
