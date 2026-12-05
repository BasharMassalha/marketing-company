# Spreadsheet data issues

Source file: `weekly-and-daily-reports.xlsx`  
Assumed “today”: Thursday, 3 December 2026 (data through Wednesday, 2 December 2026).

Decisions already agreed with the team are marked **Agreed**. Others are recommended defaults for the cleaning scripts unless overridden.

---

## Issue 1 — Nordwell Week 44 duplicate with conflicting conversions

**Agreed**

### Issue
`INT - Nordwell weekly` has **two rows** for Week 44 (26/10/2026–01/11/2026). Spend and delivery match; conversion metrics do not.

| Field | Row A | Row B |
|---|---|---|
| Total Spend | $5,970.59 | $5,970.59 |
| Impressions / Clicks / CPM / CTR | same | same |
| Meta Purchases | 270 | 262 |
| Orders | 244 | 233 |
| New Customers | 198 | 189 |
| Revenue | $15,003.25 | $14,328.10 |
| CPA (all) / CPA (new) | $24.47 / $30.15 | $25.62 / $31.59 |
| Brand Balance / Fee / costs / profit | same | same |

`BRAND - Nordwell weekly` has a **single** Week 44 row that matches **Row B**.

### Evidence
Summing `Daily - Nordwell` for 26/10/2026–01/11/2026 reproduces Row A exactly (Meta 270, Orders 244, New 198, Revenue $15,003.25). Spend/impressions/clicks match both weekly rows. `INT` TOTAL spend includes Week 44 twice ($71,858.96 vs brand-side unique total $65,888.37; difference = $5,970.59).

### Decision
Treat **Row A** as truth (matches daily). Discard Row B as a divergent edit/duplicate. Align the brand weekly Week 44 conversions to Row A.

### Fix
Cleaning scripts will:
1. Remove the duplicate Week 44 row from `INT - Nordwell weekly` (keep Row A).
2. Update `BRAND - Nordwell weekly` Week 44 conversion fields to Row A values.
3. Recalculate CPA columns from spend ÷ orders / new customers.
4. Recalculate `INT` and `BRAND` TOTAL rows so Week 44 spend is counted once.

### Impact
- **Internal (INT):** totals, any report that summed all INT rows, Week 44 CPA/new-customer read of performance.
- **Brand (BRAND):** Nordwell Week 44 orders, new customers, revenue, and CPAs change (slightly better than what was published).
- **Balance / fees:** unchanged (both rows already shared the same spend, fee, and balance).

---

## Issue 2 — Nordwell Week 47 partial week vs full-week balance

**Agreed**

### Issue
On both `INT - Nordwell weekly` and `BRAND - Nordwell weekly`, Week 47 (16/11/2026–22/11/2026) has **Spend, fee, and performance for 6 days only**, but **Brand Balance was reduced as if the full 7 days had been spent**.

| | On the weekly row | Full week from daily |
|---|---|---|
| Total Spend | $5,195.32 | $6,117.14 |
| Management fee (15%) | $779.30 | ~$917.57 |
| Brand Balance | $32,746.03 | $32,746.03 (already matches full week) |

### Evidence
`Daily - Nordwell` for 16–22 Nov sums to $6,117.14. Excluding **22/11/2026** ($921.82) yields exactly $5,195.32 — the weekly spend.  
Balance check from Week 46 ($39,780.74):  
`$39,780.74 − $6,117.14 − ($6,117.14 × 0.15) ≈ $32,746.03` (matches sheet).  
Using the printed spend/fee instead would leave ~$33,806.12 — so balance and spend/fee in the same row disagree.

### Decision
Daily is truth for Week 47. Use **full-week** spend, fee, and rolled-up performance. Keep the existing Brand Balance ($32,746.03); it already reflects the full week.

### Fix
Cleaning scripts will:
1. Set Week 47 Total Spend to $6,117.14 on INT and BRAND.
2. Set Management fee to 15% of that spend (~$917.57).
3. Replace impressions, clicks, Meta purchases, orders, new customers, revenue (and derived CPM, CTR, CPAs, AOV) with the daily rollup for 16–22 Nov.
4. Leave Brand Balance unchanged; verify the balance chain still closes.
5. Recalculate TOTAL rows (spend, fee, and performance sums).
6. Recalculate INT `Our profit` for that week (fee − Our costs).

### Impact
- **Internal:** Week 47 performance and fee income corrected upward; profit for that week changes; YTD spend/fee totals rise.
- **Brand:** Nordwell Week 47 spend, fee, and results will show the missing day; published under-reporting is corrected.
- **Balance:** no change to the balance number if it already used the full week (confirm after fee correction that fee column matches what was deducted — if historical balance used full fee but fee cell was wrong, only the fee/performance cells change unless a deeper ledger rebuild is required).

---

## Issue 3 — Lumera INT TOTAL spend understates the weeks

### Issue
On `INT - Lumera weekly`, the **TOTAL** row Total Spend is **$44,907.46**, but the Week 37–49 rows sum to **$54,025.66**.

