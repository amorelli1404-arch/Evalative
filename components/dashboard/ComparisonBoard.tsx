"use client";

/**
 * components/dashboard/ComparisonBoard.tsx
 *
 * The comparison itself, given rows: which property leads on which measure,
 * a ranking on one chosen measure, and the full side-by-side table. Pure
 * presentation -- PropertyComparison owns the loading and the saved data.
 * Leading and ranking come from lib/propertyComparison.ts, where a missing
 * figure is never read as zero.
 */

import { useState } from "react";
import { HIGHER_IS_BETTER, RANK_METRICS, leadCounts, metricLeaders, rankProperties, type ComparisonRow, type RankMetric } from "../../lib/propertyComparison";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, SourceNote, TextAction, formatCurrency, formatSignedCurrency } from "./ui";

interface MetricCopy {
  key: RankMetric;
  label: string;
  format: (value: number) => string;
}

const METRICS: MetricCopy[] = [
  { key: "grossYieldPercent", label: "Gross yield", format: (v) => `${v.toFixed(1)}%` },
  { key: "monthlyCashFlow", label: "Monthly cash flow", format: formatSignedCurrency },
  { key: "valuePerSqft", label: "Value per sq ft", format: (v) => `$${Math.round(v)}` },
  { key: "value", label: "Estimated value", format: formatCurrency },
  { key: "monthlyRent", label: "Monthly rent", format: formatCurrency },
  { key: "equity", label: "Equity", format: formatCurrency },
];

const METRIC_LABEL = Object.fromEntries(METRICS.map((m) => [m.key, m.label])) as Record<RankMetric, string>;

function leadSentence(counts: ReturnType<typeof leadCounts>): string {
  const [first, second] = counts;
  if (!first || first.metrics.length === 0) return "No property has a clear lead on any measure yet.";
  if (second && second.metrics.length === first.metrics.length) return "No single property leads on the most measures.";
  return `${first.address} leads on ${first.metrics.length} of the ${RANK_METRICS.length} measures.`;
}

