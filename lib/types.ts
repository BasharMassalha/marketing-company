export type Role = "admin" | "brand";

export type SessionUser = {
  role: Role;
  username: string;
  brandSlug: string | null;
};

export type BrandRecord = {
  slug: string;
  name: string;
  vertical: string | null;
  market: string | null;
  liveSince: string | null;
  targetCpaNewCustomer: number | null;
  managementFeeRate: number;
  accountManager: string | null;
  brandContact: string | null;
  paymentTerms: string | null;
  internalNotes: string | null;
  hasDaily: boolean;
};

export type WeekRecord = {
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
  ourCosts: number | null;
  ourProfit: number | null;
  internalComment: string | null;
  dataQuality: string;
  excludeFromCpa: boolean;
  trackingIssueReason?: string;
};

export type DailyRecord = {
  brand: string;
  date: string;
  campaign: string;
  spend: number;
  impressions: number;
  linkClicks: number;
  metaPurchases: number;
  orders: number;
  newCustomers: number;
  revenue: number;
};

export type FlagRecord = {
  id: string;
  issue: number | null;
  brand: string;
  week: number | null;
  severity: "high" | "medium" | "info" | string;
  type: string;
  message: string;
  adminOnly: boolean;
  meta?: Record<string, unknown>;
};

export type MetaRecord = {
  sourceFile: string;
  asOf: string;
  dataThrough: string;
  generatedAt: string;
  feeModel: string;
  brandCount: number;
  weekRowCount: number;
  dailyRowCount: number;
  flagCount: number;
};
