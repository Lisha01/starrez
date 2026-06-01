// Shared annotation geometry, used by the markup editor (PhotoMarkup) and the
// read-only display layer (AnnotatedPhoto) so the two can't drift apart.
//
// Annotation points are normalised 0..1 relative to a 4:3 box with the image
// drawn object-contain. Both the editor surface and AnnotatedPhoto use that
// same box + fit, so a point maps to the same image feature in either place.

export type Pt = { x: number; y: number };

/** Falls back to the issue red used elsewhere in the app. */
export const DEFAULT_ANNOTATION_COLOR = "#ef4444";

/** Arrowhead size in pixels — fixed so it reads at any thumbnail size. */
const ARROW_HEAD_LEN = 14;
const ARROW_HEAD_SPREAD = 0.5;

export function toPx(p: Pt, w: number, h: number): Pt {
  return { x: p.x * w, y: p.y * h };
}

export function polylinePx(points: Pt[], w: number, h: number): string {
  return points
    .map((p) => toPx(p, w, h))
    .map((p) => `${p.x},${p.y}`)
    .join(" ");
}

/** The two short segments forming an arrowhead at `end`, in pixel coordinates. */
export function arrowHeadPoints(start: Pt, end: Pt, w: number, h: number): string {
  const a = toPx(start, w, h);
  const b = toPx(end, w, h);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const l = {
    x: b.x - ARROW_HEAD_LEN * Math.cos(ang - ARROW_HEAD_SPREAD),
    y: b.y - ARROW_HEAD_LEN * Math.sin(ang - ARROW_HEAD_SPREAD),
  };
  const r = {
    x: b.x - ARROW_HEAD_LEN * Math.cos(ang + ARROW_HEAD_SPREAD),
    y: b.y - ARROW_HEAD_LEN * Math.sin(ang + ARROW_HEAD_SPREAD),
  };
  return `${l.x},${l.y} ${b.x},${b.y} ${r.x},${r.y}`;
}
