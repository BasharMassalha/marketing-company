/**
 * Phase 0: read weekly-and-daily-reports.xlsx, apply data-issues.md fixes,
 * write data/clean/*.json
 *
 * Date parsing: Peak weekly tabs are MM/DD/YYYY; all other sheets DD/MM/YYYY.
 * Output dates are always ISO YYYY-MM-DD.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XLSX from "xlsx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.join(ROOT, "weekly-and-daily-reports.xlsx");
const OUT_DIR = path.join(ROOT, "data", "clean");

const AS_OF = "2026-12-03"; // Thursday; source data through Wed 2026-12-02
const FEE_RATE_DEFAULT = 0.15;

const BRAND_SHEETS = {
  nordwell: {
    slug: "nordwell",
    intSheet: "INT - Nordwell weekly",
    dailySheet: "Daily - Nordwell",
    dateFormat: "DMY",
  },
  lumera: {
    slug: "lumera",
    intSheet: "INT - Lumera weekly",
    dailySheet: "Daily - Lumera",
    dateFormat: "DMY",
  },
  peak: {
    slug: "peak",
    intSheet: "INT - Peak weekly",
    dailySheet: null,
    dateFormat: "MDY",
  },
};

function round2(n) {
  if (n == null || Number.isNaN(n)) return null;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round4(n) {
  if (n == null || Number.isNaN(n)) return null;
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

function excelSerialToIso(serial) {
  // Excel date serial → UTC calendar day (avoids local TZ shifting the day).
  const whole = Math.floor(Number(serial));
  const utc = new Date(Date.UTC(1899, 11, 30) + whole * 86400000);
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toIsoDate(value, format) {
  if (value == null || value === "") return null;

  // Prefer numeric Excel serials (read with cellDates: false).
  if (typeof value === "number" && Number.isFinite(value)) {
    // Serials for 2020+ are ~43000+; tiny numbers are not dates.
    if (value > 20000) return excelSerialToIso(value);
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    // Local calendar parts — SheetJS Date objects are timezone-sensitive.
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const s = String(value).trim();
  const m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = Number(m[3]);
    const day = format === "MDY" ? b : a;
    const month = format === "MDY" ? a : b;
    return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  throw new Error(`Unrecognized date "${value}" (format=${format})`);
}

function parseNumber(value) {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const s = String(value).trim();
  if (!s || s === "-" || s.toLowerCase() === "n/a") return null;
  const cleaned = s.replace(/[$,%\s]/g, "").replace(/,/g, "");
  if (!cleaned || cleaned === "-") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function parseWeekNumber(value) {
  if (value == null) return null;
  if (typeof value === "number") return value;
  const m = String(value).match(/Week\s*(\d+)/i);
  return m ? Number(m[1]) : null;
}

function sheetToMatrix(workbook, sheetName) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) throw new Error(`Missing sheet: ${sheetName}`);
  return XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: null,
    raw: true,
  });
}

function findHeaderRow(matrix, required) {
  for (let i = 0; i < Math.min(matrix.length, 10); i++) {
    const row = matrix[i].map((c) => (c == null ? "" : String(c).trim()));
    if (required.every((h) => row.includes(h))) {
      const index = {};
      row.forEach((h, col) => {
        if (h) index[h] = col;
      });
      return { headerIndex: i, cols: index };
    }
  }
  throw new Error(`Could not find header row containing: ${required.join(", ")}`);
}

function cell(row, cols, name) {
  const i = cols[name];
  if (i == null) return null;
  return row[i];
}

function deriveMetrics(row, feeRate) {
  const spend = row.spend ?? 0;
  const impressions = row.impressions;
  const clicks = row.linkClicks;
  const orders = row.orders;
  const newCustomers = row.newCustomers;
  const revenue = row.revenue;
  const ourCosts = row.ourCosts;

  row.managementFee = round2(spend * feeRate);
  row.cpm =
    impressions && impressions > 0 ? round2((spend / impressions) * 1000) : null;
  row.ctr =
    impressions && impressions > 0 && clicks != null
      ? round4(clicks / impressions)
      : null;
  row.cpaAllOrders =
    orders && orders > 0 ? round2(spend / orders) : null;
  row.cpaNewCustomers =
    newCustomers && newCustomers > 0 ? round2(spend / newCustomers) : null;
  row.aov =
    orders && orders > 0 && revenue != null ? round2(revenue / orders) : null;
  row.ourProfit =
    row.managementFee != null && ourCosts != null
      ? round2(row.managementFee - ourCosts)
      : null;
  return row;
}

function parseBrands(workbook) {
  const matrix = sheetToMatrix(workbook, "Brands");
  const { headerIndex, cols } = findHeaderRow(matrix, [
    "Brand",
    "Target CPA (new customer)",
    "Management fee",
  ]);

  const brands = [];
  for (let r = headerIndex + 1; r < matrix.length; r++) {
    const row = matrix[r];
    const name = cell(row, cols, "Brand");
    if (!name || String(name).trim() === "") continue;

    const nameStr = String(name).trim();
    let slug;
    if (/nordwell/i.test(nameStr)) slug = "nordwell";
    else if (/lumera/i.test(nameStr)) slug = "lumera";
    else if (/peak/i.test(nameStr)) slug = "peak";
    else slug = nameStr.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    const feeRaw = parseNumber(cell(row, cols, "Management fee"));
    const feeRate =
      feeRaw == null
        ? FEE_RATE_DEFAULT
        : feeRaw > 1
          ? feeRaw / 100
          : feeRaw;

    brands.push({
      slug,
      name: nameStr,
      vertical: cell(row, cols, "Vertical")
        ? String(cell(row, cols, "Vertical")).trim()
        : null,
      market: cell(row, cols, "Market")
        ? String(cell(row, cols, "Market")).trim()
        : null,
      liveSince: toIsoDate(cell(row, cols, "Live since"), "DMY"),
      targetCpaNewCustomer: parseNumber(
        cell(row, cols, "Target CPA (new customer)"),
      ),
      managementFeeRate: feeRate,
      accountManager: cell(row, cols, "Account manager")
        ? String(cell(row, cols, "Account manager")).trim()
        : null,
      brandContact: cell(row, cols, "Brand contact")
        ? String(cell(row, cols, "Brand contact")).trim()
        : null,
      paymentTerms: cell(row, cols, "Payment terms")
        ? String(cell(row, cols, "Payment terms")).trim()
        : null,
      internalNotes: cell(row, cols, "Internal notes")
        ? String(cell(row, cols, "Internal notes")).trim()
        : null,
      hasDaily: Boolean(BRAND_SHEETS[slug]?.dailySheet),
    });
  }
  return brands;
}

function parseWeeklyInt(workbook, brandCfg) {
  const matrix = sheetToMatrix(workbook, brandCfg.intSheet);
  const { headerIndex, cols } = findHeaderRow(matrix, [
    "Week #",
    "Start Date",
    "Total Spend",
    "Brand Balance",
  ]);

  const rows = [];
  for (let r = headerIndex + 1; r < matrix.length; r++) {
    const row = matrix[r];
    const weekLabel = cell(row, cols, "Week #");
    if (weekLabel == null) continue;
    if (String(weekLabel).toUpperCase().includes("TOTAL")) continue;

    const week = parseWeekNumber(weekLabel);
    if (week == null) continue;

    rows.push({
      brand: brandCfg.slug,
      year: parseNumber(cell(row, cols, "Year")) ?? 2026,
      week,
      startDate: toIsoDate(cell(row, cols, "Start Date"), brandCfg.dateFormat),
      endDate: toIsoDate(cell(row, cols, "End Date"), brandCfg.dateFormat),
      topUpReceived: parseNumber(cell(row, cols, "Top-up received")) ?? 0,
      brandBalance: parseNumber(cell(row, cols, "Brand Balance")),
      spend: parseNumber(cell(row, cols, "Total Spend")) ?? 0,
      impressions: parseNumber(cell(row, cols, "Impressions")),
      linkClicks: parseNumber(cell(row, cols, "Link Clicks")),
      cpm: parseNumber(cell(row, cols, "CPM")),
      ctr: parseNumber(cell(row, cols, "CTR")),
      metaPurchases: parseNumber(cell(row, cols, "Meta Purchases")),
      orders: parseNumber(cell(row, cols, "Orders")),
      newCustomers: parseNumber(cell(row, cols, "New Customers")),
      revenue: parseNumber(cell(row, cols, "Revenue")),
      cpaAllOrders: parseNumber(cell(row, cols, "CPA (all orders)")),
      cpaNewCustomers: parseNumber(cell(row, cols, "CPA (new customers)")),
      aov: parseNumber(cell(row, cols, "AOV")),
      managementFee: parseNumber(cell(row, cols, "Management fee")),
      ourCosts: parseNumber(cell(row, cols, "Our costs")),
      ourProfit: parseNumber(cell(row, cols, "Our profit")),
      internalComment: cell(row, cols, "Internal comment")
        ? String(cell(row, cols, "Internal comment")).trim()
        : null,
      _sourceRow: r,
    });
  }

  // Sheet is newest-first; return chronological for ledger work
  rows.sort((a, b) => a.week - b.week || a._sourceRow - b._sourceRow);
  return rows;
}

function parseDaily(workbook, brandCfg) {
  if (!brandCfg.dailySheet) return [];
  const matrix = sheetToMatrix(workbook, brandCfg.dailySheet);
  const { headerIndex, cols } = findHeaderRow(matrix, [
    "Date",
    "Campaign",
    "Spend",
  ]);

  const rows = [];
  for (let r = headerIndex + 1; r < matrix.length; r++) {
    const row = matrix[r];
    const dateRaw = cell(row, cols, "Date");
    const campaign = cell(row, cols, "Campaign");
    if (dateRaw == null || campaign == null || String(campaign).trim() === "") {
      continue;
    }

    rows.push({
      brand: brandCfg.slug,
      date: toIsoDate(dateRaw, brandCfg.dateFormat),
      campaign: String(campaign).trim(),
      spend: parseNumber(cell(row, cols, "Spend")) ?? 0,
      impressions: parseNumber(cell(row, cols, "Impressions")) ?? 0,
      linkClicks: parseNumber(cell(row, cols, "Link Clicks")) ?? 0,
      metaPurchases: parseNumber(cell(row, cols, "Meta Purchases")) ?? 0,
      orders: parseNumber(cell(row, cols, "Orders")) ?? 0,
      newCustomers: parseNumber(cell(row, cols, "New Customers")) ?? 0,
      revenue: parseNumber(cell(row, cols, "Revenue")) ?? 0,
    });
  }

  rows.sort((a, b) => a.date.localeCompare(b.date) || a.campaign.localeCompare(b.campaign));
  return rows;
}

function sumDailyInRange(dailyRows, startIso, endIso) {
  const slice = dailyRows.filter((d) => d.date >= startIso && d.date <= endIso);
  const sum = {
    spend: 0,
    impressions: 0,
    linkClicks: 0,
    metaPurchases: 0,
    orders: 0,
    newCustomers: 0,
    revenue: 0,
    days: new Set(),
  };
  for (const d of slice) {
    sum.spend += d.spend;
    sum.impressions += d.impressions;
    sum.linkClicks += d.linkClicks;
    sum.metaPurchases += d.metaPurchases;
    sum.orders += d.orders;
    sum.newCustomers += d.newCustomers;
    sum.revenue += d.revenue;
    sum.days.add(d.date);
  }
  return {
    spend: round2(sum.spend),
    impressions: sum.impressions,
    linkClicks: sum.linkClicks,
    metaPurchases: sum.metaPurchases,
    orders: sum.orders,
    newCustomers: sum.newCustomers,
    revenue: round2(sum.revenue),
    dayCount: sum.days.size,
  };
}

function applyNordwellFixes(weeks, daily, feeRate, fixesApplied) {
  // Issue 1: Week 44 duplicate — keep Row A (matches daily)
  const w44Daily = sumDailyInRange(daily, "2026-10-26", "2026-11-01");
  const week44Rows = weeks.filter((w) => w.week === 44);
  if (week44Rows.length > 1) {
    const keep = week44Rows.find(
      (w) =>
        w.metaPurchases === w44Daily.metaPurchases &&
        w.orders === w44Daily.orders &&
        w.newCustomers === w44Daily.newCustomers,
    ) ?? week44Rows.find((w) => w.metaPurchases === 270) ?? week44Rows[0];

    const before = weeks.length;
    weeks = weeks.filter((w) => w.week !== 44 || w === keep);
    // Ensure conversion fields match daily Row A
    Object.assign(keep, {
      metaPurchases: w44Daily.metaPurchases,
      orders: w44Daily.orders,
      newCustomers: w44Daily.newCustomers,
      revenue: w44Daily.revenue,
      impressions: w44Daily.impressions,
      linkClicks: w44Daily.linkClicks,
      spend: w44Daily.spend,
    });
    deriveMetrics(keep, feeRate);
    fixesApplied.push({
      issue: 1,
      brand: "nordwell",
      week: 44,
      action: `Removed ${before - weeks.length} duplicate Week 44 row(s); kept daily-matched conversions`,
    });
  }

  // Issue 2: Week 47 — restore full week from daily; keep balance
  const w47 = weeks.find((w) => w.week === 47);
  if (w47) {
    const full = sumDailyInRange(daily, "2026-11-16", "2026-11-22");
    const prevSpend = w47.spend;
    w47.spend = full.spend;
    w47.impressions = full.impressions;
    w47.linkClicks = full.linkClicks;
    w47.metaPurchases = full.metaPurchases;
    w47.orders = full.orders;
    w47.newCustomers = full.newCustomers;
    w47.revenue = full.revenue;
    // brandBalance kept as-is (already reflected full week)
    deriveMetrics(w47, feeRate);
    fixesApplied.push({
      issue: 2,
      brand: "nordwell",
      week: 47,
      action: `Restored full-week metrics from daily (spend ${prevSpend} → ${full.spend}); balance unchanged at ${w47.brandBalance}`,
    });
  }

  return weeks;
}

function applyLumeraFixes(weeks, feeRate, fixesApplied) {
  // Issue 4: recompute blank CPM/CPA (also safe to recompute all)
  for (const w of weeks) {
    if (w.week === 39 || w.week === 41) {
      const hadBlank =
        w.cpm == null || w.cpaAllOrders == null || w.cpaNewCustomers == null;
      deriveMetrics(w, feeRate);
      if (hadBlank) {
        fixesApplied.push({
          issue: 4,
          brand: "lumera",
          week: w.week,
          action: `Filled CPM/CPA from spend and volume (cpm=${w.cpm}, cpaAll=${w.cpaAllOrders}, cpaNew=${w.cpaNewCustomers})`,
        });
      }
    }
  }
  // Issue 3 is handled by not emitting a broken TOTAL — we only emit week rows
  fixesApplied.push({
    issue: 3,
    brand: "lumera",
    week: null,
    action: "Dropped spreadsheet TOTAL row; consumers sum week rows instead",
  });
  return weeks;
}

function recomputeAllDerived(weeksByBrand, brands) {
  const rateBySlug = Object.fromEntries(
    brands.map((b) => [b.slug, b.managementFeeRate ?? FEE_RATE_DEFAULT]),
  );
  for (const [slug, weeks] of Object.entries(weeksByBrand)) {
    const rate = rateBySlug[slug] ?? FEE_RATE_DEFAULT;
    for (const w of weeks) deriveMetrics(w, rate);
  }
}

/**
 * Issue 8: mark weeks where Meta still fires but store conversions are zero.
 * App CPA rollups should skip rows with excludeFromCpa === true.
 */
