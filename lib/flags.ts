export function severityRank(severity: string): number {
  if (severity === "high") return 0;
  if (severity === "medium") return 1;
  if (severity === "info") return 2;
  return 3;
}
