import { NavLink } from "react-router-dom";
import { HomeIcon, ClipboardIcon, PersonIcon } from "./icons";

const DESTINATIONS = [
  { to: "/", label: "Today", Icon: HomeIcon },
  { to: "/end-of-shift", label: "End of shift", Icon: ClipboardIcon },
  { to: "/profile", label: "Profile", Icon: PersonIcon },
];

/**
 * Material-style bottom navigation — settled at the foot of the app. Top-level
 * destinations with an active "pill" indicator behind the current icon.
 */
export default function BottomNav() {
  return (
    <nav
      aria-label="Primary"
      className="flex h-20 shrink-0 items-stretch justify-around border-t border-slate-200 bg-white"
    >
      {DESTINATIONS.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          end
          className="group flex flex-1 flex-col items-center justify-center gap-1 pt-2 text-slate-600 aria-[current=page]:text-brand"
        >
          {({ isActive }) => (
            <>
              <span
                className={`flex h-8 w-16 items-center justify-center rounded-full transition-colors ${
                  isActive ? "bg-brand-50" : "group-hover:bg-slate-100"
                }`}
              >
                <Icon className="h-6 w-6" />
              </span>
              <span
                className={`text-xs ${isActive ? "font-semibold" : "font-medium"}`}
              >
                {label}
              </span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
