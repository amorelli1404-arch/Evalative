"use client";

/**
 * components/dashboard/VerdictFigures.tsx
 *
 * The figures that sit directly under the verdict: how far the price is
 * from the estimate, the rental yield, the monthly cash flow, the risk
 * grade and how far the data can be trusted, followed by the reasons behind
 * the last two. Every figure comes from the shared workspace metrics, so it
 * cannot drift from the model. A figure that cannot be worked out says so.
 */

import { useState, type ReactNode } from "react";
import { assessDataConfidence, CONFIDENCE_LEVEL_LABEL, type ConfidenceLevel, type DataConfidence, type MeasureRating } from "../../lib/dataConfidence";
import { gradeRisk, RISK_GRADE_LABEL, type RiskAssessment, type RiskGrade } from "../../lib/riskGrade";
import { useAssumptions } from "./AssumptionsContext";
import { StatusDot } from "./states";
import Term from "./Term";
import { COLORS, SPACE, TYPE } from "./theme";
import { Disclosure, Eyebrow, SectionHeader, TextAction, formatCurrency, formatPercent, formatSignedCurrency } from "./ui";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";
import type { TabKey } from "./PremiumDashboard";

const RISK_COLOR: Record<RiskGrade, string> = { low: COLORS.moss, moderate: COLORS.ochre, high: COLORS.clay };
const LEVEL_COLOR: Record<ConfidenceLevel, string> = { high: COLORS.moss, medium: COLORS.ochre, low: COLORS.clay, sample: COLORS.ochre };
const RATING_COLOR: Record<MeasureRating, string> = { good: COLORS.moss, fair: COLORS.ochre, poor: COLORS.clay, unknown: COLORS.slate };
const RATING_WORD: Record<MeasureRating, string> = { good: "Strong", fair: "Adequate", poor: "Weak", unknown: "Not known" };
const RULE = `1px solid ${COLORS.hairline}`;

function KeyFigure({ label, value, note, color = COLORS.ink }: { label: ReactNode; value: string; note: ReactNode; color?: string }) {
  return (
    <div className="py-5 pr-4 lg:px-5 lg:first:pl-0">
      <dt style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>{label}</dt>
      <dd className="mt-2" style={{ ...TYPE.stat, color }}>{value}</dd>
      <dd className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{note}</dd>
    </div>
  );
}

function RiskReasons({ risk }: { risk: RiskAssessment }) {
  return (
    <div>
      <Eyebrow>Why the <Term term="riskGrade">risk</Term> is {RISK_GRADE_LABEL[risk.grade].toLowerCase()}</Eyebrow>
      {risk.factors.length === 0 ? (
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>None of the five warning signs applies: cash flow, <Term term="dscr">debt cover</Term>, price against value, <Term term="ltv">loan size</Term> and <Term term="vacancyAllowance">vacancy allowance</Term>.</p>
      ) : (
        <ul>
          {risk.factors.map((factor) => (
            <li key={factor.id} className="flex items-baseline gap-3 py-2.5" style={{ borderTop: RULE }}>
              <StatusDot color={factor.points > 1 ? COLORS.clay : COLORS.ochre} className="translate-y-[-2px]" />
              <span style={{ ...TYPE.body, color: COLORS.ink }}>{factor.text}</span>
            </li>
          ))}
        </ul>
      )}
      <Disclosure summary="How the risk grade is worked out">
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          Five signs are checked: monthly cash flow below zero, net income under 1.20x the mortgage payments, an asking price more than 3% above the estimated value, a loan above 80% of the price, and no allowance for empty months. Each adds one point, or two when severe. Two points is Moderate, five is High. These thresholds are Evalative&apos;s own judgment, not a market standard, and the grade does not change the verdict score.
        </p>
      </Disclosure>
    </div>
  );
}

function ConfidenceMeasures({ confidence, isSampleData }: { confidence: DataConfidence; isSampleData: boolean }) {
  return (
    <div>
      <Eyebrow>What the <Term term="dataConfidence">data confidence</Term> rests on</Eyebrow>
      {isSampleData && <p className="mb-2" style={{ ...TYPE.caption, color: COLORS.ochre }}>These are sample figures, so the measures below describe the sample, not a real address.</p>}
      <dl>
        {confidence.measures.map((measure) => (
          <div key={measure.id} className="grid grid-cols-12 items-baseline gap-x-3 py-2.5" style={{ borderTop: RULE }}>
            <dt className="col-span-12 sm:col-span-5" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{measure.label}</dt>
            <dd className="col-span-7 sm:col-span-4" style={{ ...TYPE.body, color: COLORS.ink }}>{measure.value}</dd>
            <dd className="col-span-5 sm:col-span-3 flex items-baseline justify-end gap-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
              <StatusDot color={RATING_COLOR[measure.rating]} className="translate-y-[-1px]" />
              {RATING_WORD[measure.rating]}
            </dd>
          </div>
        ))}
      </dl>
      <Disclosure summary="How data confidence is worked out">
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          Each measure is rated strong, adequate or weak: a model confidence of 80% or more is strong and under 50% weak; five or more comparables is strong and fewer than three weak; a valuation up to 30 days old is strong and over 90 days weak. The level is the average of the measures that could be made. One that could not be made is left out, not counted against the property.
        </p>
      </Disclosure>
    </div>
  );
}

