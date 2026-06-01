import type { InspectionItem } from "@/types";

export interface ItemValidation {
  valid: boolean;
  /** Human-readable names of the missing required fields. */
  missing: string[];
}

/**
 * An item carrying an open issue from the last inspection that the RA has not
 * yet verified — neither confirmed as still-an-issue (status "issue") nor
 * marked fixed (a resolution). It has no pre-selected status and must be
 * decided before the inspection can be confirmed.
 */
export function isUnresolvedVerify(item: InspectionItem): boolean {
  return !!item.openIssueRef && item.status !== "issue" && !item.resolution?.resolved;
}

/**
 * Required fields for a flagged item (PRD §5.4): a description, and at least
 * one photo when chargeable. Type and severity always have a value (defaults),
 * so they can't be missing. An item with an unverified open issue is invalid
 * until the RA answers "Is it still an issue?". Other non-issue items are valid.
 */
export function validateItem(item: InspectionItem): ItemValidation {
  if (isUnresolvedVerify(item))
    return { valid: false, missing: ["a decision: still an issue or fixed"] };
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