### Evidence
`BRAND - Lumera weekly` TOTAL Total Spend is **$54,025.66**, matching the sum of weekly rows. Impressions (and other delivery totals) match between INT and BRAND TOTAL; only INT’s spend total is out of line. Ledger check `top-ups − spend − fees` using the week rows closes to the latest balance (~$2,370.49); the INT TOTAL spend figure is the outlier.

### Decision
Week rows and BRAND TOTAL are truth. INT TOTAL spend (and any dependent TOTAL money fields that were tied to the bad range) should match the sum of the week rows.

### Fix
Cleaning scripts will rebuild the `INT - Lumera weekly` TOTAL row from the week rows (same approach as other brands): sum spend, fees, delivery, conversions; recompute blended CPM/CTR/CPA/AOV; keep top-up total as sum of top-ups.

### Impact
- **Internal only** for the TOTAL line (brand TOTAL already correct).
- Any internal dashboard or copy-paste that used INT TOTAL spend for Lumera was ~$9.1k too low.

---

## Issue 4 — Lumera Weeks 39 and 41 missing CPM / CPA on INT

### Issue
On `INT - Lumera weekly`:
- **Week 39** (21/09/2026–27/09/2026): CPM, CPA (all orders), CPA (new customers) blank.
- **Week 41** (05/10/2026–11/10/2026): same three fields blank.

Orders, new customers, revenue, and spend are present on those rows.  
`BRAND - Lumera weekly` has the metrics filled for both weeks (e.g. Week 39 CPM $32.46, CPA all $37.95, CPA new $50.19).

### Evidence
Derived values from INT’s own spend/impressions/orders/new customers match the BRAND cells. This is missing calculation/copy on INT, not missing underlying activity.

### Decision
Recompute from the row’s spend and volume fields (equivalent to adopting BRAND’s filled values).

### Fix
Cleaning scripts will fill INT Week 39 and Week 41:
- CPM = spend / impressions × 1000  
- CPA (all) = spend / orders  
- CPA (new) = spend / new customers  

### Impact
- **Internal** INT completeness and any INT-only CPA/CPM views.
- **Brand** unchanged.

---

## Issue 5 — Mixed date formats across tabs

### Issue
Date serials are written in two conventions:
- `Brands`, `INT/BRAND - Nordwell`, `INT/BRAND - Lumera`, daily tabs: **DD/MM/YYYY** (e.g. Week 37 starts `07/09/2026` = 7 September).
- `INT - Peak weekly` and `BRAND - Peak weekly`: **MM/DD/YYYY** (e.g. Week 37 starts `09/07/2026` = 7 September).

### Evidence
Same calendar weeks align only if Peak’s first number is the month. Brands “Live since” `07/09/2026` matches Nordwell/Lumera Week 37 start under DD/MM, not under US MM/DD.

### Decision
Normalize all dates to one canonical form for cleaning and for the future system (prefer **ISO `YYYY-MM-DD`** in data; display can stay locale-specific). Until then, parsers must treat Peak weekly tabs as MM/DD and everything else as DD/MM.

### Fix
Cleaning scripts will:
1. Parse each tab with the correct input format.
2. Rewrite Peak weekly start/end dates (and any other Peak date cells) into the same format as the other brand tabs, or into ISO.
3. Document the rule in code so imports do not swap day/month.

### Impact
- Anyone reading Peak next to Nordwell/Lumera without noticing the format.
- Any automated import that assumes one format for the whole workbook (wrong Peak week boundaries or failed parses).

---

## Issue 6 — Peak negative brand balance while notes say “don’t tell the brand”

### Issue
`INT - Peak weekly` and `BRAND - Peak weekly`:
- Week 48 Brand Balance **−$861.42**
- Week 49 Brand Balance **−$4,477.00**

`Brands` internal notes for Peak & Pine Coffee say the account asked for a top-up (12 Nov), no answer yet, **keep spending on credit**, and **do not mention to the brand** that they are spending on credit.

### Evidence
Balance chain from top-ups − spend − 15% fees closes exactly to those negatives. This is consistent ledger math, not a typo. The contradiction is process: the note says hide credit spending, but the BRAND tab shows the negative balance.

### Decision
Treat the **negative balances as financially true**. Do not “fix” them to zero in cleaning. Flag the Brands-note vs BRAND-tab conflict as a process/product rule for the system (what the brand portal is allowed to show), not as a numeric correction in the spreadsheet clean.

### Fix
Cleaning scripts will:
1. Leave Peak balances as-is after validating the chain.
2. Emit a **high** flag for negative balance (act today), plus policy conflict when notes say not to mention credit.
3. Optionally surface “unfunded spend / credit” as an explicit field rather than only a negative balance.

### Impact
- **Brand:** already sees negatives on BRAND Peak if that tab is what they receive.
- **Internal:** credit exposure and top-up urgency; AM/management policy vs report content.
- **Product:** need an explicit rule for brand-visible balance when below zero.

---

