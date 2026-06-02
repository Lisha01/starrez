import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { useNavigate } from "react-router-dom";
import { useChrome } from "@/store/useChrome";
import { useSession } from "@/store/useSession";
import { ArrowLeft, ChevronDown } from "./icons";

function initials(name: string): string {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

/**
 * The working header: a contextual back control, the screen title + subtitle,
 * an optional inline action (e.g. search), and a single account control. Owns
 * the page <h1> and moves focus to it on each title change (PRD §10).
 */
export default function AppHeader({
  onAccount,
  action,
}: {
  onAccount: () => void;
  action?: ReactNode;
}) {
  const navigate = useNavigate();
  const { title, subtitle, back, onTitlePress } = useChrome();
  const currentUser = useSession((s) => s.currentUser);
  const headingRef = useRef<HTMLElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [title]);

  return (
    <header className="flex min-h-16 shrink-0 items-center gap-1 border-b border-slate-200 bg-white px-1.5 py-2">
      {back && (
        <button
          type="button"
          onClick={() => navigate(back)}
          aria-label="Go back"
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100"
        >
          <ArrowLeft />
        </button>
      )}
      <div className={`min-w-0 flex-1 ${back ? "px-1" : "px-2.5"}`}>
        {onTitlePress ? (
          <>
            <h1 className="sr-only">{title}</h1>
            <button
              ref={headingRef as RefObject<HTMLButtonElement>}
              type="button"
              tabIndex={-1}
              onClick={onTitlePress}
              aria-haspopup="menu"
              className="flex max-w-full items-center gap-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-good"
            >
              <span className="truncate text-xl font-semibold text-slate-900">{title}</span>
              <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
            </button>
          </>
        ) : (
          <h1 ref={headingRef as RefObject<HTMLHeadingElement>} tabIndex={-1} className="truncate text-xl font-semibold text-slate-900 outline-none">
            {title}
          </h1>
        )}
        {subtitle && <p className="text-xs leading-tight text-slate-500">{subtitle}</p>}
      </div>
      {action}
      {currentUser && (
        <button
          type="button"
          onClick={onAccount}
          aria-label={`${currentUser.name} — account and demo controls`}
          className="mr-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand hover:bg-brand-50/80"
        >
          {initials(currentUser.name)}
        </button>
      )}
    </header>
  );
}
