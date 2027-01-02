/**
 * lib/workspaceAnalytics.ts
 *
 * Pure, dependency-light analytics behind the property workspace's Overview
 * and Valuation sections. Everything here is a deterministic function of
 * numbers the dashboard already has -- the shared assumptions, the real or
 * sample comparables, and the real AVM when a property is synced. Nothing
 * is fetched or invented here.
 *
 * Kept separate from lib/premiumTypes.ts (already near its size ceiling)
 * but built on its formulas rather than re-deriving them: financing comes
 * from calculateFinancing, the price-vs-value delta from
 * calculateInvestmentVerdict.
 */

import { calculateFinancing, calculateInvestmentVerdict, countsTowardEstimate, type CompProperty, type FinancingInputs } from "./premiumTypes";

// ---------------------------------------------------------------------------
// Yield metrics
// ---------------------------------------------------------------------------

export interface YieldMetrics {
  /** Rent at full occupancy for a year. */
  annualRent: number;
  vacancyLossAnnual: number;
  /** Rent actually collected after vacancy. */
  effectiveGrossIncome: number;
  managementAnnual: number;
  /** Tax, insurance, HOA and maintenance -- the fixed costs of owning, before the mortgage. */
  annualOperatingCosts: number;
  /** Effective income - management - operating costs. Before mortgage payments. */
  noiAnnual: number;
  annualDebtService: number;
  /** Full-occupancy rent / purchase price. Always before costs. */
  grossYieldPercent: number;
  /** NOI / purchase price. */
  capRatePercent: number;
  /** NOI / total acquisition cost (price + closing + renovation) when given, else / price. */
  netYieldPercent: number;
  /** NOI / annual debt service; null when there is no mortgage. */
  dscr: number | null;
  /**
   * Occupancy at which collected rent (net of management) covers operating
   * costs and the mortgage. Over 100% means it never breaks even. Null with no rent.
   */
  breakEvenOccupancyPercent: number | null;
}

export function calculateYieldMetrics(inputs: FinancingInputs, totalAcquisitionCost?: number): YieldMetrics {
  const financing = calculateFinancing(inputs);
  const annualRent = inputs.monthlyRentalEstimate * 12;
  const vacancyLossAnnual = financing.monthlyVacancyLoss * 12;
  const effectiveGrossIncome = annualRent - vacancyLossAnnual;
  const managementAnnual = financing.monthlyManagement * 12;
  const annualOperatingCosts =
    (financing.monthlyHoa + financing.monthlyInsurance + financing.monthlyMaintenance + financing.monthlyPropertyTax) * 12;
  const noiAnnual = effectiveGrossIncome - managementAnnual - annualOperatingCosts;
  const annualDebtService = financing.monthlyMortgagePayment * 12;
  const hasPrice = inputs.purchasePrice > 0;
  const yieldBase = totalAcquisitionCost !== undefined && totalAcquisitionCost > 0 ? totalAcquisitionCost : inputs.purchasePrice;
  const managementShare = (inputs.managementPercent ?? 0) / 100;
  const rentAfterManagement = annualRent * (1 - managementShare);

  return {
    annualRent,
    vacancyLossAnnual,
    effectiveGrossIncome,
    managementAnnual,
    annualOperatingCosts,
    noiAnnual,
    annualDebtService,
    grossYieldPercent: hasPrice ? (annualRent / inputs.purchasePrice) * 100 : 0,
    capRatePercent: hasPrice ? (noiAnnual / inputs.purchasePrice) * 100 : 0,
    netYieldPercent: yieldBase > 0 ? (noiAnnual / yieldBase) * 100 : 0,
    dscr: annualDebtService > 0 ? noiAnnual / annualDebtService : null,
    breakEvenOccupancyPercent:
      rentAfterManagement > 0 ? ((annualOperatingCosts + annualDebtService) / rentAfterManagement) * 100 : null,
  };
}

// ---------------------------------------------------------------------------
// Acquisition costs
// ---------------------------------------------------------------------------

