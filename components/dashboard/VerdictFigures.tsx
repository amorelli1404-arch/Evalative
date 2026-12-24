"use client";

/**
 * components/dashboard/VerdictFigures.tsx
 *
 * The figures the decision rests on, in one strip: how far the price is
 * from the estimate, the rental yield, the monthly cash flow, the risk
 * grade and how far the data can be trusted. Every figure comes from the
 * shared workspace metrics, so it cannot drift from the model. A figure that
 * cannot be worked out says so.
 */

import { DEFAULT_ASSUMPTIONS } from "../../lib/premiumTypes";
import { CONFIDENCE_LEVEL_LABEL } from "../../lib/dataConfidence";
import { RISK_GRADE_LABEL } from "../../lib/riskGrade";
import { roundEstimate } from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { ChangingFigure, StatGrid, StatTile, signTone } from "./cards";
import Term from "./Term";
import { COLORS, TYPE } from "./theme";
import { formatCurrency, formatPercent, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import type { ValuationEvidence } from "./useValuationEvidence";
import { LEVEL_TONE } from "./verdict/DataConfidenceCard";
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

/** The estimate is a range, so the difference is one too. */
function RangeNote({ evidence, askingPrice }: { evidence: ValuationEvidence; askingPrice: number }) {
  if (evidence.rangeLow === null || evidence.rangeHigh === null) return null;
  return (
    <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      The estimated value is a range, not one exact number: {formatCurrency(evidence.rangeLow)} to {formatCurrency(evidence.rangeHigh)}. Against that range the price difference runs from {formatSignedCurrency(askingPrice - evidence.rangeHigh)} to {formatSignedCurrency(askingPrice - evidence.rangeLow)}.
    </p>
  );
}

export default function VerdictFigures({ metrics, readings, realRent }: { metrics: WorkspaceMetrics; readings: VerdictReadings; realRent: number | null }) {
  const { assumptions } = useAssumptions();
  const { evidence, yields, baseCase } = metrics;
  const isStartingRent = assumptions.monthlyRent === DEFAULT_ASSUMPTIONS.monthlyRent;
  const rentNote = realRent !== null ? "Rent checked against a live estimate." : isStartingRent ? "Rent is the model's starting figure." : "Rent is your own figure.";
  const { hasPrice, difference, risk, confidence } = readings;
  const signs = risk.factors.length;

  return (
    <section aria-label="The figures the decision rests on">
      <StatGrid minWidth={150}>
        <StatTile label="Price against value" tone={difference === null ? "neutral" : signTone(-difference)} detail={differenceNote(evidence, readings)}>
          {difference === null ? NOT_AVAILABLE : difference === 0 ? "At the estimate" : <ChangingFigure value={roundEstimate(difference)} format={formatSignedCurrency} />}
        </StatTile>
        <StatTile
          label={<Term term="grossYield">Yearly rent against the price</Term>}
          detail={hasPrice ? <><Term term="netYield">After costs</Term>: {formatPercent(yields.netYieldPercent)}. {rentNote}</> : "Needs the asking price."}
        >
          {hasPrice ? <ChangingFigure value={yields.grossYieldPercent} format={(value) => formatPercent(value)} /> : NOT_AVAILABLE}
        </StatTile>
        <StatTile label="Money left each month" tone={hasPrice ? signTone(baseCase.monthlyCashFlow) : "neutral"} detail={hasPrice ? <>After the mortgage and running costs: <span className="whitespace-nowrap">{formatSignedCurrency(baseCase.annualCashFlow)}</span> a year.</> : "Needs the asking price."}>
          {hasPrice ? <ChangingFigure value={baseCase.monthlyCashFlow} format={formatSignedCurrency} /> : NOT_AVAILABLE}
        </StatTile>
        <StatTile
          label={<Term term="riskGrade">Risk</Term>}
          tone={hasPrice ? RISK_TONE[risk.grade] : "neutral"}
          detail={!hasPrice ? "Needs the asking price." : signs === 0 ? "No warning signs." : `${signs} warning sign${signs === 1 ? "" : "s"}, listed below.`}
        >
          {hasPrice ? RISK_GRADE_LABEL[risk.grade] : NOT_AVAILABLE}
        </StatTile>
        <StatTile
          label={<Term term="dataConfidence">How reliable the figures are</Term>}
          tone={LEVEL_TONE[confidence.level]}
          detail={confidence.level === "sample" ? "Example figures, not a real address." : `From ${confidence.measuredCount} of ${confidence.measures.length} measures, listed below.`}
        >
          {CONFIDENCE_LEVEL_LABEL[confidence.level]}
        </StatTile>
      </StatGrid>
      {difference !== null && <RangeNote evidence={evidence} askingPrice={assumptions.homeValue} />}
    </section>
  );
}