function Leaders({ rows }: { rows: ComparisonRow[] }) {
  const counts = leadCounts(rows);
  return (
    <section aria-labelledby="comparison-leaders-title">
      <div className="grid lg:grid-cols-12 gap-4 lg:gap-12 mb-6">
        <div className="lg:col-span-5">
          <Eyebrow>Where each one leads</Eyebrow>
          <h3 id="comparison-leaders-title" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.5rem", lineHeight: 1.15, color: COLORS.ink }}>
            {leadSentence(counts)}
          </h3>
        </div>
        <p className="lg:col-span-7 text-sm leading-relaxed self-end" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          A property leads a measure when its figure is the best of those that have one. The measures are not weighted,
          so leading on more of them is a description, not a recommendation.
        </p>
      </div>
      <ul style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {counts.map((entry, i) => (
          <li key={entry.id} className="ws-enter grid grid-cols-12 items-center gap-x-4 gap-y-2 py-4" style={{ borderBottom: `1px solid ${COLORS.hairline}`, animationDelay: `${i * 60}ms` }}>
            <span className="col-span-9 sm:col-span-4 text-sm truncate" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{entry.address}</span>
            <span className="col-span-3 sm:col-span-2 sm:order-last text-right tabular-nums" style={{ fontFamily: FONT_FAMILY.display, fontSize: "1.4rem", lineHeight: 1, color: entry.metrics.length > 0 ? COLORS.ink : COLORS.inkFaint }}>
              {entry.metrics.length}
              <span className="text-xs" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}> / {RANK_METRICS.length}</span>
            </span>
            <span aria-hidden="true" className="col-span-12 sm:col-span-2 flex gap-1">
              {RANK_METRICS.map((metric) => (
                <span key={metric} className="h-1.5 flex-1" style={{ backgroundColor: entry.metrics.includes(metric) ? COLORS.gold : COLORS.hairline }} />
              ))}
            </span>
            <span className="col-span-12 sm:col-span-4 text-xs leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {entry.metrics.length > 0 ? entry.metrics.map((metric) => METRIC_LABEL[metric]).join(" · ") : "Leads on none"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Ranking({ rows, metric }: { rows: ComparisonRow[]; metric: MetricCopy }) {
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
            <span className="col-span-3 sm:col-span-5 h-1.5 relative" style={{ backgroundColor: COLORS.hairline }}>
              {v !== null && (
                <span key={metric.key} className="absolute inset-y-0 left-0 ws-grow" style={{ width: `${(Math.abs(v) / maxAbs) * 100}%`, backgroundColor: negative ? COLORS.clay : i === 0 ? COLORS.gold : COLORS.forest }} />
              )}
            </span>
            <span className="col-span-3 sm:col-span-2 text-right text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: v === null ? COLORS.inkFaint : negative ? COLORS.clay : COLORS.ink }}>
              {v === null ? "No data" : metric.format(v)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const TABLE_HEADINGS = ["Property", "Beds · baths", "Size", "Estimated value", "Per sq ft", "Rent", "Gross yield", "Cash flow", "Equity", ""];
const TABLE_METRICS: RankMetric[] = ["value", "valuePerSqft", "monthlyRent", "grossYieldPercent", "monthlyCashFlow", "equity"];

interface ComparisonTableProps {
  rows: ComparisonRow[];
  activeId: string | null;
  onOpen?: (id: string) => void;
}

function ComparisonTable({ rows, activeId, onOpen }: ComparisonTableProps) {
  const leaders = metricLeaders(rows);
  const plainCell = (v: number | null, f: (n: number) => string) => (v === null ? "—" : f(v));
  return (
    <div className="relative overflow-x-auto" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <table className="w-full text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
        <thead>
          <tr>
            {TABLE_HEADINGS.map((h, i) => (
              <th key={h || i} scope="col" className={`py-2.5 pr-4 text-[10.5px] uppercase font-medium whitespace-nowrap ${i === 0 ? "text-left" : "text-right"}`} style={{ color: COLORS.inkMuted, letterSpacing: "0.1em" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const isActive = r.id === activeId;
            return (
              <tr key={r.id} className="ws-row" style={{ borderTop: `1px solid ${COLORS.hairline}`, backgroundColor: isActive ? COLORS.goldSoft : undefined }}>
                <th scope="row" className="py-3 pr-4 text-left font-normal min-w-[190px]" style={{ color: COLORS.ink }}>
                  {r.address}
                  {r.status !== "synced" && <span className="ml-2 text-[10px] uppercase" style={{ color: COLORS.ochre, letterSpacing: "0.1em" }}>{r.status}</span>}
                </th>
                <td className="py-3 pr-4 text-right whitespace-nowrap" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{r.bedrooms ?? "—"} · {r.bathrooms ?? "—"}</td>
                <td className="py-3 pr-4 text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>{plainCell(r.sqft, (n) => n.toLocaleString("en-US"))}</td>
                {TABLE_METRICS.map((key) => {
                  const value = r[key];
                  const isBest = leaders[key] === r.id;
                  const isNegative = key === "monthlyCashFlow" && value !== null && value < 0;
                  const format = METRICS.find((m) => m.key === key)?.format ?? String;
                  return (
                    <td key={key} className="py-3 pr-4 text-right whitespace-nowrap tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: isBest ? COLORS.gold : isNegative ? COLORS.clay : value === null ? COLORS.inkFaint : COLORS.ink }}>
                      {isBest && <span aria-hidden="true" className="mr-1.5 inline-block align-middle" style={{ width: 5, height: 5, backgroundColor: COLORS.gold }} />}
                      {value === null ? "—" : format(value)}
                      {isBest && <span className="sr-only"> (best)</span>}
                    </td>
                  );
                })}
                <td className="py-3 text-right whitespace-nowrap">
                  {isActive ? (
                    <span className="text-[10px] uppercase" style={{ color: COLORS.gold, letterSpacing: "0.12em", fontFamily: FONT_FAMILY.body }}>Open</span>
                  ) : onOpen ? (
                    <TextAction onClick={() => onOpen(r.id)}>Analyse</TextAction>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function ComparisonBoard({ rows, activeId, onOpen }: ComparisonTableProps) {
  const [metricKey, setMetricKey] = useState<RankMetric>("grossYieldPercent");
  const metric = METRICS.find((m) => m.key === metricKey) ?? METRICS[0];

  return (
    <>
      <Leaders rows={rows} />

      <section aria-label="Ranking">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <Eyebrow className="mb-0">Ranked by {metric.label.toLowerCase()} · {HIGHER_IS_BETTER[metric.key] ? "highest" : "lowest"} first</Eyebrow>
          <div role="radiogroup" onKeyDown={handleRadioKeys} aria-label="Rank by" className="flex flex-wrap gap-1">
            {METRICS.map((m, index) => {
              const isActive = m.key === metricKey;
              return (
                <button
                  key={m.key}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  tabIndex={radioTabIndex(isActive, index, true)}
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
        <ComparisonTable rows={rows} activeId={activeId} onOpen={onOpen} />
        <div className="mt-3">
          <SourceNote>
            A gold figure is the best in its column (for price per square foot, the lowest).{" "}
            {onOpen ? "Values are each property's RentCast automated valuation; rent is its RentCast rent estimate." : "These homes are invented examples."} Cash flow applies
            Evalative&apos;s standard allowances for management, vacancy, maintenance, tax and insurance plus the mortgage balance and
            rate you entered for that property — the same basis for every row, so it can differ from your own Investment
            model. &quot;—&quot; means that figure isn&apos;t available yet, and it ranks last.
            {onOpen && " Analyse a property to see its full assessment, valuation spectrum and scenarios."}
          </SourceNote>
        </div>
      </section>
    </>
  );
}
