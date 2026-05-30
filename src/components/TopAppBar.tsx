import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useChrome } from "@/store/useChrome";
import { useSession } from "@/store/useSession";
import { ArrowLeft } from "./icons";

/** Initials for the RA avatar. */
function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/**
 * Material-style top app bar — settled at the top of the app. Shows a
 * contextual back arrow, the screen title, and the RA avatar (→ Profile).
 * Owns the page <h1> and moves focus to it on each title change (PRD §7).
 */
export default function TopAppBar() {
  const navigate = useNavigate();
  const { title, subtitle, back } = useChrome();
  const currentUser = useSession((s) => s.currentUser);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [title]);

  return (
    <header className="flex min-h-16 shrink-0 items-center gap-1 border-b border-slate-200 bg-white px-1.5 py-2">
      {back ? (
        <button
          type="button"
          onClick={() => navigate(back)}
          aria-label="Go back"
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100"
        >
          <ArrowLeft />
        </button>
      ) : (
        <span
          aria-hidden="true"
          className="ml-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white"
        >
          SR
        </span>
      )}

      <div className="min-w-0 flex-1 px-1">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="truncate text-xl font-semibold text-slate-900 outline-none"
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs leading-tight text-slate-500">{subtitle}</p>
        )}
      </div>

      {currentUser && (
        <button
          type="button"
          onClick={() => navigate("/profile")}
          aria-label={`${currentUser.name} — open profile`}
          className="mr-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand hover:bg-brand-50/80"
        >
          {initials(currentUser.name)}
        </button>
      )}
    </header>
  );
}
