"use client";

/**
 * components/dashboard/HoldingProjection.tsx
 *
 * The scenario simulator's outcome, year by year: the net position if sold,
 * rent collected, equity, or value against the loan, under the same pessimistic / base /
 * optimistic cases as the cards above it. All figures come from
 * lib/holdingProjection.ts (which re-runs the tested scenario engine for
 * each year); nothing is computed here.
 */

import { useState } from "react";
import { HOLDING_VIEWS, breakEvenSaleYear, holdingSeries, holdingViewCrossesZero, projectHolding, type HoldingView } from "../../lib/holdingProjection";
import { scenarioCaseInputs, toInvestmentScenarioInputs, type ScenarioCase } from "../../lib/premiumTypes";
import { useAssumptions } from "./AssumptionsContext";
import LineChart, { type LineSeries } from "./charts/LineChart";
import { ChoiceGroup } from "./kitchen/controls";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, SourceNote, formatCompactCurrency, formatCurrency, formatSignedCurrency } from "./ui";

const CASES: { key: ScenarioCase; label: string; color: string; dashed: boolean }[] = [
  { key: "base", label: "Base case", color: COLORS.gold, dashed: false },
  { key: "optimistic", label: "Optimistic", color: COLORS.moss, dashed: true },
  { key: "pessimistic", label: "Pessimistic", color: COLORS.clay, dashed: true },
];

const VIEW_COPY: Record<HoldingView, { label: string; axis: string; explain: string }> = {
  net_if_sold: {
    label: "Net if sold",
    axis: "Net position if sold, $",
    explain: "Each point is the sale proceeds after selling costs and the loan, plus rent collected so far, minus the cash you put in.",
  },
  cash_flow: { label: "Rent to date", axis: "Cash flow to date, $", explain: "Each point is the rent left after the mortgage and every running cost, added up so far. No sale is assumed." },
  equity: { label: "Equity", axis: "Equity, $", explain: "Each point is the projected value minus the remaining loan, before any selling costs." },
  value_and_loan: { label: "Value and loan", axis: "Value and loan balance, $", explain: "The base case only. The gap between the two lines is your equity." },
};

const VALUE_AND_LOAN_LINES: Record<string, { label: string; color: string; dashed: boolean }> = {
  propertyValue: { label: "Projected value", color: COLORS.gold, dashed: false },
  loanBalance: { label: "Loan balance", color: COLORS.clay, dashed: true },
};

const lineStyle = (key: string) => CASES.find((c) => c.key === key) ?? VALUE_AND_LOAN_LINES[key];

/** Ticks can fall on 2,500 steps, which whole thousands would round to the wrong, uneven values. */
function formatAxis(value: number): string {
  const abs = Math.abs(value);
  const isPartThousand = abs >= 1_000 && abs < 1_000_000 && abs % 1_000 !== 0;
  return `${value < 0 ? "−" : ""}${isPartThousand ? `$${(abs / 1_000).toFixed(1)}k` : formatCompactCurrency(abs)}`;
}
const formatYearLabel = (year: number) => (year === 0 ? "Purchase" : `Year ${Number.isInteger(year) ? year : year.toFixed(1)}`);

function breakEvenSentence(year: number | null, holdingYears: number): string {
  if (year === null) return `On your base case, selling does not get back to break-even at any point in the ${holdingYears}-year holding period.`;
  if (year === 0) return "On your base case, the position is ahead from the day of purchase.";
  return `On your base case, selling first gets back to break-even in year ${Number.isInteger(year) ? year : year.toFixed(1)}.`;
}

export default function HoldingProjection() {
  const [view, setView] = useState<HoldingView>("net_if_sold");
  const { assumptions } = useAssumptions();
  const inputs = toInvestmentScenarioInputs(assumptions);
  const projections = CASES.map((c) => ({ ...c, points: projectHolding(scenarioCaseInputs(inputs, c.key)) }));
  const base = projections[0].points;
  if (base.length < 2) return null;

  const series: LineSeries[] = holdingSeries(view, projections).map(({ key, values }) => {
    const { label, color, dashed } = lineStyle(key);
    return { key, label, color, dashed, values };
  });
  const formatValue = holdingViewCrossesZero(view) ? formatSignedCurrency : formatCurrency;

  return (
    <section aria-labelledby="holding-projection-title">
      <Eyebrow className="mb-3">Year by year</Eyebrow>
      <div className="grid lg:grid-cols-12 gap-4 lg:gap-12 mb-6">
        <h3 id="holding-projection-title" className="lg:col-span-5" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "1.5rem", lineHeight: 1.15, color: COLORS.ink }}>
          How your position builds over the hold.
        </h3>
        <p className="lg:col-span-7 text-sm leading-relaxed self-end" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          {view === "net_if_sold" && `${breakEvenSentence(breakEvenSaleYear(base), assumptions.holdingYears)} `}
          {VIEW_COPY[view].explain}
        </p>
      </div>

      <div className="no-print mb-6">
        <ChoiceGroup label="What the chart shows" value={view} choices={HOLDING_VIEWS.map((value) => ({ value, label: VIEW_COPY[value].label }))} onChange={setView} />
      </div>

      <ul className="flex flex-wrap gap-x-8 gap-y-2 mb-4" aria-label={`${VIEW_COPY[view].label}, at the end of the holding period`}>
        {series.map((p) => {
          const end = p.values[p.values.length - 1];
          return (
            <li key={p.key} className="flex items-baseline gap-2 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              <svg width="18" height="6" aria-hidden="true" className="self-center shrink-0">
                <line x1="0" x2="18" y1="3" y2="3" stroke={p.color} strokeWidth="2" strokeDasharray={p.dashed ? "4 3" : undefined} />
              </svg>
              {p.label}
              <span className="tabular-nums text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatValue(end)}</span>
            </li>
          );
        })}
      </ul>

      <LineChart
        labels={base.map((point) => formatYearLabel(point.year))}
        series={series}
        metric={VIEW_COPY[view].label}
        axisCaption={VIEW_COPY[view].axis}
        formatValue={formatValue}
        formatTick={formatAxis}
        hasZeroLine={holdingViewCrossesZero(view)}
      />
      <div className="mt-3">
        <SourceNote>
          A projection of your own inputs, not a forecast. Value grows at your entered appreciation rate; rent and
          running costs are held level, as in the cards above.
          {view === "net_if_sold" && " The line starts below zero because selling on day one would still cost the selling fees and any renovation spend."}
        </SourceNote>
      </div>
    </section>
  );
}