export interface AcquisitionInput {
  purchasePrice: number;
  downPaymentPercent: number;
  closingCostPercent: number;
  renovationBudget: number;
}

export interface AcquisitionCosts {
  downPayment: number;
  loanAmount: number;
  closingCosts: number;
  renovationBudget: number;
  /** Cash needed on day one: deposit + closing costs + renovation. */
  totalCapitalRequired: number;
  /** Everything the property costs to acquire and prepare: price + closing + renovation. */
  totalAcquisitionCost: number;
}

export function calculateAcquisitionCosts(input: AcquisitionInput): AcquisitionCosts {
  const downPayment = input.purchasePrice * (input.downPaymentPercent / 100);
  const closingCosts = input.purchasePrice * (input.closingCostPercent / 100);
  return {
    downPayment,
    loanAmount: input.purchasePrice - downPayment,
    closingCosts,
    renovationBudget: input.renovationBudget,
    totalCapitalRequired: downPayment + closingCosts + input.renovationBudget,
    totalAcquisitionCost: input.purchasePrice + closingCosts + input.renovationBudget,
  };
}

// ---------------------------------------------------------------------------
// Comparable-implied value range
// ---------------------------------------------------------------------------

export interface CompImpliedRange {
  low: number;
  high: number;
  count: number;
}

/**
 * The value range the included comparables imply for the subject: the
 * lowest and highest comp price-per-sq-ft, each scaled to the subject's
 * living area. Same per-sq-ft basis as recalculateEstimateFromComps, so the
 * point estimate always sits inside this range.
 */
export function calculateCompImpliedRange(comps: CompProperty[], subjectSqft: number): CompImpliedRange | null {
  if (subjectSqft <= 0) return null;
  const perSqft = comps.filter(countsTowardEstimate).map((c) => c.salePrice / c.sqft);
  if (perSqft.length === 0) return null;
  return {
    low: Math.round(Math.min(...perSqft) * subjectSqft),
    high: Math.round(Math.max(...perSqft) * subjectSqft),
    count: perSqft.length,
  };
}

// ---------------------------------------------------------------------------
// Valuation spectrum geometry
// ---------------------------------------------------------------------------

export interface ValuationSpectrumInput {
  askingPrice: number;
  estimatedValue: number | null;
  rangeLow: number | null;
  rangeHigh: number | null;
  compLow: number | null;
  compHigh: number | null;
}

export interface ValuationSpectrum {
  domainMin: number;
  domainMax: number;
  askingPct: number;
  estimatePct: number | null;
  rangeLowPct: number | null;
  rangeHighPct: number | null;
  compLowPct: number | null;
  compHighPct: number | null;
  /** estimate - asking; positive = potential upside. */
  deltaAmount: number | null;
  deltaPercent: number | null;
}

const SPECTRUM_PADDING_RATIO = 0.06;
const SPECTRUM_MIN_HALF_SPAN_RATIO = 0.05;

export function buildValuationSpectrum(input: ValuationSpectrumInput): ValuationSpectrum {
  const values = [input.askingPrice, input.estimatedValue, input.rangeLow, input.rangeHigh, input.compLow, input.compHigh].filter(
    (v): v is number => v !== null && Number.isFinite(v),
  );
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = rawMax - rawMin;

  const domainMin = span > 0 ? rawMin - span * SPECTRUM_PADDING_RATIO : rawMin * (1 - SPECTRUM_MIN_HALF_SPAN_RATIO);
  const domainMax = span > 0 ? rawMax + span * SPECTRUM_PADDING_RATIO : rawMax * (1 + SPECTRUM_MIN_HALF_SPAN_RATIO);
  const width = domainMax - domainMin || 1;
  const pct = (v: number | null): number | null => (v === null ? null : ((v - domainMin) / width) * 100);

  const deltaAmount = input.estimatedValue === null ? null : input.estimatedValue - input.askingPrice;
  const deltaPercent = deltaAmount === null || input.askingPrice <= 0 ? null : (deltaAmount / input.askingPrice) * 100;

  return {
    domainMin,
    domainMax,
    askingPct: pct(input.askingPrice) as number,
    estimatePct: pct(input.estimatedValue),
    rangeLowPct: pct(input.rangeLow),
    rangeHighPct: pct(input.rangeHigh),
    compLowPct: pct(input.compLow),
    compHighPct: pct(input.compHigh),
    deltaAmount,
    deltaPercent,
  };
}

