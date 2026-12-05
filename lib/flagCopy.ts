import type { FlagRecord } from "@/lib/types";

/** Short friendly title for attention cards */
export function flagHeadline(flag: FlagRecord): string {
  switch (flag.type) {
    case "negative_balance":
      return "Spending on credit";
    case "policy_conflict":
      return "Brand can see negative balance";
    case "low_runway":
      return "Budget runs out this week";
    case "cpa_far_over_target":
      return "CPA far above target";
    case "cpa_over_target":
      return "CPA a bit above target";
    case "cpa_well_under_target":
      return "CPA looking strong";
    case "tracking_break":
      return "Tracking / checkout gap";
    case "missing_daily":
      return "No daily campaign data";
    case "balance_mismatch":
      return "Balance numbers don’t add up";
    default:
      return flag.type.replace(/_/g, " ");
  }
}

export function severityActionLabel(severity: string): string {
  if (severity === "high") return "Act today";
  if (severity === "medium") return "Check soon";
  if (severity === "info") return "Good to know";
  return severity;
}
