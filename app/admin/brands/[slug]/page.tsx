import Link from "next/link";
import { notFound } from "next/navigation";

import { AppHeader } from "@/components/AppHeader";
import { Sparkline } from "@/components/Sparkline";
import { StatusPill, severityTone } from "@/components/StatusPill";
import { flagHeadline } from "@/lib/flagCopy";
import { severityRank } from "@/lib/flags";
import { money, moneyExact, number, pct } from "@/lib/format";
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
  const newestFirst = [...weeks].sort((a, b) => b.week - a.week).slice(0, 10);
  const daily = getDaily(slug);
  const flags = [...getFlags(slug)].sort(
    (a, b) => severityRank(a.severity) - severityRank(b.severity),
  );
  const latest = latestWeek(weeks);
  const blended = blendedCpaNewCustomers(weeks);
  const target = brand.targetCpaNewCustomer;
  const overTarget = blended != null && target != null && blended > target;
  const wellUnder =
    blended != null && target != null && blended <= target * 0.9;
  const negative = (latest?.brandBalance ?? 0) < 0;
  const profit = totalProfit(weeks);

  let bannerClass = "ok";
  let bannerText = `${brand.name} is in good shape.`;
  if (flags.some((f) => f.severity === "high") || negative) {
    bannerClass = "danger";
    bannerText = "Needs action today — see flags below.";
  } else if (flags.some((f) => f.severity === "medium") || overTarget) {
    bannerClass = "warn";
    bannerText = "Worth a check soon — CPA or tracking needs eyes.";
  } else if (wellUnder) {
    bannerClass = "info";
    bannerText = "Efficiency is strong — candidate to scale.";
  }

  return (
    <main className="shell">
      <AppHeader
        title={brand.name}
        subtitle={`${brand.vertical} · ${brand.accountManager} · fee ${pct(brand.managementFeeRate)}`}
        backHref="/admin"
        backLabel="← All brands"
      />

      <div className={`status-banner ${bannerClass}`}>{bannerText}</div>

      <section className="hero-strip card">
        <div className="grid grid-3">
          <div className={`metric-chip ${negative ? "danger" : "ok"}`}>
            <span className="label">Brand balance</span>
            <div className={`value ${negative ? "value-danger" : "value-ok"}`}>
              {moneyExact(latest?.brandBalance)}
            </div>
            <div className="hint">Week {latest?.week}</div>
          </div>
          <div
            className={`metric-chip ${
              overTarget ? "danger" : wellUnder ? "info" : "ok"
            }`}
          >
            <span className="label">CPA / new customer</span>
            <div
              className={`value ${
                overTarget
                  ? "value-danger"
                  : wellUnder
                    ? "value-info"
                    : "value-ok"
              }`}
            >
              {moneyExact(blended)}
            </div>
            <div className="hint">Target {money(target)}</div>
          </div>
          <div className={`metric-chip ${profit < 0 ? "danger" : "ok"}`}>
            <span className="label">Your profit</span>
            <div className={`value ${profit < 0 ? "value-danger" : "value-ok"}`}>
              {moneyExact(profit)}
            </div>
            <div className="hint">
              Fees {moneyExact(totalFee(weeks))} · spend {money(totalSpend(weeks))}
            </div>
          </div>
        </div>

        <div
          className="stat-row"
          style={{
            marginTop: "1rem",
            paddingTop: "0.9rem",
            borderTop: "1px solid var(--line)",
          }}
        >
          <Sparkline
            values={ordered.map((w) => w.cpaNewCustomers ?? 0)}
            width={180}
            height={42}
            stroke={overTarget ? "var(--danger)" : "var(--accent)"}
            fill={overTarget ? "var(--danger-soft)" : "var(--accent-soft)"}
          />
          <div className="muted" style={{ fontSize: "0.88rem", textAlign: "right" }}>
            {number(totalNewCustomers(weeks))} new customers
          </div>
        </div>
      </section>

      <div className="stack-gap">
        {brand.internalNotes ? (
          <section className="card note-banner">
            <strong>Internal note</strong>
            <p className="muted" style={{ margin: "0.35rem 0 0" }}>
              {brand.internalNotes}
            </p>
          </section>
        ) : null}

        {flags.length ? (
          <section className="card">
            <h2 className="section-title">Flags</h2>
            <div className="attention-list">
              {flags.map((flag) => (
                <div key={flag.id} className={`attention-item ${flag.severity}`}>
                  <div>
                    <div className="title">
                      <StatusPill tone={severityTone(flag.severity)}>
                        {flag.severity}
                      </StatusPill>{" "}
                      {flagHeadline(flag)}
                    </div>
                    <div className="meta">{flag.message}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className="card">
          <div className="panel-head">
            <div>
              <h2 className="section-title">Weekly snapshot</h2>
              <p className="section-kicker">Last 10 weeks · key numbers only</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Week</th>
                  <th>Spend</th>
                  <th>Balance</th>
                  <th>New</th>
                  <th>CPA</th>
                  <th>Profit</th>
                </tr>
              </thead>
              <tbody>
                {newestFirst.map((w) => {
                  const partial = isPartialWeek(
                    w.startDate,
                    w.endDate,
                    meta.dataThrough,
                  );
                  const weekOver =
                    !w.excludeFromCpa &&
                    w.cpaNewCustomers != null &&
                    target != null &&
                    w.cpaNewCustomers > target;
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
                      </td>
                      <td>{moneyExact(w.spend)}</td>
                      <td
                        className={
                          (w.brandBalance ?? 0) < 0
                            ? "value-danger"
                            : "value-ok"
                        }
                      >
                        {moneyExact(w.brandBalance)}
                      </td>
                      <td>{number(w.newCustomers)}</td>
                      <td className={weekOver ? "value-danger" : "value-ok"}>
                        {w.excludeFromCpa
                          ? "—"
                          : moneyExact(w.cpaNewCustomers)}
                      </td>
                      <td
                        className={
                          (w.ourProfit ?? 0) < 0 ? "value-danger" : "value-ok"
                        }
                      >
                        {moneyExact(w.ourProfit)}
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
                <h2 className="section-title">Recent daily</h2>
                <p className="section-kicker">Latest campaign days</p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Campaign</th>
                    <th>Spend</th>
                    <th>New</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {[...daily]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .slice(0, 12)
                    .map((d) => (
                      <tr key={`${d.date}-${d.campaign}`}>
                        <td>{d.date}</td>
                        <td>{d.campaign}</td>
                        <td>{moneyExact(d.spend)}</td>
                        <td>{number(d.newCustomers)}</td>
                        <td className="value-ok">{moneyExact(d.revenue)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="card">
            <p className="muted" style={{ margin: 0 }}>
              No daily campaign export for this brand.
            </p>
          </section>
        )}

        <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
          Need the full ledger?{" "}
          <Link href={`/api/admin/brands/${slug}`}>Open JSON API</Link>
        </p>
      </div>
    </main>
  );
}