// ---------------------------------------------------------------------------
// Investment assessment
//
// A transparent 0-100 score from three factors the user can see and change:
// price vs. estimated value, cash-on-cash return and gross yield. Each maps
// linearly between a floor (0 points) and a ceiling (full points); a factor
// with no data is excluded and the total rescaled, never guessed. The band
// edges are judgment calls documented here, not market data.
// ---------------------------------------------------------------------------

export const ASSESSMENT_MAX_POINTS = { valuation: 35, cashFlow: 35, yield: 30 } as const;

const VALUE_DELTA_FLOOR_PCT = -15;
const VALUE_DELTA_CEILING_PCT = 15;
const CASH_ON_CASH_FLOOR_PCT = -6;
const CASH_ON_CASH_CEILING_PCT = 10;
const GROSS_YIELD_FLOOR_PCT = 3;
const GROSS_YIELD_CEILING_PCT = 10;

const BUY_THRESHOLD = 65;
const HOLD_THRESHOLD = 45;

const NOTABLE_VALUE_GAP_PCT = 3;
const STRONG_GROSS_YIELD_PCT = 7;
const WEAK_GROSS_YIELD_PCT = 5;
const LENDER_MIN_DSCR = 1.2;
const HIGH_CONFIDENCE = 0.8;
const MEDIUM_CONFIDENCE = 0.5;

export type AssessmentRating = "buy" | "hold" | "avoid";
export type AssessmentReliability = "high" | "medium" | "low" | "sample";

export interface AssessmentInput {
  askingPrice: number;
  estimatedValue: number | null;
  valuationConfidence: number | null;
  isSampleData: boolean;
  monthlyCashFlow: number;
  /** Null when no cash is invested; the factor is then scored on whether rent covers the costs. */
  cashOnCashPercent: number | null;
  grossYieldPercent: number;
  dscr: number | null;
}

export interface AssessmentFactor {
  key: "valuation" | "cash_flow" | "yield";
  label: string;
  /** null when the factor had no data and was excluded. */
  points: number | null;
  maxPoints: number;
  measure: string;
}

export type AssessmentFindingKey = "value_gap" | "cash_flow" | "yield" | "debt_cover" | "reliability";

/** One plain-language finding behind the rating. `text` is the exact string in `positives` or `risks`. */
export interface AssessmentFinding {
  key: AssessmentFindingKey;
  direction: "for" | "against";
  text: string;
}

export interface InvestmentAssessment {
  score: number;
  rating: AssessmentRating;
  /** True when a buy was capped at hold: the valuation reliability is low, or the figures are sample data. The score is not changed. */
  isCapped: boolean;
  /** Why the buy was capped, as a sentence; null when it was not. */
  capReason: string | null;
  reliability: AssessmentReliability;
  factors: AssessmentFactor[];
  positives: string[];
  risks: string[];
  /** The same findings as `positives` and `risks`, in the same order, with the subject each one is about. */
  findings: AssessmentFinding[];
}

function scaled(value: number, floor: number, ceiling: number, maxPoints: number): number {
  const ratio = Math.min(1, Math.max(0, (value - floor) / (ceiling - floor)));
  return Math.round(maxPoints * ratio * 10) / 10;
}

function reliabilityOf(input: AssessmentInput): AssessmentReliability {
  if (input.isSampleData) return "sample";
  if (input.estimatedValue === null || input.valuationConfidence === null) return "low";
  if (input.valuationConfidence >= HIGH_CONFIDENCE) return "high";
  if (input.valuationConfidence >= MEDIUM_CONFIDENCE) return "medium";
  return "low";
}

