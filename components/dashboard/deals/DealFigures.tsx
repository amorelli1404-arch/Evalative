"use client";

/**
 * components/dashboard/deals/DealFigures.tsx
 *
 * The six figures an investor asks for first (lib/dealAnalysis.ts), over the
 * inputs they come from, with the costs that count as zero because nobody
 * entered them.
 */

import { useMemo } from "react";
import { formatSignedPercent } from "../../../lib/chartScale";
import { NO_CASH_NOTE, dealFigures, type DealFigures as Figures } from "../../../lib/dealAnalysis";
import { costsNotEntered } from "../../../lib/investorReport";
import { Card, Notice, StatGrid, StatTile, signTone } from "../cards";
import { yearCount } from "../ModelResults";
import { COLORS, TYPE } from "../theme";
import { formatCurrency, formatSignedCurrency } from "../ui";
import { useDealInputs } from "./useDealInputs";

const percentText = (value: number | null): string => (value === null ? "Not available" : formatSignedPercent(value));

function breakEvenDetail({ breakEvenRent }: Figures, rent: number): string {
  if (breakEvenRent === null) return "No rent would cover the costs with these allowances.";
  const gap = rent - breakEvenRent;
  if (Math.round(gap) === 0) return "The rent used here is the same.";
  return `The rent used here is ${formatCurrency(Math.abs(gap))} ${gap > 0 ? "above" : "below"} it.`;
}

function totalReturnDetail({ cashAtStart, cashAddedLater, totalReturnPercent }: Figures): string {
  if (totalReturnPercent === null) return NO_CASH_NOTE;
  if (cashAddedLater > 0) return `Counts ${formatCurrency(cashAtStart)} at the start and ${formatCurrency(cashAddedLater)} added later to cover shortfalls. Not per year.`;
  return `On the ${formatCurrency(cashAtStart)} paid at the start. The rent covers the costs every year. Not per year.`;
}

export default function DealFigures() {
  const { assumptions, origins, isSample, isLoading } = useDealInputs();
  const figures = useMemo(() => dealFigures(assumptions), [assumptions]);
  const missing = costsNotEntered({ assumptions, origins });
  const starting = isLoading ? [] : [...(origins.homeValue === "starting" ? ["price"] : []), ...(origins.monthlyRent === "starting" ? ["rent"] : [])];
  return (
    <Card title="Key figures" titleId="deal-figures-title" headingLevel={3} tag={isSample ? "Sample data" : "Estimate"}>
      {starting.length > 0 && (
        <Notice tone="warning" className="mb-4" title={`Enter the ${starting.join(" and ")} of this property`}>
          Until then these results use a starting figure for {starting.length > 1 ? "both" : "it"}, not one of this property.
        </Notice>
      )}
      <StatGrid label="Key figures" minWidth={250}>
        <StatTile label="Net operating income" detail="First year, after running costs and before the mortgage." tone={figures.noiAnnual < 0 ? "negative" : "neutral"}>{figures.noiAnnual < 0 ? formatSignedCurrency(figures.noiAnnual) : formatCurrency(figures.noiAnnual)}</StatTile>
        <StatTile label="Cap rate" detail="Net operating income ÷ the price.">{percentText(figures.capRatePercent).replace(/^\+/, "")}</StatTile>
        <StatTile label="Cash flow a month" detail={`${formatSignedCurrency(figures.annualCashFlow)} in the first year, after the mortgage.`} tone={signTone(figures.monthlyCashFlow)}>{formatSignedCurrency(figures.monthlyCashFlow)}</StatTile>
        <StatTile label="Cash-on-cash return" detail={figures.cashOnCashPercent === null ? NO_CASH_NOTE : `First-year cash flow ÷ the ${formatCurrency(figures.cashAtStart)} paid at the start.`} tone={signTone(figures.annualCashFlow)}>{percentText(figures.cashOnCashPercent)}</StatTile>
        <StatTile label="Break-even rent" detail={breakEvenDetail(figures, assumptions.monthlyRent)}>{figures.breakEvenRent === null ? "Not available" : formatCurrency(figures.breakEvenRent)}</StatTile>
        <StatTile
          label={`Total return over ${yearCount(assumptions.holdingYears)}`}
          detail={totalReturnDetail(figures)}
          tone={signTone(figures.netProfit)}
        >{percentText(figures.totalReturnPercent)}</StatTile>
      </StatGrid>
      {missing.length > 0 && <p className="mt-4 max-w-3xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Counted as zero because none is entered: {missing.join(", ").toLowerCase().replace("hoa", "HOA")}.</p>}
    </Card>
  );
}
