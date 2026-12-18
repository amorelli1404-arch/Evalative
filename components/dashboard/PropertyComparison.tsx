"use client";

/**
 * components/dashboard/PropertyComparison.tsx
 *
 * Comparisons section: every property the user has saved, side by side,
 * with a visual ranking on a chosen metric. Figures come only from
 * GET /portfolio and GET /properties; nothing is shown until the user has
 * actually saved properties, and a property without a figure shows "—"
 * and ranks last.
 */

import { useState } from "react";
import { useProperties, usePortfolio } from "../../lib/api/hooks";
import { HIGHER_IS_BETTER, buildComparisonRows, rankProperties, type ComparisonRow, type RankMetric } from "../../lib/propertyComparison";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, SourceNote, TextAction, formatCurrency, formatSignedCurrency } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

const METRICS: { key: RankMetric; label: string; format: (v: number) => string }[] = [
  { key: "grossYieldPercent", label: "Gross yield", format: (v) => `${v.toFixed(1)}%` },
  { key: "monthlyCashFlow", label: "Monthly cash flow", format: formatSignedCurrency },
  { key: "valuePerSqft", label: "Value per sq ft", format: (v) => `$${Math.round(v)}` },
  { key: "value", label: "Estimated value", format: formatCurrency },
  { key: "monthlyRent", label: "Monthly rent", format: formatCurrency },
  { key: "equity", label: "Equity", format: formatCurrency },
];

