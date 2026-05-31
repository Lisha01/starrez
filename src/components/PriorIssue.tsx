import type { IssueOrigin, PriorFlaggedItem } from "@/types";
import { TYPE_LABEL, SEVERITY_LABEL, RESPONSIBILITY_LABEL, ORIGIN_LABEL } from "@/lib/labels";

/** Small tag for an issue's origin — colour paired with text (never colour alone). */
export function OriginTag({ origin }: { origin: IssueOrigin }) {
  const cls =
    origin === "pre_existing"
      ? "bg-slate-200 text-slate-700"
      : "bg-amber-100 text-amber-800";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>
      {ORIGIN_LABEL[origin]}
    </span>
  );
}

/**
 * The exact recorded detail of a flagged item from a previous inspection: the
 * fixture, the actual problem (description), its type/severity, and — the key
 * distinction — whether it pre-dates move-in (property's responsibility) or was
 * raised during the stay (per the previous notes), plus who is responsible.
 */
export function PriorIssueDetail({
  item,
  label,
}: {
  item: PriorFlaggedItem;
  label: string;
}) {
  return (
    <div>
      <p className="text-sm text-slate-800">
        <span className="font-semibold">{label}</span>
        {item.description ? ` — ${item.description}` : ""}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <OriginTag origin={item.origin} />
        <span className="text-xs text-slate-600">
          {TYPE_LABEL[item.issueType]} · {SEVERITY_LABEL[item.severity]} ·{" "}
          {RESPONSIBILITY_LABEL[item.responsibility]}
        </span>
      </div>
    </div>
  );
}
