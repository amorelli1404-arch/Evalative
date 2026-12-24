/**
 * lib/riskGrade.ts
 *
 * A plain risk grade for one deal: Low, Moderate or High, with the reasons
 * that produced it. Each reason reads one figure the workspace already
 * computes and adds points; the grade is the total. The thresholds are
 * Evalative's own judgment, stated beside the grade, not a market standard.
 * A figure that is missing adds nothing and is not read as zero.
 */

export type RiskGrade = "low" | "moderate" | "high";

export const RISK_GRADE_LABEL: Record<RiskGrade, string> = { low: "Low", moderate: "Moderate", high: "High" };

/** Total points at which the grade steps up. */
export const RISK_GRADE_THRESHOLDS = { moderate: 2, high: 5 } as const;

export const RISK_LIMITS = {
  /** Lenders commonly want net income of at least 1.2x the mortgage payments. */
  dscrComfort: 1.2,
  dscrCovering: 1,
  /** Asking price above the estimated value, in percent. */
  priceGapNotable: 3,
  priceGapLarge: 10,
  /** Loan as a share of the price, in percent. */
  loanToValueHigh: 80,
  loanToValueVeryHigh: 90,
} as const;

export interface RiskGradeInput {
  /** Rent less every cost and the mortgage, per month. */
  monthlyCashFlow: number;
  /** Net operating income / mortgage payments; null with no mortgage. */
  dscr: number | null;
  /** How far the asking price sits above the estimated value, in percent (negative when below); null with no estimate. */
  priceAboveValuePercent: number | null;
  /** Loan / purchase price, in percent; null with no price. */
  loanToValuePercent: number | null;
  /** The vacancy allowance in the model, in percent. */
  vacancyPercent: number;
}

export interface RiskFactor {
  id: "cash_flow" | "debt_cover" | "price_gap" | "leverage" | "vacancy";
  points: number;
  text: string;
}

export interface RiskAssessment {
  grade: RiskGrade;
  points: number;
  /** The reasons that added points, heaviest first. Empty for a deal with none. */
  factors: RiskFactor[];
}

function dollars(value: number): string {
  return `$${Math.round(Math.abs(value)).toLocaleString("en-US")}`;
}

function collectFactors(input: RiskGradeInput): RiskFactor[] {
  const factors: RiskFactor[] = [];
  if (input.monthlyCashFlow < 0) {
    factors.push({ id: "cash_flow", points: 2, text: `Rent falls ${dollars(input.monthlyCashFlow)} a month short of the costs, so you would add your own money.` });
  }
  if (input.dscr !== null && input.dscr < RISK_LIMITS.dscrCovering) {
    factors.push({ id: "debt_cover", points: 2, text: `Net income covers ${input.dscr.toFixed(2)}x the mortgage payments, less than the payments themselves.` });
  } else if (input.dscr !== null && input.dscr < RISK_LIMITS.dscrComfort) {
    factors.push({ id: "debt_cover", points: 1, text: `Net income covers ${input.dscr.toFixed(2)}x the mortgage payments, below the ${RISK_LIMITS.dscrComfort.toFixed(2)}x lenders usually want.` });
  }
  const gap = input.priceAboveValuePercent;
  if (gap !== null && gap > RISK_LIMITS.priceGapLarge) {
    factors.push({ id: "price_gap", points: 2, text: `The asking price is ${gap.toFixed(1)}% above the estimated value.` });
  } else if (gap !== null && gap > RISK_LIMITS.priceGapNotable) {
    factors.push({ id: "price_gap", points: 1, text: `The asking price is ${gap.toFixed(1)}% above the estimated value.` });
  }
  const ltv = input.loanToValuePercent;
  if (ltv !== null && ltv > RISK_LIMITS.loanToValueVeryHigh) {
    factors.push({ id: "leverage", points: 2, text: `The loan is ${Math.round(ltv)}% of the price, so a small fall in value would leave you owning nothing.` });
  } else if (ltv !== null && ltv > RISK_LIMITS.loanToValueHigh) {
    factors.push({ id: "leverage", points: 1, text: `The loan is ${Math.round(ltv)}% of the price, so only a small part of the home is yours.` });
  }
  if (input.vacancyPercent <= 0) {
    factors.push({ id: "vacancy", points: 1, text: "No empty months are counted, so the figures assume a tenant all year." });
  }
  return factors;
}

export function gradeRisk(input: RiskGradeInput): RiskAssessment {
  const factors = collectFactors(input).sort((a, b) => b.points - a.points);
  const points = factors.reduce((total, factor) => total + factor.points, 0);
  const grade: RiskGrade = points >= RISK_GRADE_THRESHOLDS.high ? "high" : points >= RISK_GRADE_THRESHOLDS.moderate ? "moderate" : "low";
  return { grade, points, factors };
}