function Ranking({ rows, metric }: { rows: ComparisonRow[]; metric: (typeof METRICS)[number] }) {
  const ranked = rankProperties(rows, metric.key);
  const values = ranked.map((r) => r[metric.key]).filter((v): v is number => v !== null);
  const maxAbs = Math.max(...values.map(Math.abs), 1);
  return (
    <ol>
      {ranked.map((row, i) => {
        const v = row[metric.key];
        const negative = v !== null && v < 0;
        return (
          <li key={row.id} className="grid grid-cols-12 items-center gap-4 py-3" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <span className="col-span-1 text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: v === null ? COLORS.inkFaint : COLORS.inkMuted }}>
              {v === null ? "—" : String(i + 1).padStart(2, "0")}
            </span>
            <span className="col-span-5 sm:col-span-4 text-sm truncate" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{row.address}</span>
            <span className="col-span-4 sm:col-span-5 h-1.5 relative" style={{ backgroundColor: COLORS.hairline }}>
              {v !== null && (
                <span className="absolute inset-y-0 left-0 ws-grow" style={{ width: `${(Math.abs(v) / maxAbs) * 100}%`, backgroundColor: negative ? COLORS.clay : i === 0 ? COLORS.gold : COLORS.forest }} />
              )}
            </span>
            <span className="col-span-2 text-right text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: v === null ? COLORS.inkFaint : negative ? COLORS.clay : COLORS.ink }}>
              {v === null ? "No data" : metric.format(v)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function ComparisonTable({ rows, activeId, onOpen }: { rows: ComparisonRow[]; activeId: string | null; onOpen: (id: string) => void }) {
  const cell = (v: number | null, f: (n: number) => string) => (v === null ? "—" : f(v));
  return (
    <div className="overflow-x-auto" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <table className="w-full text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
        <thead>
          <tr>
            {["Property", "Beds · baths", "Size", "Estimated value", "Per sq ft", "Rent", "Gross yield", "Cash flow", "Equity", ""].map((h, i) => (
              <th key={h || i} className={`py-2.5 pr-4 text-[10.5px] uppercase font-medium ${i === 0 ? "text-left" : "text-right"}`} style={{ color: COLORS.inkMuted, letterSpacing: "0.1em" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isActive = r.id === activeId;
            return (
              <tr key={r.id} className="ws-row" style={{ borderTop: `1px solid ${COLORS.hairline}`, backgroundColor: isActive ? COLORS.goldSoft : undefined }}>
                <td className="py-3 pr-4" style={{ color: COLORS.ink }}>
                  {r.address}
                  {r.status !== "synced" && <span className="ml-2 text-[10px] uppercase" style={{ color: COLORS.ochre, letterSpacing: "0.1em" }}>{r.status}</span>}
                </td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{r.bedrooms ?? "—"} · {r.bathrooms ?? "—"}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{cell(r.sqft, (n) => n.toLocaleString("en-US"))}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{cell(r.value, formatCurrency)}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{cell(r.valuePerSqft, (n) => `$${Math.round(n)}`)}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{cell(r.monthlyRent, formatCurrency)}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{cell(r.grossYieldPercent, (n) => `${n.toFixed(1)}%`)}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: r.monthlyCashFlow !== null && r.monthlyCashFlow < 0 ? COLORS.clay : COLORS.ink }}>{cell(r.monthlyCashFlow, formatSignedCurrency)}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{cell(r.equity, formatCurrency)}</td>
                <td className="py-3 text-right whitespace-nowrap">
                  {isActive ? (
                    <span className="text-[10px] uppercase" style={{ color: COLORS.gold, letterSpacing: "0.12em", fontFamily: FONT_FAMILY.body }}>Open</span>
                  ) : (
                    <TextAction onClick={() => onOpen(r.id)}>Analyse</TextAction>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function PropertyComparison({ onNavigate }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const { portfolio, isLoading: portfolioLoading, error: portfolioError } = usePortfolio();
  const { properties, isLoading: propertiesLoading, error: propertiesError } = useProperties();
  const [metricKey, setMetricKey] = useState<RankMetric>("grossYieldPercent");

  const header = (
    <header className="grid lg:grid-cols-12 gap-8 items-end">
      <div className="lg:col-span-7">
        <Eyebrow>Comparisons</Eyebrow>
        <h2 style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(1.9rem, 1.4rem + 1.4vw, 2.6rem)", lineHeight: 1.08, color: COLORS.ink }}>
          Which of your properties is the better investment?
        </h2>
      </div>
      <p className="lg:col-span-5 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Every property you&apos;ve saved, on the same measures. Figures come from each property&apos;s own synced data and the
        mortgage details you&apos;ve entered for it.
      </p>
    </header>
  );

  if (portfolioLoading || propertiesLoading) {
    return <div className="flex flex-col gap-10">{header}<p className="text-sm" style={{ color: COLORS.inkMuted, fontFamily: FONT_FAMILY.body }}>Loading your properties…</p></div>;
  }
  if (portfolioError || propertiesError || !portfolio || !properties) {
    return <div className="flex flex-col gap-10">{header}<p className="text-sm" style={{ color: COLORS.ink, fontFamily: FONT_FAMILY.body }}>Could not load your saved properties right now. Try again shortly.</p></div>;
  }

  const rows = buildComparisonRows(portfolio.properties, properties);
  const metric = METRICS.find((m) => m.key === metricKey) ?? METRICS[0];

  if (rows.length < 2) {
    return (
      <div className="flex flex-col gap-10">
        {header}
        <div className="max-w-xl">
          <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            {rows.length === 0 ? "You haven't saved any properties yet." : "You've saved one property."} Comparisons need at least two —
            connect another address on the Overview and it will appear here.
          </p>
          <TextAction onClick={() => onNavigate("overview")} className="mt-3">Connect a property</TextAction>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-14">
      {header}

      <section aria-label="Ranking">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <Eyebrow className="mb-0">Ranked by {metric.label.toLowerCase()} · {HIGHER_IS_BETTER[metric.key] ? "highest" : "lowest"} first</Eyebrow>
          <div role="radiogroup" aria-label="Rank by" className="flex flex-wrap gap-1">
            {METRICS.map((m) => {
              const isActive = m.key === metricKey;
              return (
                <button
                  key={m.key}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => setMetricKey(m.key)}
                  className="px-2.5 py-1 text-xs transition-colors"
                  style={{
                    fontFamily: FONT_FAMILY.body,
                    color: isActive ? COLORS.canvas : COLORS.inkMuted,
                    backgroundColor: isActive ? COLORS.ink : "transparent",
                    border: `1px solid ${isActive ? COLORS.ink : COLORS.hairline}`,
                  }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
        <Ranking rows={rows} metric={metric} />
      </section>

      <section aria-label="Comparison table">
        <Eyebrow className="mb-4">Side by side · {rows.length} properties</Eyebrow>
        <ComparisonTable rows={rows} activeId={connectedProperty.propertyId} onOpen={(id) => { connectedProperty.open(id); onNavigate("overview"); }} />
        <div className="mt-3">
          <SourceNote>
            Values are each property&apos;s RentCast automated valuation; rent is its RentCast rent estimate. Cash flow applies
            Evalative&apos;s standard allowances for management, vacancy, maintenance, tax and insurance plus the mortgage balance and
            rate you entered for that property — the same basis for every row, so it can differ from your own Investment Analysis
            model. &quot;—&quot; means that figure isn&apos;t available yet, and it ranks last.
            Analyse a property to see its full assessment, valuation spectrum and scenarios.
          </SourceNote>
        </div>
      </section>
    </div>
  );
}
