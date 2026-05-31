import { useSession } from "@/store/useSession";
import type { Role } from "@/types";
import Modal from "./Modal";
import Toggle from "./Toggle";

const ROLES: { role: Role; label: string }[] = [
  { role: "ra", label: "RA" },
  { role: "supervisor", label: "Supervisor" },
  { role: "admin", label: "Admin" },
];

/**
 * Account + demo controls (the header's single account control). In production
 * this would be just the account/sign-out menu; the role switch and the
 * online/offline simulation are demo-only affordances.
 */
export default function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { currentUser, online, setRole, setOnline, resetDemo } = useSession();
  if (!currentUser) return null;

  return (
    <Modal open={open} title="Account & demo controls" onClose={onClose}>
      <div className="space-y-4">
        <div>
          <p className="font-semibold text-slate-900">{currentUser.name}</p>
          <p className="text-sm text-slate-500">Signed in</p>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-700">Role (demo)</p>
          <div role="group" aria-label="Switch role" className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
            {ROLES.map(({ role, label }) => {
              const active = role === currentUser.role;
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRole(role)}
                  className={`min-h-10 rounded-md px-2 text-sm font-semibold ${
                    active ? "bg-brand text-white" : "text-slate-700 hover:bg-white"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Changes what's visible — enforced in the data layer, not just the UI.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 p-3">
          <Toggle
            checked={online}
            onChange={(v) => void setOnline(v)}
            label="Connection (demo)"
            description="Offline keeps working; queued reports sync when back online."
            stateLabels={{ on: "Online", off: "Offline" }}
          />
        </div>

        <button
          type="button"
          onClick={() => void resetDemo()}
          className="min-h-11 w-full rounded-lg border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Reset demo data
        </button>
      </div>
    </Modal>
  );
}
