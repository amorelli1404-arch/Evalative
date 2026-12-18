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

import { calculateFinancing, calculateInvestmentVerdict, type CompProperty, type FinancingInputs } from "./premiumTypes";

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
  const perSqft = comps.filter((c) => c.included && c.sqft > 0).map((c) => c.salePrice / c.sqft);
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
  cashOnCashPercent: number;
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

export interface InvestmentAssessment {
  score: number;
  rating: AssessmentRating;
  /** True when a buy was capped at hold by low valuation reliability. */
  isCapped: boolean;
  reliability: AssessmentReliability;
  factors: AssessmentFactor[];
  positives: string[];
  risks: string[];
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

function formatPct(value: number): string {
  return `${Math.abs(value).toFixed(1)}%`;
}

function describeFindings(input: AssessmentInput, deltaPercent: number | null, reliability: AssessmentReliability) {
  const positives: string[] = [];
  const risks: string[] = [];

  if (deltaPercent !== null && deltaPercent >= NOTABLE_VALUE_GAP_PCT) {
    positives.push(`Asking price is ${formatPct(deltaPercent)} below the estimated market value.`);
  } else if (deltaPercent !== null && deltaPercent <= -NOTABLE_VALUE_GAP_PCT) {
    risks.push(`Asking price is ${formatPct(deltaPercent)} above the estimated market value.`);
  }

  if (input.monthlyCashFlow >= 0) {
    positives.push("Rent covers the mortgage and running costs at these assumptions.");
  } else {
    risks.push("Rent does not cover the mortgage and running costs -- the property needs topping up every month.");
  }

  if (input.grossYieldPercent >= STRONG_GROSS_YIELD_PCT) {
    positives.push(`Gross yield of ${input.grossYieldPercent.toFixed(1)}% is strong for a long-term rental.`);
  } else if (input.grossYieldPercent < WEAK_GROSS_YIELD_PCT) {
    risks.push(`Gross yield of ${input.grossYieldPercent.toFixed(1)}% leaves little room for vacancies or repairs.`);
  }

  if (input.dscr !== null && input.dscr < LENDER_MIN_DSCR) {
    risks.push(`Debt coverage of ${input.dscr.toFixed(2)}× is below the ${LENDER_MIN_DSCR.toFixed(2)}× lenders typically want.`);
  }

  if (reliability === "sample") {
    risks.push("These figures use sample data -- connect the real property before relying on them.");
  } else if (reliability === "low") {
    risks.push("Valuation confidence is limited, so the price comparison may move as more data arrives.");
  }

  return { positives, risks };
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
      measure: deltaPercent === null ? "No estimate" : `${deltaPercent >= 0 ? "+" : "−"}${formatPct(deltaPercent)} vs. asking`,
    },
    {
      key: "cash_flow",
      label: "Cash-on-cash return",
      points: scaled(input.cashOnCashPercent, CASH_ON_CASH_FLOOR_PCT, CASH_ON_CASH_CEILING_PCT, ASSESSMENT_MAX_POINTS.cashFlow),
      maxPoints: ASSESSMENT_MAX_POINTS.cashFlow,
      measure: `${input.cashOnCashPercent.toFixed(1)}% a year`,
    },
    {
      key: "yield",
      label: "Gross rental yield",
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
  const isCapped = uncappedRating === "buy" && reliability === "low";
  const rating: AssessmentRating = isCapped ? "hold" : uncappedRating;

  const { positives, risks } = describeFindings(input, deltaPercent, reliability);

  return { score, rating, isCapped, reliability, factors, positives, risks };
}

export const ASSESSMENT_THRESHOLDS = { buy: BUY_THRESHOLD, hold: HOLD_THRESHOLD } as const;
