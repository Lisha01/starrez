import { useEffect, useRef, useState } from "react";
import type { Annotation } from "@/types";
import {
  DEFAULT_ANNOTATION_COLOR,
  arrowHeadPoints,
  polylinePx,
  toPx,
} from "@/lib/annotations";

interface Props {
  src: string;
  alt: string;
  annotations: Annotation[];
  /** Sizing for the outer box (e.g. "w-16", "w-full"). The box is always 4:3. */
  className?: string;
}

/**
 * Read-only photo with its markup baked on top — the display counterpart to
 * PhotoMarkup. Uses the same 4:3 box + object-contain fit and the shared
 * geometry helpers, so arrows/draws/markers land exactly where they were drawn.
 */
export default function AnnotatedPhoto({ src, alt, annotations, className = "" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;

  return (
    <div
      ref={ref}
      className={`relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-black ${className}`}
    >
      <img src={src} alt={alt} className="h-full w-full object-contain" />
      <svg className="pointer-events-none absolute inset-0 h-full w-full">
        {annotations.map((a, i) => {
          const stroke = a.color ?? DEFAULT_ANNOTATION_COLOR;
          if (a.kind === "draw") {
            return (
              <polyline
                key={i}
                points={polylinePx(a.points, w, h)}
                fill="none"
                stroke={stroke}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          }
          if (a.kind === "arrow") {
            const t = toPx(a.points[0], w, h);
            const head = toPx(a.points[1], w, h);
            return (
              <g key={i} stroke={stroke} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none">
                <line x1={t.x} y1={t.y} x2={head.x} y2={head.y} />
                <polyline points={arrowHeadPoints(a.points[0], a.points[1], w, h)} />
              </g>
            );
          }
          return null;
        })}
      </svg>
      {annotations.map((a, i) =>
        a.kind === "marker" ? (
          <span
            key={i}
            className="pointer-events-none absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-white"
            style={{
              left: `${a.points[0].x * 100}%`,
              top: `${a.points[0].y * 100}%`,
              backgroundColor: a.color ?? DEFAULT_ANNOTATION_COLOR,
            }}
          >
            {a.label}
          </span>
        ) : null,
      )}
    </div>
  );
}