function markTrackingIssues(weeksByBrand, fixesApplied) {
  for (const [slug, weeks] of Object.entries(weeksByBrand)) {
    for (const w of weeks) {
      const trackingBreak =
        (w.metaPurchases ?? 0) > 0 &&
        (w.orders ?? 0) === 0 &&
        (w.revenue ?? 0) === 0;

      if (trackingBreak) {
        w.dataQuality = "tracking_break";
        w.excludeFromCpa = true;
        w.trackingIssueReason =
          w.internalComment ||
          "Meta purchases with zero store orders/revenue";
        fixesApplied.push({
          issue: 8,
          brand: slug,
          week: w.week,
          action:
            "Tagged dataQuality=tracking_break, excludeFromCpa=true for CPA rollups",
        });
      } else {
        w.dataQuality = w.dataQuality ?? "ok";
        w.excludeFromCpa = false;
      }
    }
  }
}

function validateBalanceChain(weeks) {
  const issues = [];
  let prev = 0;
  for (const w of weeks) {
    const expected = round2(
      prev + (w.topUpReceived || 0) - w.spend - (w.managementFee ?? 0),
    );
    if (
      w.brandBalance != null &&
      Math.abs(expected - w.brandBalance) > 0.05
    ) {
      issues.push({
        week: w.week,
        expected,
        actual: w.brandBalance,
        delta: round2(w.brandBalance - expected),
      });
    }
    prev = w.brandBalance ?? expected;
  }
  return issues;
}