/**
 * Why a buy is reported as hold, by the reliability that caused it. A buy is
 * only ever shown on real figures with a valuation that can carry it.
 */
export const ASSESSMENT_CAP_REASON: Record<"low" | "sample", string> = {
  low: "There is too little evidence for the property's value to say Buy.",
  sample: "These are example figures, not a real property, so we can't say Buy.",
};

function capReasonFor(uncappedRating: AssessmentRating, reliability: AssessmentReliability): string | null {
  if (uncappedRating !== "buy") return null;
  return reliability === "low" || reliability === "sample" ? ASSESSMENT_CAP_REASON[reliability] : null;
}

function formatPct(value: number): string {
  return `${Math.abs(value).toFixed(1)}%`;
}

function describeFindings(input: AssessmentInput, deltaPercent: number | null, reliability: AssessmentReliability): AssessmentFinding[] {
  const findings: AssessmentFinding[] = [];
  const positive = (key: AssessmentFindingKey, text: string) => findings.push({ key, direction: "for", text });
  const risk = (key: AssessmentFindingKey, text: string) => findings.push({ key, direction: "against", text });

  if (deltaPercent !== null && deltaPercent >= NOTABLE_VALUE_GAP_PCT) {
    positive("value_gap", `The estimated market value is ${formatPct(deltaPercent)} above the list price.`);
  } else if (deltaPercent !== null && deltaPercent <= -NOTABLE_VALUE_GAP_PCT) {
    risk("value_gap", `The estimated market value is ${formatPct(deltaPercent)} below the list price.`);
  }

  if (input.monthlyCashFlow >= 0) {
    positive("cash_flow", "The rent covers the mortgage and running costs.");
  } else {
    risk("cash_flow", "The rent does not cover the mortgage and running costs, so the owner would add money every month.");
  }

  if (input.grossYieldPercent >= STRONG_GROSS_YIELD_PCT) {
    positive("yield", `A year of rent is ${input.grossYieldPercent.toFixed(1)}% of the price, which is strong for a rental property.`);
  } else if (input.grossYieldPercent < WEAK_GROSS_YIELD_PCT) {
    risk("yield", `A year of rent is only ${input.grossYieldPercent.toFixed(1)}% of the price, which leaves little for empty months or repairs.`);
  }

  if (input.dscr !== null && input.dscr < LENDER_MIN_DSCR) {
    risk("debt_cover", `The rent left after running costs covers the mortgage ${input.dscr.toFixed(2)} times (DSCR). Lenders usually want ${LENDER_MIN_DSCR.toFixed(2)} or more.`);
  }

  if (reliability === "sample") {
    risk("reliability", "These figures use sample data. Check them against the real property before relying on them.");
  } else if (reliability === "low") {
    risk("reliability", "The property's value is only a rough estimate, so this may change as more data arrives.");
  }

  return findings;
}

/**
 * With no cash invested there is no percentage to score, but leaving the
 * factor out would rate a fully borrowed purchase above the same one with a
 * deposit. So the sign of the cash flow decides: none, the 0% score, or full.
 */
function cashFlowPoints(input: AssessmentInput): number {
  const max = ASSESSMENT_MAX_POINTS.cashFlow;
  if (input.cashOnCashPercent !== null) return scaled(input.cashOnCashPercent, CASH_ON_CASH_FLOOR_PCT, CASH_ON_CASH_CEILING_PCT, max);
  if (input.monthlyCashFlow === 0) return scaled(0, CASH_ON_CASH_FLOOR_PCT, CASH_ON_CASH_CEILING_PCT, max);
  return input.monthlyCashFlow > 0 ? max : 0;
}

function cashFlowMeasure(input: AssessmentInput): string {
  if (input.cashOnCashPercent !== null) return `${input.cashOnCashPercent.toFixed(1).replace("-", "−")}% a year`;
  const monthly = Math.round(input.monthlyCashFlow);
  return `No cash invested, ${monthly < 0 ? "−" : ""}$${Math.abs(monthly).toLocaleString("en-US")}/mo`;
}

