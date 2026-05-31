import type { InspectionItem, Outcome } from "@/types";

const CLEANLINESS_ITEM_ID = "cleanliness";

/**
 * The room outcome, computed from recorded items by FIXED RULES (PRD §5.6).
 * Order matters — the first matching rule wins.
 */
export function computeOutcome(items: InspectionItem[]): Outcome {
  const issues = items.filter((i) => i.status === "issue");

  if (issues.some((i) => i.chargeable)) return "Pass with chargeable damage";
  if (issues.some((i) => i.issueType === "maintenance")) return "Maintenance required";
  if (issues.some((i) => i.itemId === CLEANLINESS_ITEM_ID)) return "Cleanliness fail";
  return "Pass";
}

/**
 * A human-readable summary line built purely by string interpolation over the
 * flagged items — e.g. "1 chargeable damage: broken lamp; 1 maintenance: leaky
 * tap". No generated text. `labelOf` resolves an item id to its fixture label
 * as a fallback when no description was chosen.
 */
export function buildSummary(
  items: InspectionItem[],
  labelOf: (itemId: string) => string,
): string {
  const issues = items.filter((i) => i.status === "issue");
  if (issues.length === 0) return "No issues recorded.";

  // Group by category phrase, preserving first-seen order.
  const groups = new Map<string, string[]>();
  for (const item of issues) {
    const phrase = item.chargeable ? `chargeable ${item.issueType}` : item.issueType;
    const text = item.description || labelOf(item.itemId);
    const list = groups.get(phrase);
    if (list) list.push(text);
    else groups.set(phrase, [text]);
  }

  return [...groups.entries()]
    .map(([phrase, descriptions]) => `${descriptions.length} ${phrase}: ${descriptions.join(", ")}`)
    .join("; ");
}