/**
 * Priority rules:
 * - high: act today — negative balance, <1 week runway, CPA >20% over target (recent weeks)
 * - medium: check soon — CPA slightly over target, tracking break
 * - info: worth noticing — brand well under CPA target
 */
const RECENT_WEEK_COUNT = 3;
const CPA_FAR_OVER_RATIO = 1.2; // >20% over target
const CPA_WELL_UNDER_RATIO = 0.9; // ≥10% under target

function weeksNewestFirst(weeks) {
  return [...weeks].sort((a, b) => b.week - a.week);
}

function recentWeeks(weeks, count = RECENT_WEEK_COUNT) {
  return weeksNewestFirst(weeks).slice(0, count);
}

function weekBurn(w) {
  return (w.spend || 0) + (w.managementFee ?? 0);
}

function buildFlags({ brands, weeksByBrand, dailyByBrand, balanceIssues }) {
  const flags = [];
  const brandBySlug = Object.fromEntries(brands.map((b) => [b.slug, b]));

  for (const brand of brands) {
    const weeks = weeksByBrand[brand.slug] || [];
    if (!weeks.length) continue;
    const newest = weeksNewestFirst(weeks);
    const latest = newest[0];
    const recent = recentWeeks(weeks);
    const feeRate = brand.managementFeeRate ?? FEE_RATE_DEFAULT;

    // High — negative balance (on credit)
    if (latest.brandBalance != null && latest.brandBalance < 0) {
      flags.push({
        id: `${brand.slug}-negative-balance`,
        issue: 6,
        brand: brand.slug,
        week: latest.week,
        severity: "high",
        type: "negative_balance",
        message: `${brand.name} balance is $${latest.brandBalance} (unfunded / on credit). Act today.`,
        adminOnly: true,
      });

      if (
        brand.internalNotes &&
        /do not mention/i.test(brand.internalNotes)
      ) {
        flags.push({
          id: `${brand.slug}-credit-policy-conflict`,
          issue: 6,
          brand: brand.slug,
          week: null,
          severity: "high",
          type: "policy_conflict",
          message: `${brand.name}: internal notes say not to mention credit spending, but the brand-facing balance is negative.`,
          adminOnly: true,
        });
      }
    }

    // High — money running out within ~1 week of current burn
    if (latest.brandBalance != null && latest.brandBalance >= 0) {
      const burnWeeks = recent.filter((w) => weekBurn(w) > 0);
      const avgBurn =
        burnWeeks.length > 0
          ? burnWeeks.reduce((s, w) => s + weekBurn(w), 0) / burnWeeks.length
          : weekBurn(latest) || latest.spend * (1 + feeRate);
      if (avgBurn > 0 && latest.brandBalance < avgBurn) {
        const daysLeft = round2((latest.brandBalance / avgBurn) * 7);
        flags.push({
          id: `${brand.slug}-runway-under-one-week`,
          issue: null,
          brand: brand.slug,
          week: latest.week,
          severity: "high",
          type: "low_runway",
          message: `${brand.name} balance $${latest.brandBalance} covers ~${daysLeft} day(s) at recent burn (~$${round2(avgBurn)}/week including fee). Top-up needed.`,
          adminOnly: true,
          meta: {
            balance: latest.brandBalance,
            avgWeeklyBurn: round2(avgBurn),
            daysLeft,
          },
        });
      }
    }

    // CPA vs target — recent usable weeks only
    const target = brand.targetCpaNewCustomer;
    if (target != null) {
      const recentUsable = recent.filter(
        (w) => !w.excludeFromCpa && w.cpaNewCustomers != null,
      );

      for (const w of recentUsable) {
        const cpa = w.cpaNewCustomers;
        const overBy = round2(((cpa - target) / target) * 100);
        if (cpa > target * CPA_FAR_OVER_RATIO) {
          flags.push({
            id: `${brand.slug}-w${w.week}-cpa-far-over`,
            issue: 7,
            brand: brand.slug,
            week: w.week,
            severity: "high",
            type: "cpa_far_over_target",
            message: `W${w.week}: CPA new $${cpa} is ${overBy}% over target $${target}. Act on efficiency today.`,
            adminOnly: true,
            meta: { cpaNewCustomers: cpa, targetCpaNewCustomer: target, overByPct: overBy },
          });
        } else if (cpa > target) {
          flags.push({
            id: `${brand.slug}-w${w.week}-cpa-over`,
            issue: 7,
            brand: brand.slug,
            week: w.week,
            severity: "medium",
            type: "cpa_over_target",
            message: `W${w.week}: CPA new $${cpa} is slightly over target $${target} (+${overBy}%). Check soon.`,
            adminOnly: true,
            meta: { cpaNewCustomers: cpa, targetCpaNewCustomer: target, overByPct: overBy },
          });
        }
      }

      // Info — recent blended CPA well under target
      const spend = recentUsable.reduce((s, w) => s + (w.spend || 0), 0);
      const neu = recentUsable.reduce((s, w) => s + (w.newCustomers || 0), 0);
      if (neu > 0) {
        const blended = round2(spend / neu);
        if (blended <= target * CPA_WELL_UNDER_RATIO) {
          const underBy = round2(((target - blended) / target) * 100);
          flags.push({
            id: `${brand.slug}-cpa-well-under`,
            issue: 7,
            brand: brand.slug,
            week: null,
            severity: "info",
            type: "cpa_well_under_target",
            message: `${brand.name} recent blended CPA $${blended} is ${underBy}% under target $${target}. Strong efficiency — worth a look (scale?).`,
            adminOnly: true,
            meta: {
              blendedCpaNew: blended,
              targetCpaNewCustomer: target,
              underByPct: underBy,
            },
          });
        }
      }
    }

    // Medium — tracking break
    for (const w of weeks) {
      if (w.dataQuality === "tracking_break" || w.excludeFromCpa) {
        flags.push({
          id: `${brand.slug}-w${w.week}-tracking-break`,
          issue: 8,
          brand: brand.slug,
          week: w.week,
          severity: "medium",
          type: "tracking_break",
          message: `W${w.week}: Meta purchases ${w.metaPurchases} but 0 store orders/revenue. Tracking problem — check soon.`,
          adminOnly: true,
        });
      }
    }
  }

  // Coverage gap — still useful, not urgent
  if (!dailyByBrand.peak?.length) {
    flags.push({
      id: "peak-missing-daily",
      issue: 9,
      brand: "peak",
      week: null,
      severity: "info",
      type: "missing_daily",
      message:
        "Peak has no daily campaign tab; weekly rows cannot be cross-checked.",
      adminOnly: true,
    });
  }

  // Balance chain failures after cleaning — act today (data integrity)
  for (const [slug, issues] of Object.entries(balanceIssues)) {
    for (const issue of issues) {
      flags.push({
        id: `${slug}-w${issue.week}-balance-mismatch`,
        issue: null,
        brand: slug,
        week: issue.week,
        severity: "high",
        type: "balance_mismatch",
        message: `Balance chain mismatch: expected ${issue.expected}, got ${issue.actual} (delta ${issue.delta}).`,
        adminOnly: true,
        meta: issue,
      });
    }
  }

  return flags;
}

