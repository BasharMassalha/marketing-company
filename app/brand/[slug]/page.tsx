import { notFound } from "next/navigation";

import { AppHeader } from "@/components/AppHeader";
import { Sparkline } from "@/components/Sparkline";
import { StatusPill } from "@/components/StatusPill";
import {
  assertCanAccessBrand,
  toBrandSafeBrand,
  toBrandSafeDaily,
  toBrandSafeWeeks,
} from "@/lib/access";
import { getSession } from "@/lib/auth";
import { money, moneyExact, number, pct } from "@/lib/format";
import { getBrand, getDaily, getMeta, getWeeks } from "@/lib/data";
import {
  blendedCpaNewCustomers,
  chronological,
  isPartialWeek,
  latestWeek,
  totalNewCustomers,
  totalSpend,
} from "@/lib/metrics";

type Params = { params: Promise<{ slug: string }> };

export default async function BrandPage({ params }: Params) {
  const session = await getSession();
  if (!session) notFound();

  const { slug } = await params;
  try {
    assertCanAccessBrand(session, slug);
  } catch {
    notFound();
  }

  const rawBrand = getBrand(slug);
  if (!rawBrand) notFound();

  const meta = getMeta();
  const brand = toBrandSafeBrand(rawBrand);
  const weeks = toBrandSafeWeeks(getWeeks(slug));
  const ordered = chronological(weeks);
  const newestFirst = [...weeks].sort((a, b) => b.week - a.week).slice(0, 8);
  const daily = toBrandSafeDaily(getDaily(slug));
  const latest = latestWeek(weeks);
  const blended = blendedCpaNewCustomers(weeks);
  const target = brand.targetCpaNewCustomer;
  const overTarget = blended != null && target != null && blended > target;
  const wellUnder =
    blended != null && target != null && blended <= target * 0.9;
  const negative = (latest?.brandBalance ?? 0) < 0;
  const cpaDelta =
    blended != null && target != null
      ? Math.round(((blended - target) / target) * 100)
      : null;

  const farOverTarget = overTarget && cpaDelta != null && cpaDelta > 20;
  const balanceAmount = moneyExact(latest?.brandBalance);
  const parts: string[] = [];

  if (negative) {
    parts.push(
      `Your prepaid balance is negative (${balanceAmount}) — ads are running on credit. Please top up.`,
    );
  }
  if (overTarget && cpaDelta != null) {
    parts.push(
      farOverTarget
        ? `Cost per new customer is about ${cpaDelta}% above your $${target} target.`
        : `Cost per new customer is a bit above your $${target} target (about ${cpaDelta}% over).`,
    );
  }

  let bannerClass = "ok";
  let bannerText = "You’re on track versus your target CPA.";
  if (parts.length) {
    bannerClass = negative || farOverTarget ? "danger" : "warn";
    bannerText = parts.join(" ");
  } else if (wellUnder) {
    bannerClass = "info";
    bannerText = `Nice work — CPA is about ${Math.abs(cpaDelta ?? 0)}% under your $${target} target.`;
  }

  return (
    <main className="shell shell-narrow">
      <AppHeader
        title={brand.name}
        subtitle={`Your Meta results · through ${meta.dataThrough}`}
      />

      <div className={`status-banner ${bannerClass}`}>{bannerText}</div>

      <section className="hero-strip card">
        <div className="grid grid-2">
          <div className={`metric-chip ${negative ? "danger" : "ok"}`}>
            <span className="label">
              {negative ? "Budget balance (on credit)" : "Money left in your budget"}
            </span>
            <div className={`value ${negative ? "value-danger" : "value-ok"}`}>
              {moneyExact(latest?.brandBalance)}
            </div>
            <div className="hint">
              {negative
                ? "Top up to clear the credit balance"
                : `Fee is ${pct(brand.managementFeeRate)} of what we spend on ads`}
            </div>
          </div>
          <div
            className={`metric-chip ${
              overTarget ? "danger" : wellUnder ? "info" : "ok"
            }`}
          >
            <span className="label">What each new customer costs</span>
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
            <div className="hint">Your target is {money(target)}</div>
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
          <div>
            <div className="muted" style={{ fontSize: "0.78rem" }}>
              CPA over time
            </div>
            <Sparkline
              values={ordered.map((w) =>
                w.excludeFromCpa ? blended ?? 0 : w.cpaNewCustomers ?? 0,
              )}
              width={160}
              height={40}
              stroke={
                overTarget
                  ? "var(--danger)"
                  : wellUnder
                    ? "var(--info)"
                    : "var(--accent)"
              }
              fill={
                overTarget
                  ? "var(--danger-soft)"
                  : wellUnder
                    ? "var(--info-soft)"
                    : "var(--accent-soft)"
              }
            />
          </div>
          <div className="muted" style={{ textAlign: "right", fontSize: "0.9rem" }}>
            <div>
              Spent so far <strong>{money(totalSpend(weeks))}</strong>
            </div>
            <div>
              New customers <strong>{number(totalNewCustomers(weeks))}</strong>
            </div>
          </div>
        </div>
      </section>

      <div className="stack-gap">
        <section className="card">
          <div className="panel-head">
            <div>
              <h2 className="section-title">Recent weeks</h2>
              <p className="section-kicker">Latest 8 weeks only</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Week</th>
                  <th>Spent</th>
                  <th>Balance</th>
                  <th>New customers</th>
                  <th>CPA</th>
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
                            <StatusPill tone="neutral">live</StatusPill>
                          </>
                        ) : null}
                        {w.excludeFromCpa ? (
                          <>
                            {" "}
                            <StatusPill tone="warn">data gap</StatusPill>
                          </>
                        ) : null}
                      </td>
                      <td>{moneyExact(w.spend)}</td>
                      <td
                        className={
                          (w.brandBalance ?? 0) < 0 ? "value-danger" : "value-ok"
                        }
                      >
                        {moneyExact(w.brandBalance)}
                      </td>
                      <td>{number(w.newCustomers)}</td>
                      <td className={weekOver ? "value-danger" : "value-ok"}>
                        {w.excludeFromCpa ? "—" : moneyExact(w.cpaNewCustomers)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {weeks.some((w) => w.excludeFromCpa) ? (
            <p className="muted" style={{ marginBottom: 0, marginTop: "0.85rem" }}>
              “Data gap” weeks had ad clicks but store orders didn’t record
              (checkout change). We leave them out of your blended CPA.
            </p>
          ) : null}
        </section>

        {daily.length ? (
          <section className="card">
            <div className="panel-head">
              <div>
                <h2 className="section-title">Latest daily</h2>
                <p className="section-kicker">A quick peek at recent campaigns</p>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Campaign</th>
                    <th>Spent</th>
                    <th>New</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {[...daily]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .slice(0, 10)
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
        ) : null}
      </div>
    </main>
  );
}
