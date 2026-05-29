import { useSession } from "@/store/useSession";
import type { Role } from "@/types";
import { WifiOffIcon } from "./icons";

const ROLES: { role: Role; label: string }[] = [
  { role: "ra", label: "RA" },
  { role: "supervisor", label: "Supervisor" },
  { role: "admin", label: "Admin" },
];

/**
 * Demo-only control strip (not part of the shipped product). Lets a reviewer
 * switch role, simulate a dropped connection, and reset the seeded data.
 */
export default function DemoBar() {
  const { currentUser, online, setRole, toggleOnline, resetDemo } = useSession();
  const activeRole = currentUser?.role;

  return (
    <div className="border-t border-slate-200 bg-slate-50 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Demo: switch role"
          className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5"
        >
          {ROLES.map(({ role, label }) => {
            const active = role === activeRole;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setRole(role)}
                aria-pressed={active}
                className={`min-h-9 rounded-md px-2.5 text-xs font-semibold ${
                  active
                    ? "bg-brand text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleOnline}
            aria-pressed={!online}
            className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-2.5 text-xs font-semibold ${
              online
                ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                : "border-issue bg-issue text-white"
            }`}
          >
            <WifiOffIcon className="h-4 w-4" />
            {online ? "Online" : "Offline"}
          </button>
          <button
            type="button"
            onClick={resetDemo}
            className="min-h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Reset
          </button>
        </div>
      </div>
      <p className="mt-1 text-center text-[10px] text-slate-500">
        Demo controls — role switch, simulated connection, reset seed data
      </p>
    </div>
  );
}
