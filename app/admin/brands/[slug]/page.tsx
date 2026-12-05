import Link from "next/link";
import { notFound } from "next/navigation";

import { AppHeader } from "@/components/AppHeader";
import { Sparkline } from "@/components/Sparkline";
import { StatusPill } from "@/components/StatusPill";
import { flagTypeLabel, money, moneyExact, number, pct } from "@/lib/format";
import { getBrand, getDaily, getFlags, getMeta, getWeeks } from "@/lib/data";
import {
  blendedCpaNewCustomers,
  chronological,
  isPartialWeek,
  latestWeek,
  totalFee,
  totalNewCustomers,
  totalProfit,
  totalSpend,
} from "@/lib/metrics";

type Params = { params: Promise<{ slug: string }> };

export default async function AdminBrandPage({ params }: Params) {
  const { slug } = await params;
  const brand = getBrand(slug);
  if (!brand) notFound();

  const meta = getMeta();
  const weeks = getWeeks(slug);
  const ordered = chronological(weeks);
  const newestFirst = [...weeks].sort((a, b) => b.week - a.week);
  const daily = getDaily(slug);
  const flags = getFlags(slug);
  const latest = latestWeek(weeks);
  const blended = blendedCpaNewCustomers(weeks);
  const overTarget =
    blended != null &&
    brand.targetCpaNewCustomer != null &&
    blended > brand.targetCpaNewCustomer;

  const campaigns = [...new Set(daily.map((d) => d.campaign))];

  return (
    <main className="shell">
      <AppHeader
        title={brand.name}
        subtitle={`Internal · ${brand.vertical} · AM ${brand.accountManager} · fee ${pct(brand.managementFeeRate)}`}
        backHref="/admin"
        backLabel="← Portfolio"
      />

      <section className="hero-strip card">
        <div className="grid grid-3">
          <div className="stat-block">
            <span className="label">Brand balance</span>
            <div
              className={`value ${(latest?.brandBalance ?? 0) < 0 ? "value-danger" : ""}`}
            >
              {moneyExact(latest?.brandBalance)}
            </div>
            <div className="muted" style={{ fontSize: "0.82rem" }}>
              Latest W{latest?.week}
              {latest &&
              isPartialWeek(latest.startDate, latest.endDate, meta.dataThrough)
                ? " · partial week"
                : ""}
            </div>
          </div>
          <div className="stat-block">
            <span className="label">Blended CPA (new)</span>
            <div className={`value ${overTarget ? "value-danger" : "value-ok"}`}>
              {moneyExact(blended)}
            </div>
            <div className="muted" style={{ fontSize: "0.82rem" }}>
              Target {money(brand.targetCpaNewCustomer)} · excludes tracking-break weeks
            </div>
          </div>
          <div className="stat-block">
            <span className="label">Agency P&amp;L</span>
            <div
              className={`value ${totalProfit(weeks) < 0 ? "value-danger" : "value-ok"}`}
            >
              {moneyExact(totalProfit(weeks))}
            </div>
            <div className="muted" style={{ fontSize: "0.82rem" }}>
              Fees {moneyExact(totalFee(weeks))} on {money(totalSpend(weeks))} spend
            </div>
          </div>
        </div>

        <div
          className="stat-row"
          style={{ marginTop: "1.1rem", paddingTop: "1rem", borderTop: "1px solid var(--line)" }}
        >
          <div>
            <div className="muted" style={{ fontSize: "0.78rem" }}>
              CPA by week
            </div>
            <Sparkline
              values={ordered.map((w) => w.cpaNewCustomers ?? 0)}
              width={180}
              height={42}
              stroke={overTarget ? "var(--danger)" : "var(--accent)"}
              fill={overTarget ? "var(--danger-soft)" : "var(--accent-soft)"}
            />
          </div>
          <div className="muted" style={{ fontSize: "0.85rem", textAlign: "right" }}>
            <div>{number(totalNewCustomers(weeks))} new customers (usable weeks)</div>
            <div>{flags.length} open flags · {brand.hasDaily ? "daily available" : "no daily tab"}</div>
          </div>
        </div>
      </section>

      <div className="stack-gap">
        {brand.internalNotes ? (
          <section className="card note-banner">
            <strong>Internal notes</strong>
            <p className="muted" style={{ margin: "0.35rem 0 0" }}>
              {brand.internalNotes}
            </p>
          </section>
        ) : null}

        {flags.length ? (
          <section className="card">
            <h2 className="section-title">Flags for this brand</h2>
            <div className="attention-list">
              {flags.map((flag) => (
                <div key={flag.id} className="attention-item">
                  <StatusPill tone={flag.severity === "high" ? "danger" : "warn"}>
                    {flag.severity}
                  </StatusPill>
                  <div>
                    <strong>{flagTypeLabel(flag.type)}</strong>
                    {flag.week != null ? ` · W${flag.week}` : ""}
                    <div className="meta">{flag.message}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className="card">
          <div className="panel-head">
            <h2 className="section-title">Weekly ledger</h2>
            <span className="muted">Spend, fee, balance, agency margin</span>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Week</th>
                  <th>Top-up</th>
                  <th>Spend</th>
                  <th>Fee</th>
                  <th>Balance</th>
                  <th>New</th>
                  <th>CPA new</th>
                  <th>Costs</th>
                  <th>Profit</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {newestFirst.map((w) => {
                  const partial = isPartialWeek(
                    w.startDate,
                    w.endDate,
                    meta.dataThrough,
                  );
                  return (
                    <tr key={w.week}>
                      <td>
                        W{w.week}
                        {partial ? (
                          <>
                            {" "}
                            <StatusPill tone="neutral">partial</StatusPill>
                          </>
                        ) : null}
                        {w.excludeFromCpa ? (
                          <>
                            {" "}
                            <StatusPill tone="warn">tracking</StatusPill>
                          </>
                        ) : null}
                        <div className="muted" style={{ fontSize: "0.75rem" }}>
                          {w.startDate} → {w.endDate}
                        </div>
                      </td>
                      <td>
                        {w.topUpReceived ? moneyExact(w.topUpReceived) : "—"}
                      </td>
                      <td>{moneyExact(w.spend)}</td>
                      <td>{moneyExact(w.managementFee)}</td>
                      <td
                        className={
                          (w.brandBalance ?? 0) < 0 ? "value-danger" : undefined
                        }
                      >
                        {moneyExact(w.brandBalance)}
                      </td>
                      <td>{number(w.newCustomers)}</td>
                      <td>
                        {w.excludeFromCpa ? "—" : moneyExact(w.cpaNewCustomers)}
                      </td>
                      <td>{moneyExact(w.ourCosts)}</td>
                      <td
                        className={
                          (w.ourProfit ?? 0) < 0 ? "value-danger" : "value-ok"
                        }
                      >
                        {moneyExact(w.ourProfit)}
                      </td>
                      <td style={{ whiteSpace: "normal", maxWidth: 180 }}>
                        <span className="muted" style={{ fontSize: "0.8rem" }}>
                          {w.internalComment || "—"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {daily.length ? (
          <section className="card">
            <div className="panel-head">
              <div>
                <h2 className="section-title">Daily by campaign</h2>
                <p className="muted" style={{ margin: 0 }}>
                  {campaigns.join(" · ")}
                </p>
              </div>
              <span className="muted">{daily.length} rows</span>
            </div>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Campaign</th>
                    <th>Spend</th>
                    <th>Purchases</th>
                    <th>Orders</th>
                    <th>New</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {[...daily]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .slice(0, 21)
                    .map((d) => (
                      <tr key={`${d.date}-${d.campaign}`}>
                        <td>{d.date}</td>
                        <td>{d.campaign}</td>
                        <td>{moneyExact(d.spend)}</td>
                        <td>{number(d.metaPurchases)}</td>
                        <td>{number(d.orders)}</td>
                        <td>{number(d.newCustomers)}</td>
                        <td>{moneyExact(d.revenue)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {daily.length > 21 ? (
              <p className="muted" style={{ marginBottom: 0 }}>
                Showing latest 21 of {daily.length}.{" "}
                <Link href={`/api/admin/brands/${slug}`}>Full JSON via API</Link>
              </p>
            ) : null}
          </section>
        ) : (
          <section className="card">
            <h2 className="section-title">Daily</h2>
            <p className="muted" style={{ margin: 0 }}>
              No daily campaign export for this brand — weekly only.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
