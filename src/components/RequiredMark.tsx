/**
 * Required-field marker. A red asterisk for sighted users (colour is not the
 * only signal — the "*" glyph carries the meaning) plus visually-hidden
 * "(required)" text so screen readers announce it. Place inside the field's
 * label, right after the label text.
 */
export default function RequiredMark() {
  return (
    <>
      <span aria-hidden="true" className="font-bold text-issue">
        {" "}
        *
      </span>
      <span className="sr-only"> (required)</span>
    </>
  );
}
