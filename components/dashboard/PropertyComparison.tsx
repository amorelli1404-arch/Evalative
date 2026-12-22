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
import { CONNECT_LABEL, HAS_DATA_SERVICE, NothingYet, SectionTitle, SourceNote, TableScroll, Td, Text, TextAction, Th, ViewHeader, cannotLoad, choiceProps, formatCurrency, formatSignedCurrency, goToConnectForm } from "./ui";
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
          <li key={row.id} className="ws-rank" style={{ borderBottom: `1px solid ${COLORS.hairline}`, fontFamily: FONT_FAMILY.body }}>
            <span className="text-base font-semibold" style={{ color: i === 0 && v !== null ? COLORS.gold : COLORS.inkMuted }}>{v === null ? "—" : i + 1}</span>
            <span className="min-w-0 truncate text-[15px]" style={{ color: COLORS.ink }}>{row.address}</span>
            <span className="ws-rank__bar" style={{ backgroundColor: COLORS.hairline }}>
              {v !== null && (
                <span className="ws-grow block h-full" style={{ borderRadius: "inherit", width: `${(Math.abs(v) / maxAbs) * 100}%`, backgroundColor: negative ? COLORS.clay : i === 0 ? COLORS.gold : COLORS.forest }} />
              )}
            </span>
            <span className="whitespace-nowrap text-right text-[15px] font-semibold" style={{ color: v === null ? COLORS.inkFaint : negative ? COLORS.clay : COLORS.ink }}>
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
    <TableScroll label="Saved properties side by side">
      <table className="text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
        <thead>
          <tr>
            {["Property", "Beds", "Baths", "Sq ft", "Estimated value", "Per sq ft", "Rent", "Gross yield", "Cash flow", "Equity"].map((h, i) => (
              <Th key={h} align={i === 0 ? "left" : "right"}>{h}</Th>
            ))}
            <Th><span className="sr-only">Action</span></Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isActive = r.id === activeId;
            return (
              <tr key={r.id} className="ws-row" style={{ backgroundColor: isActive ? COLORS.goldSoft : undefined }}>
                <Td align="left" color={COLORS.ink}>
                  {r.address}
                  {r.status !== "synced" && <span className="ml-2 text-[13px] font-semibold" style={{ color: COLORS.ochre }}>{r.status === "pending" ? "Syncing" : r.status}</span>}
                </Td>
                <Td>{r.bedrooms ?? "—"}</Td>
                <Td>{r.bathrooms ?? "—"}</Td>
                <Td>{cell(r.sqft, (n) => n.toLocaleString("en-US"))}</Td>
                <Td color={COLORS.ink}>{cell(r.value, formatCurrency)}</Td>
                <Td>{cell(r.valuePerSqft, (n) => `$${Math.round(n)}`)}</Td>
                <Td>{cell(r.monthlyRent, formatCurrency)}</Td>
                <Td color={COLORS.ink}>{cell(r.grossYieldPercent, (n) => `${n.toFixed(1)}%`)}</Td>
                <Td color={r.monthlyCashFlow !== null && r.monthlyCashFlow < 0 ? COLORS.clay : COLORS.ink}>{cell(r.monthlyCashFlow, formatSignedCurrency)}</Td>
                <Td>{cell(r.equity, formatCurrency)}</Td>
                <Td>
                  {isActive ? (
                    <span className="font-semibold" style={{ color: COLORS.gold }}>Open</span>
                  ) : (
                    <TextAction onClick={() => onOpen(r.id)}>Analyze</TextAction>
                  )}
                </Td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableScroll>
  );
}

export default function PropertyComparison({ onNavigate }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const { portfolio, isLoading: portfolioLoading, error: portfolioError } = usePortfolio();
  const { properties, isLoading: propertiesLoading, error: propertiesError } = useProperties();
  const [metricKey, setMetricKey] = useState<RankMetric>("grossYieldPercent");

  const header = (
    <ViewHeader title="Which of your properties is the better investment?">
      {HAS_DATA_SERVICE
        ? "Every property you've saved, on the same measures. Figures come from each property's own synced data and the mortgage details you've entered for it."
        : "Planned. The properties you save will stand here side by side, on the same measures."}
    </ViewHeader>
  );

  const error = portfolioError ?? propertiesError;
  if (!error && (portfolioLoading || propertiesLoading)) {
    return <div className="flex flex-col gap-10">{header}<Text>Loading your properties…</Text></div>;
  }
  if (error || !portfolio || !properties) {
    return <div className="flex flex-col gap-10">{header}<NothingYet>{cannotLoad("your saved properties", error)}</NothingYet></div>;
  }

  const rows = buildComparisonRows(portfolio.properties, properties);
  const metric = METRICS.find((m) => m.key === metricKey) ?? METRICS[0];

  if (rows.length < 2) {
    return (
      <div className="flex flex-col gap-10">
        {header}
        <NothingYet action={CONNECT_LABEL} onAction={() => goToConnectForm(onNavigate)}>
          {rows.length === 0 ? "You haven't saved any properties yet." : "You've saved one property."} Comparisons need at least two:
          connect another address on the Overview and it will appear here.
        </NothingYet>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-14">
      {header}

      <section aria-label="Ranking">
        <SectionTitle>
          Ranked by {metric.label.toLowerCase()}, {HIGHER_IS_BETTER[metric.key] ? "highest" : "lowest"} first
        </SectionTitle>
        <div role="radiogroup" aria-label="Rank by" className="mb-4 flex flex-wrap gap-2">
          {METRICS.map((m) => {
            const isActive = m.key === metricKey;
            return (
              <button key={m.key} type="button" role="radio" aria-checked={isActive} onClick={() => setMetricKey(m.key)} {...choiceProps(isActive)}>
                {m.label}
              </button>
            );
          })}
        </div>
        <Ranking rows={rows} metric={metric} />
      </section>

      <section aria-label="Comparison table">
        <SectionTitle>Side by side, {rows.length} properties</SectionTitle>
        <ComparisonTable rows={rows} activeId={connectedProperty.propertyId} onOpen={(id) => { connectedProperty.open(id); onNavigate("overview"); }} />
        <div className="mt-3">
          <SourceNote>
            Values are each property&apos;s RentCast automated valuation; rent is its RentCast rent estimate. Cash flow applies
            Evalative&apos;s standard allowances for management, vacancy, maintenance, tax and insurance plus the mortgage balance and
            rate you entered for that property. That is the same basis for every row, so it can differ from your own Investment Analysis
            model. &quot;—&quot; means that figure isn&apos;t available yet, and it ranks last.
            Analyze a property to see its full assessment, valuation spectrum and scenarios.
          </SourceNote>
        </div>
      </section>
    </div>
  );
}