function main() {
  if (!fs.existsSync(SOURCE)) {
    console.error(`Source not found: ${SOURCE}`);
    process.exit(1);
  }

  // cellDates: false — parse Excel serials ourselves to avoid TZ day-shifts
  const workbook = XLSX.readFile(SOURCE, { cellDates: false });
  const fixesApplied = [];

  const brands = parseBrands(workbook);
  const weeksByBrand = {};
  const dailyByBrand = {};

  for (const cfg of Object.values(BRAND_SHEETS)) {
    const brandMeta = brands.find((b) => b.slug === cfg.slug);
    const feeRate = brandMeta?.managementFeeRate ?? FEE_RATE_DEFAULT;

    let weeks = parseWeeklyInt(workbook, cfg);
    const daily = parseDaily(workbook, cfg);
    dailyByBrand[cfg.slug] = daily;

    if (cfg.slug === "nordwell") {
      weeks = applyNordwellFixes(weeks, daily, feeRate, fixesApplied);
    }
    if (cfg.slug === "lumera") {
      weeks = applyLumeraFixes(weeks, feeRate, fixesApplied);
    }

    // Issue 5: dates already normalized to ISO via toIsoDate
    fixesApplied.push({
      issue: 5,
      brand: cfg.slug,
      week: null,
      action: `Parsed dates as ${cfg.dateFormat}; output ISO YYYY-MM-DD`,
    });

    for (const w of weeks) deriveMetrics(w, feeRate);
    weeksByBrand[cfg.slug] = weeks;
  }

  recomputeAllDerived(weeksByBrand, brands);
  markTrackingIssues(weeksByBrand, fixesApplied);

  const balanceIssues = {};
  for (const brand of brands) {
    balanceIssues[brand.slug] = validateBalanceChain(
      weeksByBrand[brand.slug] || [],
    );
  }

  const flags = buildFlags({
    brands,
    weeksByBrand,
    dailyByBrand,
    balanceIssues,
  });

  const allWeeks = Object.values(weeksByBrand)
    .flat()
    .map(({ _sourceRow, ...rest }) => rest)
    .sort(
      (a, b) =>
        a.brand.localeCompare(b.brand) || a.week - b.week,
    );

  const allDaily = Object.values(dailyByBrand)
    .flat()
    .sort(
      (a, b) =>
        a.brand.localeCompare(b.brand) ||
        a.date.localeCompare(b.date) ||
        a.campaign.localeCompare(b.campaign),
    );

  const meta = {
    sourceFile: "weekly-and-daily-reports.xlsx",
    asOf: AS_OF,
    dataThrough: "2026-12-02",
    generatedAt: new Date().toISOString(),
    feeModel: "management fee = rate × ad spend; both draw down prepaid balance",
    fixesApplied,
    balanceValidation: balanceIssues,
    brandCount: brands.length,
    weekRowCount: allWeeks.length,
    dailyRowCount: allDaily.length,
    flagCount: flags.length,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "meta.json"), JSON.stringify(meta, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, "brands.json"), JSON.stringify(brands, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, "weeks.json"), JSON.stringify(allWeeks, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, "daily.json"), JSON.stringify(allDaily, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, "flags.json"), JSON.stringify(flags, null, 2));

  console.log(`Wrote clean data to ${OUT_DIR}`);
  console.log(
    `brands=${brands.length} weeks=${allWeeks.length} daily=${allDaily.length} flags=${flags.length}`,
  );
  for (const [slug, issues] of Object.entries(balanceIssues)) {
    if (issues.length) {
      console.warn(`Balance issues for ${slug}:`, issues);
    } else {
      console.log(`Balance chain OK: ${slug}`);
    }
  }
}

main();