export default function VerdictFigures({ metrics, realRent, onNavigate }: { metrics: WorkspaceMetrics; realRent: number | null; onNavigate: (tab: TabKey) => void }) {
  const { assumptions } = useAssumptions();
  // Fixed for the life of the page so a figure does not change mid-read.
  const [today] = useState(() => new Date().toISOString());
  const { evidence, yields, baseCase, acquisition } = metrics;
  const hasPrice = !evidence.isStartingPrice && assumptions.homeValue > 0;

  // A price that is only the valuation filled in has no difference worth reporting.
  const difference = hasPrice && !evidence.isPriceFromValuation && evidence.estimatedValue !== null ? assumptions.homeValue - evidence.estimatedValue : null;
  const differencePercent = difference !== null && evidence.estimatedValue ? (difference / evidence.estimatedValue) * 100 : null;
  const risk = gradeRisk({
    monthlyCashFlow: baseCase.monthlyCashFlow,
    dscr: yields.dscr,
    priceAboveValuePercent: differencePercent,
    loanToValuePercent: assumptions.homeValue > 0 ? (acquisition.loanAmount / assumptions.homeValue) * 100 : null,
    vacancyPercent: assumptions.vacancyPercent,
  });
  const confidence = assessDataConfidence({
    isSampleData: evidence.isSampleData,
    usingRealAvm: evidence.usingRealAvm,
    avmConfidence: evidence.confidence,
    comparableCount: evidence.compRange?.count ?? 0,
    valuationAsOf: evidence.asOf,
    today,
    hasEnteredPrice: hasPrice && !evidence.isPriceFromValuation,
    hasKnownArea: !evidence.isStartingArea,
    hasCheckedRent: realRent !== null,
  });

  const differenceValue = difference === null ? "Not available" : difference === 0 ? "At the estimate" : formatSignedCurrency(difference);
  const differenceNote = difference === null
    ? evidence.isPriceFromValuation ? "The price is the valuation filled in. Enter the real asking price to compare."
      : hasPrice ? "There is no value estimate to compare the price with." : "Enter the asking price to compare it with the estimate."
    : difference === 0 ? "Asking price equals the estimated value."
      : `Asking is ${formatPercent(Math.abs(differencePercent ?? 0))} ${difference > 0 ? "above" : "below"} the estimated value.`;
  const cashFlow = baseCase.monthlyCashFlow;

  return (
    <section aria-labelledby="verdict-figures-title" className={SPACE.stack}>
      <SectionHeader
        id="verdict-figures-title"
        eyebrow="Behind the verdict"
        title="The figures the decision rests on."
        action={<span className="no-print"><TextAction onClick={() => onNavigate("financial")}>Adjust assumptions</TextAction></span>}
      />
      <dl className="grid grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-[color:var(--ws-line)]" style={{ borderTop: RULE, borderBottom: RULE, borderColor: COLORS.hairline }}>
        <KeyFigure label="Price against value" value={differenceValue} note={differenceNote} color={difference !== null && difference > 0 ? COLORS.clay : difference !== null && difference < 0 ? COLORS.moss : COLORS.ink} />
        <KeyFigure
          label={<Term term="grossYield">Gross rental yield</Term>}
          value={hasPrice ? formatPercent(yields.grossYieldPercent) : "Not available"}
          note={hasPrice ? <><Term term="netYield">Net of costs</Term>: {formatPercent(yields.netYieldPercent)}. {realRent === null ? "Rent is your own figure." : "Rent checked against a live estimate."}</> : "Needs the asking price."}
        />
        <KeyFigure label="Cash flow / month" value={hasPrice ? formatSignedCurrency(cashFlow) : "Not available"} note={hasPrice ? `After the mortgage and running costs: ${formatSignedCurrency(baseCase.annualCashFlow)} a year.` : "Needs the asking price."} color={!hasPrice ? COLORS.ink : cashFlow < 0 ? COLORS.clay : COLORS.moss} />
        <KeyFigure label={<Term term="riskGrade">Risk</Term>} value={hasPrice ? RISK_GRADE_LABEL[risk.grade] : "Not available"} note={hasPrice ? (risk.factors.length === 0 ? "No warning signs in the model." : `${risk.factors.length} warning sign${risk.factors.length === 1 ? "" : "s"}, listed below.`) : "Needs the asking price."} color={hasPrice ? RISK_COLOR[risk.grade] : COLORS.ink} />
        <KeyFigure label={<Term term="dataConfidence">Data confidence</Term>} value={CONFIDENCE_LEVEL_LABEL[confidence.level]} note={confidence.level === "sample" ? "Illustrative figures, not a real address." : `From ${confidence.measuredCount} of ${confidence.measures.length} measures, listed below.`} color={LEVEL_COLOR[confidence.level]} />
      </dl>
      {difference !== null && evidence.rangeLow !== null && evidence.rangeHigh !== null && (
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          The estimated value is a range, not a point: {formatCurrency(evidence.rangeLow)} to {formatCurrency(evidence.rangeHigh)}. Against that range the price difference runs from {formatSignedCurrency(assumptions.homeValue - evidence.rangeHigh)} to {formatSignedCurrency(assumptions.homeValue - evidence.rangeLow)}.
        </p>
      )}
      <div className={SPACE.split}>
        <div className="lg:col-span-6">{hasPrice ? <RiskReasons risk={risk} /> : <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Risk is graded once the asking price is entered.</p>}</div>
        <div className="lg:col-span-6"><ConfidenceMeasures confidence={confidence} isSampleData={evidence.isSampleData} /></div>
      </div>
    </section>
  );
}
