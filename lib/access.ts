import "server-only";

import type {
  BrandRecord,
  DailyRecord,
  SessionUser,
  WeekRecord,
} from "@/lib/types";

/** Brand-facing brand master — no internal notes. */
export type BrandSafeBrand = {
  slug: string;
  name: string;
  vertical: string | null;
  market: string | null;
  liveSince: string | null;
  targetCpaNewCustomer: number | null;
  managementFeeRate: number;
  brandContact: string | null;
  paymentTerms: string | null;
  hasDaily: boolean;
};

/** Brand-facing weekly row — no costs / profit / internal comment. */
export type BrandSafeWeek = {
  brand: string;
  year: number;
  week: number;
  startDate: string;
  endDate: string;
  topUpReceived: number;
  brandBalance: number | null;
  spend: number;
  impressions: number | null;
  linkClicks: number | null;
  cpm: number | null;
  ctr: number | null;
  metaPurchases: number | null;
  orders: number | null;
  newCustomers: number | null;
  revenue: number | null;
  cpaAllOrders: number | null;
  cpaNewCustomers: number | null;
  aov: number | null;
  managementFee: number | null;
  dataQuality: string;
  excludeFromCpa: boolean;
};

export type BrandSafeDaily = DailyRecord;

export function toBrandSafeBrand(brand: BrandRecord): BrandSafeBrand {
  return {
    slug: brand.slug,
    name: brand.name,
    vertical: brand.vertical,
    market: brand.market,
    liveSince: brand.liveSince,
    targetCpaNewCustomer: brand.targetCpaNewCustomer,
    managementFeeRate: brand.managementFeeRate,
    brandContact: brand.brandContact,
    paymentTerms: brand.paymentTerms,
    hasDaily: brand.hasDaily,
  };
}

export function toBrandSafeWeek(week: WeekRecord): BrandSafeWeek {
  return {
    brand: week.brand,
    year: week.year,
    week: week.week,
    startDate: week.startDate,
    endDate: week.endDate,
    topUpReceived: week.topUpReceived,
    brandBalance: week.brandBalance,
    spend: week.spend,
    impressions: week.impressions,
    linkClicks: week.linkClicks,
    cpm: week.cpm,
    ctr: week.ctr,
    metaPurchases: week.metaPurchases,
    orders: week.orders,
    newCustomers: week.newCustomers,
    revenue: week.revenue,
    cpaAllOrders: week.cpaAllOrders,
    cpaNewCustomers: week.cpaNewCustomers,
    aov: week.aov,
    managementFee: week.managementFee,
    dataQuality: week.dataQuality,
    excludeFromCpa: week.excludeFromCpa,
  };
}

export function toBrandSafeWeeks(weeks: WeekRecord[]): BrandSafeWeek[] {
  return weeks.map(toBrandSafeWeek);
}

export function toBrandSafeDaily(daily: DailyRecord[]): BrandSafeDaily[] {
  return daily.map((d) => ({ ...d }));
}

export function assertCanAccessBrand(user: SessionUser, slug: string): void {
  if (user.role === "admin") return;
  if (user.role === "brand" && user.brandSlug === slug) return;
  throw new AccessError("Forbidden");
}

export function assertAdmin(user: SessionUser): void {
  if (user.role !== "admin") throw new AccessError("Admin only");
}

export class AccessError extends Error {
  status = 403;
  constructor(message: string) {
    super(message);
    this.name = "AccessError";
  }
}
