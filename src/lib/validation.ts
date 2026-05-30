import type { InspectionItem } from "@/types";

export interface ItemValidation {
  valid: boolean;
  /** Human-readable names of the missing required fields. */
  missing: string[];
}

/**
 * Required fields for a flagged item (PRD §5.4): a description, and at least
 * one photo when chargeable. Type and severity always have a value (defaults),
 * so they can't be missing. Non-issue items are always valid.
 */
export function validateItem(item: InspectionItem): ItemValidation {
  if (item.status !== "issue") return { valid: true, missing: [] };
  const missing: string[] = [];
  if (!item.description) missing.push("a description");
  if (item.chargeable && item.photos.length === 0) missing.push("a photo");
  return { valid: missing.length === 0, missing };
}

/** Whether a flagged item has any data worth confirming before discard. */
export function hasIssueData(item: InspectionItem): boolean {
  return (
    item.description !== "" ||
    item.detail !== "" ||
    item.photos.length > 0 ||
    item.residentComment !== "" ||
    item.chargeable
  );
}