## Issue 7 — Peak CPA (new customers) above $40 target for most weeks

### Issue
`Brands` Target CPA (new customer) for Peak & Pine Coffee = **$40**.  
On Peak weekly tabs, CPA (new customers) is under target only in Weeks 37–38; from **Week 39 onward every week is over target**, rising to **$64.17 (W48)** and **$69.87 (W49)**, while weekly spend was scaled up. Internal comments note budget raised and top-up chased.

### Evidence
CPA (new) ≈ spend ÷ new customers on each row; figures are internally consistent. AOV stays ~$33–$35, so CPA above ~$40 is structurally weak unit economics on new customers.

### Decision
Not a spreadsheet corruption issue — treat as a **performance / ops alert**, not a value overwrite. Targets on `Brands` remain the benchmark.

### Fix
Cleaning scripts will not change CPA numbers. Priority for recent weeks (last 3):
- **high** if CPA &gt; target by more than 20%
- **medium** if CPA is over target but ≤20%
- **info** if recent blended CPA is well under target (≥10% under)

### Impact
- **Account team / management:** Peak efficiency and credit risk together.
- **Brand reporting:** honesty about CPA vs target (no silent “fix”).
- **Future system:** alerting and guardrails when scaling into credit.

---

## Issue 8 — Lumera Week 45 Meta purchases with zero store orders

### Issue
On both `INT - Lumera weekly` and `BRAND - Lumera weekly`, Week 45 (02/11/2026–08/11/2026):
- Meta Purchases **137**
- Orders **0**, New Customers **0**, Revenue **$0.00**
- CPA fields blank; fee still charged on spend ($4,555.18 → fee $683.28)

Internal comment: brand moved to a new checkout page that week.

### Evidence
`Daily - Lumera` for that week also sums to 0 orders / 0 revenue while Meta purchases and spend continue. Numbers are consistent across INT, BRAND, and Daily — tracking break, not a mistyped weekly cell.

### Decision
Keep the zeros. Do not invent orders from Meta purchases. Treat as a known attribution/checkout outage week; fee-on-spend remains valid under current business rules unless the business later decides otherwise.

### Fix
Cleaning scripts will leave values as-is, **flag** weeks where Meta purchases > 0 and orders = 0 (or revenue = 0) for QA, and **label the week row** in `weeks.json` with `dataQuality: "tracking_break"` and `excludeFromCpa: true` so app CPA rollups skip it. Preserve the internal comment on INT.

### Impact
- **Brand / internal:** Week 45 looks like zero efficiency despite spend; CPA blank.
- **Interpretation:** do not average that week into “normal” CPA without excluding tracking-outage weeks.
- **Product:** optional “data quality / tracking break” marker on weeks.

---

## Issue 9 — Peak has no daily campaign tab

### Issue
Workbook has `Daily - Nordwell` and `Daily - Lumera` only. There is **no `Daily - Peak`** tab, so Peak weekly rows cannot be cross-checked the same way Issues 1–2 were.

### Evidence
Sheet list: Brands; INT/BRAND Nordwell; Daily Nordwell; INT/BRAND Lumera; Daily Lumera; INT/BRAND Peak — stop.

### Decision
Accept Peak weekly as the only Peak performance grain in this file. Do not fabricate daily rows. Call out missing daily as a coverage gap, especially given Peak’s credit + CPA issues.

### Fix
Cleaning scripts will skip daily↔weekly reconciliation for Peak and **report** “no daily source.” Future pipeline should require daily (or API) pulls for all live brands.

### Impact
- **Data QA:** weaker assurance on Peak than on Nordwell/Lumera.
- **Ops:** harder to diagnose which campaign drove Peak’s CPA rise or Week 49 partial week composition.

---

## Summary

| # | Brand | Severity | Type | Cleaning action |
|---|---|---|---|---|
| 1 | Nordwell | High | Duplicate / conflicting conversions | Keep Row A; sync BRAND; fix totals |
| 2 | Nordwell | High | Partial week vs full balance | Restore full week from daily; keep balance |
| 3 | Lumera | Medium | Bad INT TOTAL | Rebuild TOTAL from rows |
| 4 | Lumera | Low | Blank derived metrics on INT | Recompute CPM/CPAs |
| 5 | All / Peak | Medium | Date format inconsistency | Normalize parsing/output |
| 6 | Peak | High (ops) | Negative balance vs “don’t tell brand” | Keep numbers; flag policy conflict |
| 7 | Peak | High (ops) | CPA over target | Flag only |
| 8 | Lumera | Medium (ops) | Tracking break week | Keep zeros; flag |
| 9 | Peak | Medium | Missing daily tab | No numeric fix; report gap |

---

## Balance model (reference)

For each brand week:

`closing brand balance = previous closing balance + top-up − ad spend − (management fee % × ad spend)`

Management fee in this workbook is **15% of Total Spend** for all three brands. Fee and spend both draw down the prepaid balance. INT-only: `Our profit ≈ Management fee − Our costs`.
