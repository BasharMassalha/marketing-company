import Link from "next/link";

import { AppHeader } from "@/components/AppHeader";
import { Sparkline } from "@/components/Sparkline";
import { StatusPill } from "@/components/StatusPill";
import { getSession } from "@/lib/auth";
import { flagTypeLabel, money, moneyExact } from "@/lib/format";
import { getBrands, getFlags, getMeta, getWeeks } from "@/lib/data";
import {
  blendedCpaNewCustomers,
  chronological,
  latestWeek,
  totalFee,
  totalProfit,
  totalSpend,
} from "@/lib/metrics";

export default async function AdminPage() {
  const session = await getSession();
  const brands = getBrands();
  const flags = getFlags();
  const meta = getMeta();

  const portfolio = brands.map((brand) => {
    const weeks = getWeeks(brand.slug);
    const ordered = chronological(weeks);
    const latest = latestWeek(weeks);
    const blendedCpaNew = blendedCpaNewCustomers(weeks);
    const overTarget =
      blendedCpaNew != null &&
      brand.targetCpaNewCustomer != null &&
      blendedCpaNew > brand.targetCpaNewCustomer;
    const negative = (latest?.brandBalance ?? 0) < 0;
    const brandFlags = flags.filter((f) => f.brand === brand.slug);
    const highFlags = brandFlags.filter((f) => f.severity === "high").length;

    let statusTone: "ok" | "warn" | "danger" = "ok";
    let statusLabel = "Healthy";
    if (negative || highFlags > 0) {
      statusTone = "danger";
      statusLabel = negative ? "On credit" : "Needs action";
    } else if (overTarget || brandFlags.length > 0) {
      statusTone = "warn";
      statusLabel = overTarget ? "CPA high" : "Watch";
    }

    return {
      brand,
      latest,
      blendedCpaNew,
      overTarget,
      negative,
      totalSpend: totalSpend(weeks),
      agencyProfit: totalProfit(weeks),
      agencyFee: totalFee(weeks),
      flagCount: brandFlags.length,
      statusTone,
      statusLabel,
      cpaSeries: ordered.map((w) => w.cpaNewCustomers ?? 0),
      spendSeries: ordered.map((w) => w.spend),
    };
  });

  const attention = [...flags].sort((a, b) => {
    const rank = (s: string) => (s === "high" ? 0 : s === "medium" ? 1 : 2);
    return rank(a.severity) - rank(b.severity);
  });

  const portfolioSpend = portfolio.reduce((s, p) => s + p.totalSpend, 0);
  const portfolioProfit = portfolio.reduce((s, p) => s + p.agencyProfit, 0);
  const highCount = attention.filter((f) => f.severity === "high").length;

  return (
    <main className="shell">
      <AppHeader
        title="Campaign Desk"
        subtitle={`Admin · ${session?.username} · as of ${meta.asOf} · data through ${meta.dataThrough}`}
      />

      <section className="hero-strip card">
        <div className="panel-head">
          <div>
            <h1 className="section-title">Portfolio pulse</h1>
            <p className="muted" style={{ margin: 0 }}>
              What matters this week across prepaid Meta accounts.
            </p>
          </div>
          <StatusPill tone={highCount ? "danger" : "ok"}>
            {highCount ? `${highCount} high-priority` : "No high-priority flags"}
          </StatusPill>
        </div>
        <div className="grid grid-3">
          <div className="stat-block">
            <span className="label">YTD media spend</span>
            <div className="value">{money(portfolioSpend)}</div>
          </div>
          <div className="stat-block">
            <span className="label">Agency profit (fees − costs)</span>
            <div
              className={`value ${portfolioProfit < 0 ? "value-danger" : "value-ok"}`}
            >
              {moneyExact(portfolioProfit)}
            </div>
          </div>
          <div className="stat-block">
            <span className="label">Open attention items</span>
            <div className="value">{attention.length}</div>
          </div>
        </div>
      </section>

      <section className="stack-gap" style={{ marginBottom: "1.5rem" }}>
        <div className="panel-head" style={{ marginBottom: 0 }}>
          <h2 className="section-title">Brands</h2>
          <span className="muted">{portfolio.length} live</span>
        </div>
        <div className="grid grid-3">
          {portfolio.map((row) => (
            <Link
              key={row.brand.slug}
              href={`/admin/brands/${row.brand.slug}`}
              className="card card-link"
            >
              <div className="stat-row" style={{ marginBottom: "0.85rem" }}>
                <div>
                  <strong style={{ fontSize: "1.05rem" }}>{row.brand.name}</strong>
                  <div className="muted" style={{ fontSize: "0.85rem" }}>
                    {row.brand.vertical} · AM {row.brand.accountManager}
                  </div>
                </div>
                <StatusPill tone={row.statusTone}>{row.statusLabel}</StatusPill>
              </div>

              <div className="stat-row" style={{ marginBottom: "0.75rem" }}>
                <div className="stat-block">
                  <span className="label">Balance</span>
                  <div
                    className={`value sm ${row.negative ? "value-danger" : ""}`}
                  >
                    {moneyExact(row.latest?.brandBalance)}
                  </div>
                </div>
                <div className="stat-block" style={{ textAlign: "right" }}>
                  <span className="label">Blended CPA new</span>
                  <div
                    className={`value sm ${row.overTarget ? "value-danger" : ""}`}
                  >
                    {row.blendedCpaNew != null
                      ? moneyExact(row.blendedCpaNew)
                      : "—"}
                  </div>
                  <div className="muted" style={{ fontSize: "0.78rem" }}>
                    target {money(row.brand.targetCpaNewCustomer)}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-end",
                  gap: "0.75rem",
                }}
              >
                <div>
                  <div className="muted" style={{ fontSize: "0.78rem" }}>
                    CPA trend
                  </div>
                  <Sparkline
                    values={row.cpaSeries}
                    stroke={row.overTarget ? "var(--danger)" : "var(--accent)"}
                    fill={row.overTarget ? "var(--danger-soft)" : "var(--accent-soft)"}
                  />
                </div>
                <div className="muted" style={{ fontSize: "0.82rem", textAlign: "right" }}>
                  <div>Spend {money(row.totalSpend)}</div>
                  <div>
                    Profit{" "}
                    <span
                      className={
                        row.agencyProfit < 0 ? "value-danger" : "value-ok"
                      }
                    >
                      {moneyExact(row.agencyProfit)}
                    </span>
                  </div>
                  {row.flagCount ? (
                    <div>{row.flagCount} flags</div>
                  ) : null}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="panel-head">
          <div>
            <h2 className="section-title">Needs attention</h2>
            <p className="muted" style={{ margin: 0 }}>
              Staff-only signals from cleaned data — credit, CPA, tracking, coverage.
            </p>
          </div>
        </div>
        <div className="attention-list">
          {attention.map((flag, index) => (
            <div
              key={flag.id}
              className="attention-item"
              style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
            >
              <StatusPill
                tone={flag.severity === "high" ? "danger" : "warn"}
              >
                {flag.severity}
              </StatusPill>
              <div>
                <div>
                  <strong>{flagTypeLabel(flag.type)}</strong>
                  {" · "}
                  <Link href={`/admin/brands/${flag.brand}`}>
                    {brands.find((b) => b.slug === flag.brand)?.name ?? flag.brand}
                  </Link>
                  {flag.week != null ? ` · W${flag.week}` : null}
                </div>
                <div className="meta">{flag.message}</div>
              </div>
              <Link
                href={`/admin/brands/${flag.brand}`}
                className="muted"
                style={{ fontSize: "0.85rem" }}
              >
                Open →
              </Link>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
