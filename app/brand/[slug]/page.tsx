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
  const newestFirst = [...weeks].sort((a, b) => b.week - a.week);
  const daily = toBrandSafeDaily(getDaily(slug));
  const latest = latestWeek(weeks);
  const blended = blendedCpaNewCustomers(weeks);
  const overTarget =
    blended != null &&
    brand.targetCpaNewCustomer != null &&
    blended > brand.targetCpaNewCustomer;
  const negative = (latest?.brandBalance ?? 0) < 0;

  return (
    <main className="shell shell-narrow">
      <AppHeader
        title={brand.name}
        subtitle={`Meta performance · through ${meta.dataThrough}`}
      />

      <section className="hero-strip card">
        <p className="muted" style={{ marginTop: 0, marginBottom: "0.35rem" }}>
          Your prepaid balance and customer efficiency
        </p>
        <div className="grid grid-2">
          <div className="stat-block">
            <span className="label">Available balance</span>
            <div className={`value ${negative ? "value-danger" : ""}`}>
              {moneyExact(latest?.brandBalance)}
            </div>
            <div className="muted" style={{ fontSize: "0.85rem" }}>
              Management fee {pct(brand.managementFeeRate)} of ad spend
            </div>
          </div>
          <div className="stat-block">
            <span className="label">Cost per new customer</span>
            <div className={`value ${overTarget ? "value-danger" : "value-ok"}`}>
              {moneyExact(blended)}
            </div>
            <div className="muted" style={{ fontSize: "0.85rem" }}>
              Target {money(brand.targetCpaNewCustomer)}
              {overTarget ? " · currently above target" : " · on track"}
            </div>
          </div>
        </div>

        <div
          className="stat-row"
          style={{
            marginTop: "1.15rem",
            paddingTop: "1rem",
            borderTop: "1px solid var(--line)",
          }}
        >
          <div>
            <div className="muted" style={{ fontSize: "0.78rem" }}>
              CPA trend
            </div>
            <Sparkline
              values={ordered.map((w) =>
                w.excludeFromCpa ? blended ?? 0 : w.cpaNewCustomers ?? 0,
              )}
              width={160}
              height={40}
              stroke={overTarget ? "var(--danger)" : "var(--accent)"}
              fill={overTarget ? "var(--danger-soft)" : "var(--accent-soft)"}
            />
          </div>
          <div className="muted" style={{ textAlign: "right", fontSize: "0.85rem" }}>
            <div>{money(totalSpend(weeks))} total spend</div>
            <div>{number(totalNewCustomers(weeks))} new customers</div>
          </div>
        </div>
      </section>

      <div className="stack-gap">
        <section className="card">
          <div className="panel-head">
            <h2 className="section-title">Weekly report</h2>
            <span className="muted">Same metrics your team reviews each week</span>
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
                  <th>Orders</th>
                  <th>New</th>
                  <th>Revenue</th>
                  <th>CPA new</th>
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
                            <StatusPill tone="neutral">in progress</StatusPill>
                          </>
                        ) : null}
                        {w.excludeFromCpa ? (
                          <>
                            {" "}
                            <StatusPill tone="warn">tracking gap</StatusPill>
                          </>
                        ) : null}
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
                      <td>{number(w.orders)}</td>
                      <td>{number(w.newCustomers)}</td>
                      <td>{moneyExact(w.revenue)}</td>
                      <td>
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
              Weeks marked tracking gap had Meta purchase signals but no store
              orders (e.g. checkout change). They are excluded from your blended
              CPA.
            </p>
          ) : null}
        </section>

        {daily.length ? (
          <section className="card">
            <div className="panel-head">
              <h2 className="section-title">Recent daily activity</h2>
              <span className="muted">Last two weeks of campaign days</span>
            </div>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Campaign</th>
                    <th>Spend</th>
                    <th>Orders</th>
                    <th>New customers</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {[...daily]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .slice(0, 14)
                    .map((d) => (
                      <tr key={`${d.date}-${d.campaign}`}>
                        <td>{d.date}</td>
                        <td>{d.campaign}</td>
                        <td>{moneyExact(d.spend)}</td>
                        <td>{number(d.orders)}</td>
                        <td>{number(d.newCustomers)}</td>
                        <td>{moneyExact(d.revenue)}</td>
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
