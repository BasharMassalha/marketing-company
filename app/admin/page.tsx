import Link from "next/link";

import { AppHeader } from "@/components/AppHeader";
import { Sparkline } from "@/components/Sparkline";
import { StatusPill, severityTone } from "@/components/StatusPill";
import { getSession } from "@/lib/auth";
import { flagHeadline, severityActionLabel } from "@/lib/flagCopy";
import { severityRank } from "@/lib/flags";
import { money, moneyExact } from "@/lib/format";
import { getBrands, getFlags, getMeta, getWeeks } from "@/lib/data";
import {
  blendedCpaNewCustomers,
  chronological,
  latestWeek,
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
    const target = brand.targetCpaNewCustomer;
    const overTarget =
      blendedCpaNew != null && target != null && blendedCpaNew > target;
    const wellUnder =
      blendedCpaNew != null &&
      target != null &&
      blendedCpaNew <= target * 0.9;
    const negative = (latest?.brandBalance ?? 0) < 0;
    const brandFlags = flags.filter((f) => f.brand === brand.slug);
    const highFlags = brandFlags.filter((f) => f.severity === "high").length;
    const mediumFlags = brandFlags.filter((f) => f.severity === "medium").length;

    let statusTone: "ok" | "warn" | "danger" | "info" = "ok";
    let statusLabel = "Looking good";
    let cardTone = "card-tone-ok";
    if (negative || highFlags > 0) {
      statusTone = "danger";
      statusLabel = negative ? "On credit" : "Act today";
      cardTone = "card-tone-danger";
    } else if (overTarget || mediumFlags > 0) {
      statusTone = "warn";
      statusLabel = overTarget ? "CPA high" : "Check soon";
      cardTone = "card-tone-warn";
    } else if (wellUnder) {
      statusTone = "info";
      statusLabel = "Strong CPA";
      cardTone = "card-tone-info";
    }

    const cpaDelta =
      blendedCpaNew != null && target != null
        ? Math.round(((blendedCpaNew - target) / target) * 100)
        : null;

    return {
      brand,
      latest,
      blendedCpaNew,
      overTarget,
      wellUnder,
      negative,
      cpaDelta,
      totalSpend: totalSpend(weeks),
      agencyProfit: totalProfit(weeks),
      highFlags,
      statusTone,
      statusLabel,
      cardTone,
      cpaSeries: ordered.map((w) => w.cpaNewCustomers ?? 0),
    };
  });

  const attention = [...flags].sort(
    (a, b) => severityRank(a.severity) - severityRank(b.severity),
  );
  const high = attention.filter((f) => f.severity === "high");
  const medium = attention.filter((f) => f.severity === "medium");
  const info = attention.filter((f) => f.severity === "info");

  const portfolioSpend = portfolio.reduce((s, p) => s + p.totalSpend, 0);
  const portfolioProfit = portfolio.reduce((s, p) => s + p.agencyProfit, 0);

  function AttentionGroup({
    id,
    title,
    items,
    severity,
  }: {
    id: string;
    title: string;
    items: typeof attention;
    severity: "high" | "medium" | "info";
  }) {
    if (!items.length) return null;
    return (
      <div id={id} className="attention-anchor">
        <div className="attention-group-title">
          <StatusPill tone={severityTone(severity)}>{title}</StatusPill>
          <span className="muted">{items.length}</span>
        </div>
        <div className="attention-list">
          {items.map((flag, index) => (
            <div
              key={flag.id}
              className={`attention-item ${severity}`}
              style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
            >
              <div>
                <div className="title">{flagHeadline(flag)}</div>
                <div className="meta">
                  {brands.find((b) => b.slug === flag.brand)?.name ?? flag.brand}
                  {flag.week != null ? ` · Week ${flag.week}` : ""}
                  {" — "}
                  {flag.message}
                </div>
              </div>
              <Link href={`/admin/brands/${flag.brand}`} className="open-link">
                Open →
              </Link>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <main className="shell">
      <AppHeader
        title="Campaign Desk"
        subtitle={`Hi ${session?.username} · data through ${meta.dataThrough}`}
      />

      <section className="hero-strip card card-tone-neutral">
        <h1 className="section-title">
          {high.length
            ? "A few things need you today"
            : medium.length
              ? "Nothing urgent — a few checks soon"
              : "Portfolio looks calm"}
        </h1>
        <p className="section-kicker">
          Prepaid Meta accounts at a glance. Red = act today, amber = check soon,
          blue = good news.
        </p>

        <div className="pulse-bar">
          <a
            href={high.length ? "#act-today" : undefined}
            className={`pulse-tile high${high.length ? " is-clickable" : " is-disabled"}`}
            aria-disabled={!high.length}
          >
            <div className="count">{high.length}</div>
            <div className="caption">Act today</div>
          </a>
          <a
            href={medium.length ? "#check-soon" : undefined}
            className={`pulse-tile medium${medium.length ? " is-clickable" : " is-disabled"}`}
            aria-disabled={!medium.length}
          >
            <div className="count">{medium.length}</div>
            <div className="caption">Check soon</div>
          </a>
          <a
            href={info.length ? "#good-to-know" : undefined}
            className={`pulse-tile info${info.length ? " is-clickable" : " is-disabled"}`}
            aria-disabled={!info.length}
          >
            <div className="count">{info.length}</div>
            <div className="caption">Good to know</div>
          </a>
        </div>

        <div
          className="stat-row"
          style={{ marginTop: "1rem", paddingTop: "0.85rem", borderTop: "1px solid var(--line)" }}
        >
          <div className="stat-block">
            <span className="label">Media spend so far</span>
            <div className="value sm">{money(portfolioSpend)}</div>
          </div>
          <div className="stat-block">
            <span className="label">Your profit (fees − costs)</span>
            <div
              className={`value sm ${portfolioProfit < 0 ? "value-danger" : "value-ok"}`}
            >
              {moneyExact(portfolioProfit)}
            </div>
          </div>
        </div>
      </section>

      <section className="stack-gap" style={{ marginBottom: "1.5rem" }}>
        <div className="panel-head" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="section-title">Brands</h2>
            <p className="section-kicker">Color shows who needs you first</p>
          </div>
        </div>
        <div className="grid grid-3">
          {portfolio.map((row) => (
            <Link
              key={row.brand.slug}
              href={`/admin/brands/${row.brand.slug}`}
              className={`card card-link ${row.cardTone}`}
            >
              <div className="brand-card-top">
                <div>
                  <strong style={{ fontSize: "1.12rem" }}>{row.brand.name}</strong>
                  <div className="muted" style={{ fontSize: "0.85rem" }}>
                    {row.brand.accountManager} owns this
                  </div>
                </div>
                <StatusPill tone={row.statusTone}>{row.statusLabel}</StatusPill>
              </div>

              <div className="brand-card-metrics">
                <div
                  className={`metric-chip ${row.negative ? "danger" : "ok"}`}
                >
                  <span className="label">Balance left</span>
                  <div
                    className={`value sm ${row.negative ? "value-danger" : "value-ok"}`}
                  >
                    {moneyExact(row.latest?.brandBalance)}
                  </div>
                </div>
                <div
                  className={`metric-chip ${
                    row.overTarget ? "danger" : row.wellUnder ? "info" : "ok"
                  }`}
                >
                  <span className="label">Cost / new customer</span>
                  <div
                    className={`value sm ${
                      row.overTarget
                        ? "value-danger"
                        : row.wellUnder
                          ? "value-info"
                          : "value-ok"
                    }`}
                  >
                    {row.blendedCpaNew != null
                      ? moneyExact(row.blendedCpaNew)
                      : "—"}
                  </div>
                  <div className="hint">
                    Target {money(row.brand.targetCpaNewCustomer)}
                    {row.cpaDelta != null
                      ? row.cpaDelta > 0
                        ? ` · ${row.cpaDelta}% over`
                        : ` · ${Math.abs(row.cpaDelta)}% under`
                      : ""}
                  </div>
                </div>
              </div>

              <div className="stat-row">
                <Sparkline
                  values={row.cpaSeries}
                  stroke={
                    row.overTarget
                      ? "var(--danger)"
                      : row.wellUnder
                        ? "var(--info)"
                        : "var(--accent)"
                  }
                  fill={
                    row.overTarget
                      ? "var(--danger-soft)"
                      : row.wellUnder
                        ? "var(--info-soft)"
                        : "var(--accent-soft)"
                  }
                />
                <p className="plain-line muted" style={{ textAlign: "right" }}>
                  Profit{" "}
                  <strong
                    className={
                      row.agencyProfit < 0 ? "value-danger" : "value-ok"
                    }
                  >
                    {moneyExact(row.agencyProfit)}
                  </strong>
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="panel-head">
          <div>
            <h2 className="section-title">What needs attention</h2>
            <p className="section-kicker">
              Sorted so the urgent work is on top
            </p>
          </div>
        </div>
        <div className="attention-stack">
          <AttentionGroup
            id="act-today"
            title={severityActionLabel("high")}
            items={high}
            severity="high"
          />
          <AttentionGroup
            id="check-soon"
            title={severityActionLabel("medium")}
            items={medium}
            severity="medium"
          />
          <AttentionGroup
            id="good-to-know"
            title={severityActionLabel("info")}
            items={info}
            severity="info"
          />
          {!attention.length ? (
            <p className="muted" style={{ margin: 0 }}>
              Nothing flagged right now.
            </p>
          ) : null}
        </div>
      </section>
    </main>
  );
}
