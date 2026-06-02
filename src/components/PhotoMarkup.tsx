import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Annotation } from "@/types";
import { CloseIcon } from "./icons";
import {
  DEFAULT_ANNOTATION_COLOR,
  arrowHeadPoints,
  polylinePx,
  toPx,
  type Pt,
} from "@/lib/annotations";

interface Props {
  open: boolean;
  imageDataUrl: string;
  initialCaption?: string;
  initialAnnotations?: Annotation[];
  onSave: (caption: string, annotations: Annotation[]) => void;
  onClose: () => void;
}

type Mode = "draw" | "marker" | "arrow";

/** Palette kept small and high-contrast (Spectora-style). First entry is the
 *  default and matches the issue red used elsewhere in the app. */
const COLORS: { value: string; name: string }[] = [
  { value: DEFAULT_ANNOTATION_COLOR, name: "Red" },
  { value: "#f97316", name: "Orange" },
  { value: "#eab308", name: "Yellow" },
  { value: "#22c55e", name: "Green" },
  { value: "#2563eb", name: "Blue" },
  { value: "#ffffff", name: "White" },
];

/** Smallest drag (normalised) that counts as an arrow rather than a stray tap. */
const MIN_ARROW = 0.03;

/**
 * Photo annotation: freehand draw, tap-to-place markers, or drag an arrow at the
 * defect (PRD §5.4 / §7). Coordinates are normalised 0..1 so annotations scale
 * with the image; arrows render in pixel space so the head isn't distorted by
 * the image's aspect ratio. Markup and caption are optional — the RA can save a
 * photo straight away; a caption, when added, is the photo's text description.
 */
