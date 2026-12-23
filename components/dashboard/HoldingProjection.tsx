"use client";

/**
 * components/dashboard/HoldingProjection.tsx
 *
 * The scenario simulator's outcome, year by year: the net position if sold,
 * rent collected, equity, or value against the loan, under the same conservative /
 * expected / optimistic cases as the cards above it. All figures come from
 * lib/holdingProjection.ts (which re-runs the tested scenario engine for
 * each year); nothing is computed here. Every point lies ahead, so the chart
 * is labelled as projected.
 */

import { useState } from "react";
import { HOLDING_VIEWS, breakEvenSaleYear, breakEvenSaleYearBeyondHold, holdingSeries, holdingViewCrossesZero, projectHolding, type HoldingView } from "../../lib/holdingProjection";
import { CASE_LABEL, type CaseSpread } from "../../lib/caseSpread";
import { formatAxisCurrency } from "../../lib/chartPlot";
import { rentAndCostSentence } from "../../lib/growthCopy";
import { scenarioCaseInputs, toInvestmentScenarioInputs, type ScenarioCase } from "../../lib/premiumTypes";
import { useAssumptions } from "./AssumptionsContext";
import { Card } from "./cards";
import { CASE_STYLE } from "./caseStyle";
import LineChart, { type LineSeries } from "./charts/LineChart";
import { SeriesToggle } from "./charts/shared";
import SlidingTabs from "./SlidingTabs";
import { COLORS, SPACE, TYPE } from "./theme";
import { SourceNote, formatCurrency, formatSignedCurrency } from "./ui";

/** The expected case first: it is the one drawn solid and read out before the others. */
const CASE_ORDER: readonly ScenarioCase[] = ["base", "optimistic", "pessimistic"];
const CASES = CASE_ORDER.map((key) => ({ key, label: CASE_LABEL[key], color: CASE_STYLE[key].color, dashed: CASE_STYLE[key].isDashed }));

const VIEW_COPY: Record<HoldingView, { label: string; axis: string; explain: string }> = {
  net_if_sold: {
    label: "Net if sold",
    axis: "Net position if sold, $",
    explain: "Each point is the sale proceeds after selling costs and the loan, plus rent collected so far, minus the cash you put in.",
  },
  cash_flow: { label: "Rent to date", axis: "Cash flow to date, $", explain: "Each point is the rent left after the mortgage and every running cost, added up so far. No sale is assumed." },
  equity: { label: "Equity", axis: "Equity, $", explain: "Each point is the projected value minus the remaining loan, before any selling costs." },
  value_and_loan: { label: "Value and loan", axis: "Value and loan balance, $", explain: "The expected case only. The gap between the two lines is your equity." },
};

const VALUE_AND_LOAN_LINES: Record<string, { label: string; color: string; dashed: boolean }> = {
  propertyValue: { label: "Projected value", color: COLORS.accent, dashed: false },
  loanBalance: { label: "Loan balance", color: COLORS.clay, dashed: true },
};

const lineStyle = (key: string) => CASES.find((c) => c.key === key) ?? VALUE_AND_LOAN_LINES[key];

const VIEW_TABS = HOLDING_VIEWS.map((key) => ({ key, label: VIEW_COPY[key].label }));

const formatYearLabel = (year: number) => (year === 0 ? "Purchase" : `Year ${Number.isInteger(year) ? year : year.toFixed(1)}`);

function breakEvenSentence(year: number | null, laterYear: number | null, holdingYears: number): string {
  if (year === null) {
    const inHold = `On the expected case, selling does not get back to break-even at any point in the ${holdingYears}-year holding period.`;
    return laterYear === null ? inHold : `${inHold} Held for longer, it would in year ${laterYear}.`;
  }
  if (year === 0) return "On the expected case, the position is ahead from the day of purchase.";
  return `On the expected case, selling first gets back to break-even in year ${Number.isInteger(year) ? year : year.toFixed(1)}.`;
}

/** `spread` is how far the outer cases sit from the inputs, as chosen beside the cards. */
export default function HoldingProjection({ spread }: { spread?: CaseSpread }) {
  const [view, setView] = useState<HoldingView>("net_if_sold");
  const { assumptions } = useAssumptions();
  const inputs = toInvestmentScenarioInputs(assumptions);
  const projections = CASES.map((c) => ({ ...c, points: projectHolding(scenarioCaseInputs(inputs, c.key, spread)) }));
  const base = projections[0].points;
  if (base.length < 2) return null;

  const breakEvenYear = breakEvenSaleYear(base);
  const laterYear = breakEvenYear === null ? breakEvenSaleYearBeyondHold(inputs) : null;
  const series: LineSeries[] = holdingSeries(view, projections).map(({ key, values }) => {
    const { label, color, dashed } = lineStyle(key);
    return { key, label, color, dashed, values };
  });
  const formatValue = holdingViewCrossesZero(view) ? formatSignedCurrency : formatCurrency;

  const last = base.length - 1;

  return (
    <Card
      titleId="holding-projection-title"
      title="Year by year: how your position builds over the hold"
      tag="Estimate"
      description={breakEvenSentence(breakEvenYear, laterYear, assumptions.holdingYears)}
    >
      <div className={SPACE.stack}>
        {/* The legend keeps its own row, so the chart stays where it is whichever view is open. */}
        <div className="flex flex-col items-start gap-3">
          <SlidingTabs label="What the chart shows" options={VIEW_TABS} active={view} onChange={setView} className="w-full sm:w-auto max-sm:grid-flow-row max-sm:grid-cols-2" />
          <SeriesToggle
            label={`${VIEW_COPY[view].label}, at the end of the holding period (${formatYearLabel(base[last].year)})`}
            items={series.map((item) => ({ key: item.key, label: item.label, color: item.color, isDashed: item.dashed, value: formatValue(item.values[last]) }))}
          />
        </div>
        <LineChart
          labels={base.map((point) => formatYearLabel(point.year))}
          series={series}
          metric={VIEW_COPY[view].label}
          axisCaption={VIEW_COPY[view].axis}
          formatValue={formatValue}
          formatTick={formatAxisCurrency}
          hasZeroLine={holdingViewCrossesZero(view)}
          isProjected
          hasTable
          pointName="Year"
        />
        <div>
          <p className="mb-1" style={{ ...TYPE.caption, color: COLORS.ink }}>{VIEW_COPY[view].explain}</p>
          <SourceNote>
            A projection of your own inputs, not a forecast. Value grows at your entered appreciation rate.{" "}
            {rentAndCostSentence(assumptions)}
            {view === "net_if_sold" && " The line starts below zero because selling on day one would still cost the selling fees and any renovation spend."}
          </SourceNote>
        </div>
      </div>
    </Card>
  );
}
