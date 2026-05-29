import { useEffect, useRef, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "./icons";

interface Props {
  title: string;
  subtitle?: string;
  /** Route to navigate to for "back". Omit for a top-level screen. */
  back?: string;
  /** Optional trailing control (e.g. a skip button). */
  actions?: ReactNode;
}

/**
 * Sticky screen header. The <h1> is focused on mount so that on every route
 * change a screen-reader user lands on the new screen's title (PRD §7).
 */
export default function ScreenHeading({ title, subtitle, back, actions }: Props) {
  const navigate = useNavigate();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [title]);

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-3">
      <div className="flex items-center gap-2">
        {back && (
          <button
            type="button"
            onClick={() => navigate(back)}
            aria-label="Go back"
            className="-ml-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="truncate text-lg font-bold text-slate-900 outline-none"
          >
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-sm text-slate-500">{subtitle}</p>
          )}
        </div>
        {actions}
      </div>
    </header>
  );
}
