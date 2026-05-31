import type {
  Baseline,
  Inspection,
  InspectionItem,
  ItemStatus,
  Photo,
  Template,
} from "@/types";

export interface ComparisonRow {
  itemId: string;
  label: string;
  baseline: ItemStatus;
  moveOut: ItemStatus;
  /** State changed since move-in. */
  changed: boolean;
  /** New problem that wasn't present at move-in (charge candidate). */
  newProblem: boolean;
  issueType?: InspectionItem["issueType"];
  severity?: InspectionItem["severity"];
  responsibility?: InspectionItem["responsibility"];
  chargeable: boolean;
  description?: string;
  detail?: string;
  photos: Photo[];
}

/**
 * Move-in vs move-out comparison, built purely by rules from the two
 * inspections (PRD §7.7). No generated text. Items follow template order.
 */
export function buildComparison(
  template: Template,
  baseline: Baseline | null,
  inspection: Inspection,
): ComparisonRow[] {
  const itemById = new Map(inspection.items.map((i) => [i.itemId, i]));
  const rows: ComparisonRow[] = [];

  for (const section of template.sections) {
    for (const t of section.items) {
      const moveOutItem = itemById.get(t.id);
      const moveOut = moveOutItem?.status ?? "good";
      const base = baseline?.items[t.id]?.status ?? "good";
      const changed = base !== moveOut;
      const newProblem = moveOut === "issue" && base !== "issue";
      rows.push({
        itemId: t.id,
        label: t.label,
        baseline: base,
        moveOut,
        changed,
        newProblem,
        issueType: moveOutItem?.issueType,
        severity: moveOutItem?.severity,
        responsibility: moveOutItem?.responsibility,
        chargeable: moveOutItem?.chargeable ?? false,
        description: moveOutItem?.description,
        detail: moveOutItem?.detail,
        photos: moveOutItem?.photos ?? [],
      });
    }
  }
  return rows;
}
