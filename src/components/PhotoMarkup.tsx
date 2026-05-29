import { useRef, useState, type PointerEvent } from "react";
import type { Annotation } from "@/types";

interface Props {
  open: boolean;
  imageDataUrl: string;
  initialCaption?: string;
  initialAnnotations?: Annotation[];
  onSave: (caption: string, annotations: Annotation[]) => void;
  onClose: () => void;
}

type Mode = "draw" | "marker";

/**
 * Photo annotation: freehand draw OR tap-to-place markers (PRD §5.4 / §7).
 * Coordinates are normalised 0..1 so annotations scale with the image. A
 * textual list of annotations + a required caption provide the text
 * description for screen-reader users.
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
  const [annotations, setAnnotations] = useState<Annotation[]>(initialAnnotations);
  const [caption, setCaption] = useState(initialCaption);
  const [drawing, setDrawing] = useState<{ x: number; y: number }[] | null>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);

  if (!open) return null;

  const markerCount = annotations.filter((a) => a.kind === "marker").length;

  function toNorm(e: PointerEvent): { x: number; y: number } {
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
        { kind: "marker", points: [p], label: String(markerCount + 1) },
      ]);
    } else {
      setDrawing([p]);
    }
  }

  function handlePointerMove(e: PointerEvent) {
    if (mode !== "draw" || !drawing) return;
    setDrawing((prev) => (prev ? [...prev, toNorm(e)] : prev));
  }

  function handlePointerUp() {
    if (mode === "draw" && drawing && drawing.length > 1) {
      setAnnotations((prev) => [...prev, { kind: "draw", points: drawing }]);
    }
    setDrawing(null);
  }

  /** Keyboard / non-pointer path: drop a marker in the centre to label & move. */
  function addCenterMarker() {
    setAnnotations((prev) => [
      ...prev,
      { kind: "marker", points: [{ x: 0.5, y: 0.5 }], label: String(markerCount + 1) },
    ]);
  }

  function updateMarkerLabel(index: number, label: string) {
    setAnnotations((prev) =>
      prev.map((a, i) => (i === index ? { ...a, label } : a)),
    );
  }

  function removeAnnotation(index: number) {
    setAnnotations((prev) => prev.filter((_, i) => i !== index));
  }

  function toPolyline(points: { x: number; y: number }[]): string {
    return points.map((p) => `${p.x * 100},${p.y * 100}`).join(" ");
  }

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-slate-900">
      <div className="flex items-center justify-between px-3 py-2 text-white">
        <button type="button" onClick={onClose} className="min-h-11 px-2 text-sm font-semibold">
          Cancel
        </button>
        <h2 className="text-sm font-bold">Mark up photo</h2>
        <button
          type="button"
          onClick={() => onSave(caption.trim(), annotations)}
          disabled={caption.trim() === ""}
          className="min-h-11 rounded-lg bg-white px-3 text-sm font-bold text-slate-900 disabled:opacity-40"
        >
          Save
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3">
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
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {annotations.map(
              (a, i) =>
                a.kind === "draw" && (
                  <polyline
                    key={i}
                    points={toPolyline(a.points)}
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth={3}
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ),
            )}
            {drawing && (
              <polyline
                points={toPolyline(drawing)}
                fill="none"
                stroke="#ef4444"
                strokeWidth={3}
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
              />
            )}
          </svg>
          {annotations.map((a, i) =>
            a.kind === "marker" ? (
              <span
                key={i}
                className="pointer-events-none absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-issue text-xs font-bold text-white ring-2 ring-white"
                style={{ left: `${a.points[0].x * 100}%`, top: `${a.points[0].y * 100}%` }}
              >
                {a.label}
              </span>
            ) : null,
          )}
        </div>

        {/* tools */}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            aria-pressed={mode === "marker"}
            onClick={() => setMode("marker")}
            className={`min-h-11 flex-1 rounded-lg text-sm font-semibold ${
              mode === "marker" ? "bg-white text-slate-900" : "bg-white/10 text-white"
            }`}
          >
            Tap to place
          </button>
          <button
            type="button"
            aria-pressed={mode === "draw"}
            onClick={() => setMode("draw")}
            className={`min-h-11 flex-1 rounded-lg text-sm font-semibold ${
              mode === "draw" ? "bg-white text-slate-900" : "bg-white/10 text-white"
            }`}
          >
            Draw
          </button>
          <button
            type="button"
            onClick={addCenterMarker}
            className="min-h-11 rounded-lg bg-white/10 px-3 text-sm font-semibold text-white"
          >
            + Label
          </button>
        </div>

        {/* caption */}
        <label className="mt-3 block text-sm font-medium text-white">
          Caption (used as the photo's text description)
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/20 bg-white/10 p-2 text-sm text-white placeholder:text-white/50"
            placeholder="e.g. Cracked glass on left pane"
          />
        </label>

        {/* textual annotation list for accessibility */}
        {annotations.length > 0 && (
          <div className="mt-3">
            <h3 className="text-xs font-semibold tracking-wide text-white/70 uppercase">
              Annotations
            </h3>
            <ul className="mt-2 space-y-2">
              {annotations.map((a, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-white">
                  {a.kind === "marker" ? (
                    <>
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-issue text-xs font-bold">
                        {a.label}
                      </span>
                      <input
                        aria-label={`Label for marker ${a.label}`}
                        value={a.label ?? ""}
                        onChange={(e) => updateMarkerLabel(i, e.target.value)}
                        className="flex-1 rounded border border-white/20 bg-white/10 px-2 py-1 text-sm"
                        placeholder="Describe this point"
                      />
                    </>
                  ) : (
                    <span className="flex-1">Freehand drawing</span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAnnotation(i)}
                    className="min-h-9 px-2 text-xs font-semibold text-white/70 hover:text-white"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