export function calculateInvestmentAssessment(input: AssessmentInput): InvestmentAssessment {
  const deltaPercent =
    input.estimatedValue === null
      ? null
      : calculateInvestmentVerdict(input.askingPrice, input.estimatedValue, input.valuationConfidence).deltaPercent;

  const factors: AssessmentFactor[] = [
    {
      key: "valuation",
      label: "Price vs. value",
      points:
        deltaPercent === null
          ? null
          : scaled(deltaPercent, VALUE_DELTA_FLOOR_PCT, VALUE_DELTA_CEILING_PCT, ASSESSMENT_MAX_POINTS.valuation),
      maxPoints: ASSESSMENT_MAX_POINTS.valuation,
      measure: deltaPercent === null ? "No estimate" : `${deltaPercent >= 0 ? "+" : "−"}${formatPct(deltaPercent)} vs. list price`,
    },
    {
      key: "cash_flow",
      label: "Cash-on-cash return",
      points: cashFlowPoints(input),
      maxPoints: ASSESSMENT_MAX_POINTS.cashFlow,
      measure: cashFlowMeasure(input),
    },
    {
      key: "yield",
      label: "Gross yield",
      points: scaled(input.grossYieldPercent, GROSS_YIELD_FLOOR_PCT, GROSS_YIELD_CEILING_PCT, ASSESSMENT_MAX_POINTS.yield),
      maxPoints: ASSESSMENT_MAX_POINTS.yield,
      measure: `${input.grossYieldPercent.toFixed(1)}%`,
    },
  ];

  const scored = factors.filter((f) => f.points !== null);
  const earned = scored.reduce((sum, f) => sum + (f.points as number), 0);
  const available = scored.reduce((sum, f) => sum + f.maxPoints, 0);
  const score = available > 0 ? Math.round((earned / available) * 100) : 0;

  const reliability = reliabilityOf(input);
  const uncappedRating: AssessmentRating = score >= BUY_THRESHOLD ? "buy" : score >= HOLD_THRESHOLD ? "hold" : "avoid";
  const capReason = capReasonFor(uncappedRating, reliability);
  const isCapped = capReason !== null;
  const rating: AssessmentRating = isCapped ? "hold" : uncappedRating;

  const findings = describeFindings(input, deltaPercent, reliability);
  const positives = findings.filter((f) => f.direction === "for").map((f) => f.text);
  const risks = findings.filter((f) => f.direction === "against").map((f) => f.text);

  return { score, rating, isCapped, capReason, reliability, factors, positives, risks, findings };
}

export const ASSESSMENT_THRESHOLDS = { buy: BUY_THRESHOLD, hold: HOLD_THRESHOLD } as const;

// ---------------------------------------------------------------------------
// Reading the assessment: strongest reasons and main risks
//
// Selections over what calculateInvestmentAssessment already returned. No
// figure is recomputed here; the full lists stay on the assessment itself.
// ---------------------------------------------------------------------------

export const STRONGEST_REASON_LIMIT = 3;
export const MAIN_RISK_LIMIT = 3;

const NEUTRAL_SHARE = 0.5;

export interface AssessmentReason {
  factorKey: AssessmentFactor["key"];
  label: string;
  /** "for" when the factor earned at least half its points, otherwise "against". */
  direction: "for" | "against";
  points: number;
  maxPoints: number;
  /** Points won or lost against a neutral half score. The ranking key. */
  weight: number;
  measure: string;
  /** Ready-to-print line, e.g. "Cash-on-cash return pulls the score down: −2.1% a year." */
  text: string;
}

/**
 * Every scored factor as a reason, strongest first. Strength is how far the
 * factor sits from a neutral half score, in points, so a heavily weighted
 * factor that went badly outranks a lightly weighted one that went well.
 * Factors excluded for lack of data are left out; ties keep factor order.
 */
