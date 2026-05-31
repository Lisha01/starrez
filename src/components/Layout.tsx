import { useState } from "react";
import { Outlet } from "react-router-dom";
import { useSession } from "@/store/useSession";
import AppHeader from "./AppHeader";
import AccountSheet from "./AccountSheet";
import { WifiOffIcon } from "./icons";

/**
 * The "device" shell: a phone-width column centred on larger screens. A
 * fixed-height column at every width so `main` is a real scroll container
 * (keeps sticky bars pinned). Holds the working header, an offline banner,
 * the routed screen, and the account sheet.
 */
export default function Layout() {
  const [accountOpen, setAccountOpen] = useState(false);
  const online = useSession((s) => s.online);

  return (
    <div className="flex h-full justify-center sm:py-6">
      <div className="relative flex h-full w-full max-w-md flex-col overflow-hidden bg-white shadow-sm sm:h-[860px] sm:rounded-3xl">
        <AppHeader onAccount={() => setAccountOpen(true)} />

        {!online && (
          <div role="status" className="flex items-center gap-2 bg-brand px-4 py-1.5 text-sm font-medium text-white">
            <WifiOffIcon className="h-4 w-4" />
            Offline — inspections are saved on device and will sync later.
          </div>
        )}

        <main className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>

        <AccountSheet open={accountOpen} onClose={() => setAccountOpen(false)} />
      </div>
    </div>
  );
}
