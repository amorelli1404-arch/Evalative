"use client";

/**
 * components/dashboard/VerdictFigures.tsx
 *
 * The figures the decision rests on, in one strip: how far the price is
 * from the estimate, the monthly cash flow, the two yields and the risk
 * grade. Every figure comes from the
 * shared workspace metrics, so it cannot drift from the model. A figure that
 * cannot be worked out says so.
 */

import { RISK_GRADE_LABEL } from "../../lib/riskGrade";
import { roundEstimate } from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { ChangingFigure, StatGrid, StatTile, signTone } from "./cards";
import Term from "./Term";
import { COLORS, TYPE } from "./theme";
import { formatCurrency, formatPercent, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import type { ValuationEvidence } from "./useValuationEvidence";
import { RISK_TONE } from "./verdict/VerdictPoints";
import type { VerdictReadings } from "./verdict/useVerdictReadings";

const NOT_AVAILABLE = <span style={{ ...TYPE.subTitle, color: COLORS.inkMuted }}>Not available</span>;

function differenceNote(evidence: ValuationEvidence, { hasPrice, difference, differencePercent }: VerdictReadings): string {
  if (difference === null) {
    if (evidence.isPriceFromValuation) return "The price is the valuation filled in. Enter the real asking price to compare.";
    return hasPrice ? "There is no value estimate to compare the price with." : "Enter the asking price to compare it with the estimate.";
  }
  if (difference === 0) return "Asking price equals the estimated value.";
  return `Asking is ${formatPercent(Math.abs(differencePercent ?? 0))} ${difference > 0 ? "above" : "below"} the estimated value.`;
}

/** In words, because a minus sign beside a price below the estimate reads as a loss. */
const againstEstimate = (difference: number): string => (difference === 0 ? "at the estimate" : `${formatCurrency(Math.abs(difference))} ${difference > 0 ? "above" : "below"}`);

/** The estimate is a range, so the difference is one too. */
function RangeNote({ evidence, askingPrice }: { evidence: ValuationEvidence; askingPrice: number }) {
  if (evidence.rangeLow === null || evidence.rangeHigh === null) return null;
  return (
    <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      The estimated value is a range, not one exact number: {formatCurrency(evidence.rangeLow)} to {formatCurrency(evidence.rangeHigh)}. Against that range the asking price is anywhere from {againstEstimate(askingPrice - evidence.rangeHigh)} to {againstEstimate(askingPrice - evidence.rangeLow)}.
    </p>
  );
}

export default function VerdictFigures({ metrics, readings }: { metrics: WorkspaceMetrics; readings: VerdictReadings }) {
  const { assumptions } = useAssumptions();
  const { evidence, yields, baseCase } = metrics;
  const { hasPrice, difference, risk } = readings;
  const signs = risk.factors.length;

  return (
    <section aria-label="The figures the decision rests on">
      <StatGrid minWidth={150}>
        <StatTile label="Price against value" tone={difference === null ? "neutral" : signTone(-difference)} detail={differenceNote(evidence, readings)}>
          {difference === null ? NOT_AVAILABLE : roundEstimate(difference) === 0 ? "At the estimate" : (
            <><ChangingFigure value={Math.abs(roundEstimate(difference))} format={formatCurrency} /> <span className="inline-block" style={{ ...TYPE.body, fontWeight: 600 }}>{difference > 0 ? "above" : "below"} estimate</span></>
          )}
        </StatTile>
        <StatTile label="Money left each month" tone={hasPrice ? signTone(baseCase.monthlyCashFlow) : "neutral"} detail={hasPrice ? <>After the mortgage and running costs: <span className="whitespace-nowrap">{formatSignedCurrency(baseCase.annualCashFlow)}</span> a year.</> : "Needs the asking price."}>
          {hasPrice ? <ChangingFigure value={baseCase.monthlyCashFlow} format={formatSignedCurrency} /> : NOT_AVAILABLE}
        </StatTile>
        <StatTile label={<Term term="grossYield">Return before costs</Term>} detail={hasPrice ? "A year's rent against the price." : "Needs the asking price."}>
          {hasPrice ? <ChangingFigure value={yields.grossYieldPercent} format={(value) => formatPercent(value)} /> : NOT_AVAILABLE}
        </StatTile>
        <StatTile label={<Term term="netYield">Return after costs</Term>} detail={hasPrice ? "After running costs, before the mortgage." : "Needs the asking price."}>
          {hasPrice ? <ChangingFigure value={yields.netYieldPercent} format={(value) => formatPercent(value)} /> : NOT_AVAILABLE}
        </StatTile>
        <StatTile
          label={<Term term="riskGrade">Risk</Term>}
          tone={hasPrice ? RISK_TONE[risk.grade] : "neutral"}
          detail={!hasPrice ? "Needs the asking price." : signs === 0 ? "No warning signs." : `${signs} of 5 warning signs.`}
        >
          {hasPrice ? RISK_GRADE_LABEL[risk.grade] : NOT_AVAILABLE}
        </StatTile>
      </StatGrid>
      {difference !== null && <RangeNote evidence={evidence} askingPrice={assumptions.homeValue} />}
    </section>
  );
}