export function rankAssessmentReasons(assessment: InvestmentAssessment): AssessmentReason[] {
  const entries: { reason: AssessmentReason; order: number }[] = [];
  assessment.factors.forEach((factor, order) => {
    if (factor.points === null) return;
    const neutral = factor.maxPoints * NEUTRAL_SHARE;
    const direction = factor.points >= neutral ? "for" : "against";
    const reason: AssessmentReason = {
      factorKey: factor.key,
      label: factor.label,
      direction,
      points: factor.points,
      maxPoints: factor.maxPoints,
      weight: Math.abs(factor.points - neutral),
      measure: factor.measure,
      text: `${factor.label} ${EFFECT_COPY[direction]}: ${factor.measure}.`,
    };
    entries.push({ reason, order });
  });
  return entries.sort((a, b) => b.reason.weight - a.reason.weight || a.order - b.order).map((entry) => entry.reason);
}

const EFFECT_COPY = { for: "lifts the score", against: "pulls the score down" } as const;

/** The strongest reasons behind the rating, at most `limit`. Fewer when factors had no data. */
export function selectStrongestReasons(assessment: InvestmentAssessment, limit: number = STRONGEST_REASON_LIMIT): AssessmentReason[] {
  return rankAssessmentReasons(assessment).slice(0, Math.max(0, Math.floor(limit)));
}

/**
 * Order in which risks are shown when there is only room for a few. Doubt
 * about the figures themselves comes first, because it qualifies every other
 * finding; then money leaving each month, then lender cover, price and yield.
 */
const RISK_PRIORITY: AssessmentFindingKey[] = ["reliability", "cash_flow", "debt_cover", "value_gap", "yield"];

/** The risks that matter most, at most `limit`. The full list stays on `assessment.risks`. */
export function selectMainRisks(assessment: InvestmentAssessment, limit: number = MAIN_RISK_LIMIT): AssessmentFinding[] {
  return assessment.findings
    .filter((finding) => finding.direction === "against")
    .map((finding, order) => ({ finding, order }))
    .sort((a, b) => RISK_PRIORITY.indexOf(a.finding.key) - RISK_PRIORITY.indexOf(b.finding.key) || a.order - b.order)
    .slice(0, Math.max(0, Math.floor(limit)))
    .map((entry) => entry.finding);
}

// ---------------------------------------------------------------------------
// Rounding estimates
// ---------------------------------------------------------------------------

/**
 * How coarsely an estimated dollar figure is shown, by its size. An estimate
 * built from a handful of comparables or an automated model is not accurate
 * to the dollar, so it is shown to roughly three significant figures:
 *   under $10,000        -> nearest $100
 *   $10,000 to $999,999  -> nearest $1,000
 *   $1,000,000 and over  -> nearest $5,000
 * Figures the user typed in (asking price, rent) are never rounded this way.
 */
export const ESTIMATE_ROUNDING_STEPS: readonly { below: number; step: number }[] = [
  { below: 10_000, step: 100 },
  { below: 1_000_000, step: 1_000 },
  { below: Number.POSITIVE_INFINITY, step: 5_000 },
];

export function estimateRoundingStep(value: number): number {
  const size = Math.abs(value);
  const band = ESTIMATE_ROUNDING_STEPS.find((entry) => size < entry.below);
  return (band ?? ESTIMATE_ROUNDING_STEPS[ESTIMATE_ROUNDING_STEPS.length - 1]).step;
}

/**
 * An estimate rounded for display by ESTIMATE_ROUNDING_STEPS. Works for
 * negative amounts (a shortfall or a fall in value) by rounding the size and
 * keeping the sign. Display only: calculations keep the unrounded figure.
 */
export function roundEstimate(value: number): number {
  if (!Number.isFinite(value)) return value;
  const step = estimateRoundingStep(value);
  const rounded = Math.round(Math.abs(value) / step) * step;
  return value < 0 && rounded !== 0 ? -rounded : rounded;
}
