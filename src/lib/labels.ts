import type { IssueType, Responsibility, Severity } from "@/types";

export const RESPONSIBILITY_OPTIONS: { value: Responsibility; label: string }[] = [
  { value: "resident", label: "Resident" },
  { value: "property", label: "Property" },
];

export const RESPONSIBILITY_LABEL: Record<Responsibility, string> = {
  resident: "Resident",
  property: "Property",
};

export const TYPE_OPTIONS: { value: IssueType; label: string }[] = [
  { value: "damage", label: "Damage" },
  { value: "maintenance", label: "Maintenance" },
  { value: "cleanliness", label: "Cleanliness" },
];

export const SEVERITY_OPTIONS: { value: Severity; label: string }[] = [
  { value: "minor", label: "Minor" },
  { value: "moderate", label: "Moderate" },
  { value: "severe", label: "Severe" },
];

export const TYPE_LABEL: Record<IssueType, string> = {
  damage: "Damage",
  maintenance: "Maintenance",
  cleanliness: "Cleanliness",
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  minor: "Minor",
  moderate: "Moderate",
  severe: "Severe",
};

export const ORIGIN_LABEL: Record<"pre_existing" | "during_stay", string> = {
  pre_existing: "Pre-existing at move-in",
  during_stay: "Raised during stay",
};
