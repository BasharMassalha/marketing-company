export function money(
  n: number | null | undefined,
  digits = 0,
): string {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function moneyExact(n: number | null | undefined): string {
  return money(n, 2);
}

export function number(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toLocaleString("en-US");
}

export function pct(rate: number | null | undefined, digits = 0): string {
  if (rate == null || Number.isNaN(rate)) return "—";
  return `${(rate * 100).toFixed(digits)}%`;
}

export function weekLabel(week: number, startDate?: string, endDate?: string) {
  if (startDate && endDate) {
    return `W${week} · ${startDate.slice(5)} → ${endDate.slice(5)}`;
  }
  return `Week ${week}`;
}

export function flagTypeLabel(type: string): string {
  return type.replace(/_/g, " ");
}
