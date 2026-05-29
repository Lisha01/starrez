import type { PriorInspection } from "@/types";

/**
 * Recurring-issue flags are a direct data comparison (PRD §5.3): an item is
 * "recurring" if it was flagged in the room's last inspection. The current
 * inspection's items are compared, item by item, against this set.
 */
export function recurringItemIds(prior: PriorInspection | null): Set<string> {
  return new Set(prior?.flaggedItemIds ?? []);
}

export function isRecurring(
  itemId: string,
  prior: PriorInspection | null,
): boolean {
  return (prior?.flaggedItemIds ?? []).includes(itemId);
}