export default function PhotoMarkup({
  open,
  imageDataUrl,
  initialCaption = "",
  initialAnnotations = [],
  onSave,
  onClose,
}: Props) {
  const [mode, setMode] = useState<Mode>("marker");
  const [color, setColor] = useState(DEFAULT_ANNOTATION_COLOR);
  const [annotations, setAnnotations] = useState<Annotation[]>(initialAnnotations);
  const [caption, setCaption] = useState(initialCaption);
  const [drawing, setDrawing] = useState<Pt[] | null>(null);
  const [arrow, setArrow] = useState<{ start: Pt; end: Pt } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const surfaceRef = useRef<HTMLDivElement>(null);

  // Track the surface's pixel size so arrows can be drawn with a correctly
  // proportioned head (the SVG below works in pixel coordinates).
  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  if (!open) return null;

  const markerCount = annotations.filter((a) => a.kind === "marker").length;
  const px = (p: Pt): Pt => toPx(p, size.w, size.h);

  function toNorm(e: PointerEvent): Pt {
    const rect = surfaceRef.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  }

  function handlePointerDown(e: PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toNorm(e);
    if (mode === "marker") {
      setAnnotations((prev) => [
        ...prev,
        { kind: "marker", points: [p], label: String(markerCount + 1), color },
      ]);
    } else if (mode === "draw") {
      setDrawing([p]);
    } else {
      setArrow({ start: p, end: p });
    }
  }

  function handlePointerMove(e: PointerEvent) {
    if (mode === "draw" && drawing) {
      setDrawing((prev) => (prev ? [...prev, toNorm(e)] : prev));
    } else if (mode === "arrow" && arrow) {
      setArrow((prev) => (prev ? { ...prev, end: toNorm(e) } : prev));
    }
  }

  function handlePointerUp() {
    if (mode === "draw" && drawing && drawing.length > 1) {
      setAnnotations((prev) => [...prev, { kind: "draw", points: drawing, color }]);
    }
    if (mode === "arrow" && arrow) {
      const d = Math.hypot(arrow.end.x - arrow.start.x, arrow.end.y - arrow.start.y);
      if (d > MIN_ARROW) {
        setAnnotations((prev) => [
          ...prev,
          { kind: "arrow", points: [arrow.start, arrow.end], color },
        ]);
      }
    }
    setDrawing(null);
    setArrow(null);
  }

  /** Keyboard / non-pointer path: drop a marker in the centre to label & move. */
  function addCenterMarker() {
    setAnnotations((prev) => [
      ...prev,
      { kind: "marker", points: [{ x: 0.5, y: 0.5 }], label: String(markerCount + 1), color },
    ]);
  }

  function updateMarkerLabel(index: number, label: string) {
    setAnnotations((prev) => prev.map((a, i) => (i === index ? { ...a, label } : a)));
  }

  function removeAnnotation(index: number) {
    setAnnotations((prev) => prev.filter((_, i) => i !== index));
  }

  function undoLast() {
    setAnnotations((prev) => prev.slice(0, -1));
  }

  function toPxPolyline(points: Pt[]): string {
    return polylinePx(points, size.w, size.h);
  }

  function arrowHead(start: Pt, end: Pt): string {
    return arrowHeadPoints(start, end, size.w, size.h);
  }

  function kindLabel(kind: Annotation["kind"]): string {
    if (kind === "draw") return "Freehand drawing";
    if (kind === "arrow") return "Arrow";
    return "Marker";
  }

  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center bg-black/40">
      <div className="flex max-h-[92%] w-full max-w-md flex-col rounded-t-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-base font-bold text-slate-900">Mark up photo</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel"
            className="-mr-1 flex min-h-9 min-w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-good"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

      <div className="flex-1 overflow-y-auto px-4 py-3">
        {/* image + annotation surface */}
        <div
          ref={surfaceRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="relative mx-auto w-full touch-none overflow-hidden rounded-lg bg-black select-none"
          style={{ aspectRatio: "4 / 3" }}
        >
          <img
            src={imageDataUrl}
            alt={caption || "Inspection photo being annotated"}
            className="pointer-events-none h-full w-full object-contain"
          />
          {/* Vector layer in pixel coordinates so arrowheads keep their shape. */}
          <svg className="pointer-events-none absolute inset-0 h-full w-full">
            {annotations.map((a, i) => {
              const stroke = a.color ?? DEFAULT_ANNOTATION_COLOR;
              if (a.kind === "draw") {
                return (
                  <polyline
                    key={i}
                    points={toPxPolyline(a.points)}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              }
              if (a.kind === "arrow") {
                const t = px(a.points[0]);
                const h = px(a.points[1]);
                return (
                  <g key={i} stroke={stroke} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none">
                    <line x1={t.x} y1={t.y} x2={h.x} y2={h.y} />
                    <polyline points={arrowHead(a.points[0], a.points[1])} />
                  </g>
                );
              }
              return null;
            })}
            {drawing && (
              <polyline
                points={toPxPolyline(drawing)}
                fill="none"
                stroke={color}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {arrow && (
              <g stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none">
                <line x1={px(arrow.start).x} y1={px(arrow.start).y} x2={px(arrow.end).x} y2={px(arrow.end).y} />
                <polyline points={arrowHead(arrow.start, arrow.end)} />
              </g>
            )}
          </svg>
          {annotations.map((a, i) =>
            a.kind === "marker" ? (
              <span
                key={i}
                className="pointer-events-none absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold text-white ring-2 ring-white"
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

        {/* colour palette */}
        <div className="mt-3 flex items-center gap-2" role="radiogroup" aria-label="Annotation colour">
          {COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={color === c.value}
              aria-label={c.name}
              title={c.name}
              onClick={() => setColor(c.value)}
              className={`h-8 w-8 rounded-full border focus:outline-none focus-visible:ring-2 focus-visible:ring-good ${
                color === c.value ? "border-slate-900 ring-2 ring-slate-300" : "border-slate-300"
              }`}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>

        {/* tools */}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            aria-pressed={mode === "marker"}
            onClick={() => setMode("marker")}
            className={`min-h-11 flex-1 rounded-lg text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-good ${
              mode === "marker" ? "bg-good text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Tap to place
          </button>
          <button
            type="button"
            aria-pressed={mode === "arrow"}
            onClick={() => setMode("arrow")}
            className={`min-h-11 flex-1 rounded-lg text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-good ${
              mode === "arrow" ? "bg-good text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Arrow
          </button>
          <button
            type="button"
            aria-pressed={mode === "draw"}
            onClick={() => setMode("draw")}
            className={`min-h-11 flex-1 rounded-lg text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-good ${
              mode === "draw" ? "bg-good text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Draw
          </button>
        </div>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={addCenterMarker}
            className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-good"
          >
            + Label
          </button>
          <button
            type="button"
            onClick={undoLast}
            disabled={annotations.length === 0}
            className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-good"
          >
            Undo
          </button>
        </div>
        {mode === "arrow" && (
          <p className="mt-2 text-xs text-slate-500">Drag from the edge toward the defect to point an arrow.</p>
        )}

        {/* caption — optional */}
        <label className="mt-3 block text-sm font-medium text-slate-700">
          Caption <span className="font-normal text-slate-500">(optional)</span>
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-good"
            placeholder="e.g. Cracked glass on left pane"
          />
        </label>

        {/* textual annotation list for accessibility */}
        {annotations.length > 0 && (
          <div className="mt-3">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Annotations
            </h3>
            <ul className="mt-2 space-y-2">
              {annotations.map((a, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-slate-700">
                  {a.kind === "marker" ? (
                    <>
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: a.color ?? DEFAULT_ANNOTATION_COLOR }}
                      >
                        {a.label}
                      </span>
                      <input
                        aria-label={`Label for marker ${a.label}`}
                        value={a.label ?? ""}
                        onChange={(e) => updateMarkerLabel(i, e.target.value)}
                        className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-good"
                        placeholder="Describe this point"
                      />
                    </>
                  ) : (
                    <span className="flex flex-1 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-3 w-3 shrink-0 rounded-full border border-slate-300"
                        style={{ backgroundColor: a.color ?? DEFAULT_ANNOTATION_COLOR }}
                      />
                      {kindLabel(a.kind)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAnnotation(i)}
                    className="min-h-9 px-2 text-xs font-semibold text-slate-500 hover:text-slate-700"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* save — always available; markup/caption are optional */}
      <div className="border-t border-slate-200 p-3">
        <button
          type="button"
          onClick={() => onSave(caption.trim(), annotations)}
          className="min-h-12 w-full rounded-xl bg-brand-gradient text-base font-semibold text-white hover:bg-brand-gradient-dark"
        >
          Save photo
        </button>
      </div>
      </div>
    </div>
  );
}
