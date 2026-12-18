"use client";

/**
 * components/dashboard/HoldingProjection.tsx
 *
 * The scenario simulator's outcome, year by year: what selling would net at
 * each point of the holding period, under the same pessimistic / base /
 * optimistic cases as the cards above it. All figures come from
 * lib/holdingProjection.ts (which re-runs the tested scenario engine for
 * each year); nothing is computed here.
 */

import { breakEvenSaleYear, projectHolding } from "../../lib/holdingProjection";
import { scenarioCaseInputs, toInvestmentScenarioInputs, type ScenarioCase } from "../../lib/premiumTypes";
import { useAssumptions } from "./AssumptionsContext";
import LineChart, { type LineSeries } from "./charts/LineChart";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, SourceNote, formatCompactCurrency, formatSignedCurrency } from "./ui";

const CASES: { key: ScenarioCase; label: string; color: string; dashed: boolean }[] = [
  { key: "base", label: "Base case", color: COLORS.gold, dashed: false },
  { key: "optimistic", label: "Optimistic", color: COLORS.moss, dashed: true },
  { key: "pessimistic", label: "Pessimistic", color: COLORS.clay, dashed: true },
];

const formatAxis = (value: number) => (value < 0 ? `−${formatCompactCurrency(-value)}` : formatCompactCurrency(value));
const formatYearLabel = (year: number) => (year === 0 ? "Purchase" : `Year ${Number.isInteger(year) ? year : year.toFixed(1)}`);

function breakEvenSentence(year: number | null, holdingYears: number): string {
  if (year === null) return `On your base case, selling does not get back to break-even at any point in the ${holdingYears}-year holding period.`;
  if (year === 0) return "On your base case, the position is ahead from the day of purchase.";
  return `On your base case, selling first gets back to break-even in year ${Number.isInteger(year) ? year : year.toFixed(1)}.`;
}

export default function HoldingProjection() {
  const { assumptions } = useAssumptions();
  const inputs = toInvestmentScenarioInputs(assumptions);
  const projections = CASES.map((c) => ({ ...c, points: projectHolding(scenarioCaseInputs(inputs, c.key)) }));
  const base = projections[0].points;
  if (base.length < 2) return null;

  const series: LineSeries[] = projections.map((p) => ({
    key: p.key,
    label: p.label,
    color: p.color,
    dashed: p.dashed,
    values: p.points.map((point) => point.netIfSold),
  }));

  return (
    <section aria-labelledby="holding-projection-title">
      <Eyebrow className="mb-3">Year by year</Eyebrow>
      <div className="grid lg:grid-cols-12 gap-4 lg:gap-12 mb-6">
        <h3 id="holding-projection-title" className="lg:col-span-5" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.5rem", lineHeight: 1.15, color: COLORS.ink }}>
          What selling would net, at each year you could sell.
        </h3>
        <p className="lg:col-span-7 text-sm leading-relaxed self-end" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          {breakEvenSentence(breakEvenSaleYear(base), assumptions.holdingYears)} Each point is the sale proceeds after
          selling costs and the loan, plus rent collected so far, minus the cash you put in.
        </p>
      </div>

      <ul className="flex flex-wrap gap-x-8 gap-y-2 mb-4" aria-label="Net position at the end of the holding period">
        {projections.map((p) => {
          const end = p.points[p.points.length - 1].netIfSold;
          return (
            <li key={p.key} className="flex items-baseline gap-2 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              <svg width="18" height="6" aria-hidden="true" className="self-center shrink-0">
                <line x1="0" x2="18" y1="3" y2="3" stroke={p.color} strokeWidth="2" strokeDasharray={p.dashed ? "4 3" : undefined} />
              </svg>
              {p.label}
              <span className="tabular-nums text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatSignedCurrency(end)}</span>
            </li>
          );
        })}
      </ul>

      <LineChart
        labels={base.map((point) => formatYearLabel(point.year))}
        series={series}
        metric="Net position if sold"
        formatValue={formatSignedCurrency}
        formatTick={formatAxis}
        hasZeroLine
      />
      <div className="mt-3">
        <SourceNote>
          A projection of your own inputs, not a forecast. Value grows at your entered appreciation rate; rent and
          running costs are held level, as in the cards above. The line starts below zero because selling on day one
          would still cost the selling fees and any renovation spend.
        </SourceNote>
      </div>
    </section>
  );
}
