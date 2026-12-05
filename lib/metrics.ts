import type { WeekRecord } from "@/lib/types";
import type { BrandSafeWeek } from "@/lib/access";

type WeekLike = Pick<
  WeekRecord | BrandSafeWeek,
  "spend" | "newCustomers" | "orders" | "excludeFromCpa"
>;

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Blended CPA; skips weeks marked excludeFromCpa (tracking breaks). */
export function blendedCpaNewCustomers(weeks: WeekLike[]): number | null {
  const usable = weeks.filter((w) => !w.excludeFromCpa);
  const spend = usable.reduce((s, w) => s + (w.spend || 0), 0);
  const neu = usable.reduce((s, w) => s + (w.newCustomers || 0), 0);
  if (neu <= 0) return null;
  return round2(spend / neu);
}

export function blendedCpaAllOrders(weeks: WeekLike[]): number | null {
  const usable = weeks.filter((w) => !w.excludeFromCpa);
  const spend = usable.reduce((s, w) => s + (w.spend || 0), 0);
  const orders = usable.reduce((s, w) => s + (w.orders || 0), 0);
  if (orders <= 0) return null;
  return round2(spend / orders);
}

export function totalSpend(weeks: WeekLike[]): number {
  return round2(weeks.reduce((s, w) => s + (w.spend || 0), 0));
}

export function latestWeek<T extends { week: number }>(weeks: T[]): T | null {
  if (!weeks.length) return null;
  return [...weeks].sort((a, b) => b.week - a.week)[0] ?? null;
}

export function chronological<T extends { week: number }>(weeks: T[]): T[] {
  return [...weeks].sort((a, b) => a.week - b.week);
}

export function totalFee(
  weeks: { managementFee?: number | null }[],
): number {
  return round2(
    weeks.reduce((s, w) => s + (w.managementFee || 0), 0),
  );
}

export function totalProfit(
  weeks: { ourProfit?: number | null }[],
): number {
  return round2(weeks.reduce((s, w) => s + (w.ourProfit || 0), 0));
}

export function totalNewCustomers(weeks: WeekLike[]): number {
  return weeks
    .filter((w) => !w.excludeFromCpa)
    .reduce((s, w) => s + (w.newCustomers || 0), 0);
}

export function isPartialWeek(
  startDate: string,
  endDate: string,
  dataThrough: string,
): boolean {
  return endDate > dataThrough;
}
