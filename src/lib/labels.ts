import type { IssueType, Severity } from "@/types";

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
