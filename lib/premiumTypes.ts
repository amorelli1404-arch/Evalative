/**
 * lib/premiumTypes.ts
 *
 * Shared types and deterministic calculation functions for the 5 premium
 * dashboard features. Follows the same principle as core/roi_engine.py on
 * the backend: every number here comes from an actual formula applied to
 * actual input values, never a hardcoded "looks realistic" placeholder
 * presented as if it were real data. Where real data doesn't exist yet
 * (comps, neighborhood scores), the calling component is responsible for
 * clearly labeling it as example/sample data -- these functions just do
 * correct math on whatever numbers they're given.
 */

import { addedAlongTheWay, compoundedYears, earningsOnMoneyKept, ownershipPaid, type MonthlyMoney, type YearlyGrowth } from "./holdingYears";
import { NATIONAL_KITCHEN_RECOUP_RATE } from "./kitchenRenovation/valueImpact";

// ---------------------------------------------------------------------------
// Feature 1: Financial & ROI Modeling
// ---------------------------------------------------------------------------

export type ProjectType = "kitchen_minor" | "kitchen_major" | "bathroom" | "addition" | "curb_appeal";

export interface ProjectROI {
  type: ProjectType;
  label: string;
  costEstimate: number;
  valueAdded: number;
  roiPercent: number;
}

export interface FinancingInputs {
  purchasePrice: number;
  interestRatePercent: number;
  loanTermYears: number;
  downPaymentPercent: number;
  annualHoa: number;
  annualInsurance: number;
  annualMaintenancePercent: number;
  annualPropertyTaxPercent: number;
  monthlyRentalEstimate: number;
  /** Share of rent lost to empty months (%). Omitted = 0, the original behavior. */
  vacancyPercent?: number;
  /** Management fee as a share of rent actually collected (%). Omitted = 0. */
  managementPercent?: number;
}

export interface FinancingOutput {
  loanAmount: number;
  monthlyMortgagePayment: number;
  monthlyHoa: number;
  monthlyInsurance: number;
  monthlyMaintenance: number;
  monthlyPropertyTax: number;
  /** Costs of owning (mortgage, HOA, insurance, upkeep, tax) -- no vacancy or management, so owner-occupier comparisons stay valid. */
  totalMonthlyCost: number;
  monthlyVacancyLoss: number;
  monthlyManagement: number;
  /** Rent - vacancy - management - ownership costs: the landlord's monthly cash flow. */
  monthlyRentalYield: number;
  breakEven: boolean;
}

export function calculateMonthlyMortgagePayment(loanAmount: number, annualRatePercent: number, termYears: number): number {
  const monthlyRate = annualRatePercent / 100 / 12;
  const numPayments = termYears * 12;
  if (monthlyRate === 0) return loanAmount / numPayments;
  const numerator = monthlyRate * Math.pow(1 + monthlyRate, numPayments);
  const denominator = Math.pow(1 + monthlyRate, numPayments) - 1;
  return loanAmount * (numerator / denominator);
}

export function calculateFinancing(inputs: FinancingInputs): FinancingOutput {
  const downPayment = inputs.purchasePrice * (inputs.downPaymentPercent / 100);
  const loanAmount = inputs.purchasePrice - downPayment;
  const monthlyMortgagePayment = calculateMonthlyMortgagePayment(loanAmount, inputs.interestRatePercent, inputs.loanTermYears);
  const monthlyHoa = inputs.annualHoa / 12;
  const monthlyInsurance = inputs.annualInsurance / 12;
  const monthlyMaintenance = (inputs.purchasePrice * (inputs.annualMaintenancePercent / 100)) / 12;
  const monthlyPropertyTax = (inputs.purchasePrice * (inputs.annualPropertyTaxPercent / 100)) / 12;
  const totalMonthlyCost = monthlyMortgagePayment + monthlyHoa + monthlyInsurance + monthlyMaintenance + monthlyPropertyTax;
  const monthlyVacancyLoss = inputs.monthlyRentalEstimate * ((inputs.vacancyPercent ?? 0) / 100);
  const monthlyManagement = (inputs.monthlyRentalEstimate - monthlyVacancyLoss) * ((inputs.managementPercent ?? 0) / 100);
  const monthlyRentalYield = inputs.monthlyRentalEstimate - monthlyVacancyLoss - monthlyManagement - totalMonthlyCost;

  return {
    loanAmount,
    monthlyMortgagePayment,
    monthlyHoa,
    monthlyInsurance,
    monthlyMaintenance,
    monthlyPropertyTax,
    totalMonthlyCost,
    monthlyVacancyLoss,
    monthlyManagement,
    monthlyRentalYield,
    breakEven: monthlyRentalYield >= 0,
  };
}

export const PROJECT_TYPES: ProjectType[] = ["kitchen_minor", "kitchen_major", "bathroom", "addition", "curb_appeal"];

/**
 * National recoup rates and typical project costs, each with its published
 * source. Figures were read on the source pages on 2026-12-18:
 *   - COST_VS_VALUE_2024: Zonda's 2024 Cost vs. Value report, US national
 *     averages for midrange projects, as published by the Journal of Light
 *     Construction. Resale value is estimated by real-estate professionals.
 *   - OUTDOOR_FEATURES_2023: the NAR / NALP 2023 Remodeling Impact Report:
 *     Outdoor Features. Costs are landscape professionals' estimates and
 *     recovery is REALTORS' estimate -- opinion surveys, not sale records.
 * The kitchen rates live in lib/kitchenRenovation/valueImpact.ts so this
 * page and the Kitchen cost estimate cannot disagree.
 */
export const COST_VS_VALUE_2024 = { name: "Zonda 2024 Cost vs. Value report (national, midrange)", url: "https://www.jlconline.com/cost-vs-value/2024/national/" } as const;
export const OUTDOOR_FEATURES_2023 = { name: "NAR / NALP 2023 Remodeling Impact Report: Outdoor Features (estimates by landscape professionals and REALTORS)", url: "https://www.nar.realtor/research-and-statistics/research-reports/remodeling-impact-report-outdoor-features" } as const;

export interface ProjectBenchmark {
  label: string;
  recoupRate: number;
  baselineCost: number;
  source: { name: string; url: string };
}

export const NATIONAL_ROI_BY_PROJECT: Record<ProjectType, ProjectBenchmark> = {
  kitchen_minor: { label: "Minor Kitchen Remodel", recoupRate: NATIONAL_KITCHEN_RECOUP_RATE.minor, baselineCost: 27492, source: COST_VS_VALUE_2024 },
  kitchen_major: { label: "Major Kitchen Remodel", recoupRate: NATIONAL_KITCHEN_RECOUP_RATE.major, baselineCost: 79982, source: COST_VS_VALUE_2024 },
  bathroom: { label: "Bathroom Remodel", recoupRate: 0.737, baselineCost: 25251, source: COST_VS_VALUE_2024 },
  addition: { label: "Primary Suite Addition", recoupRate: 0.355, baselineCost: 164649, source: COST_VS_VALUE_2024 },
  curb_appeal: { label: "Landscape Upgrade (Curb Appeal)", recoupRate: 1.0, baselineCost: 9000, source: OUTDOOR_FEATURES_2023 },
};

export function calculateProjectROI(type: ProjectType, costOverride?: number): ProjectROI {
  const base = NATIONAL_ROI_BY_PROJECT[type];
  const costEstimate = costOverride ?? base.baselineCost;
  const valueAdded = Math.round(costEstimate * base.recoupRate);
  // A zero or negative cost would divide by zero and render "NaN%".
  const roiPercent = costEstimate > 0 ? Math.round((valueAdded / costEstimate) * 1000) / 10 : 0;
  return { type, label: base.label, costEstimate, valueAdded, roiPercent };
}

// ---------------------------------------------------------------------------
// Feature 2: Comparative Market Analysis
// ---------------------------------------------------------------------------

export interface CompProperty {
  id: string;
  addressLabel: string;
  salePrice: number;
  sqft: number;
  /** Null when the listing did not report it. */
  daysOnMarket: number | null;
  distanceMiles: number | null;
  saleDate: string;
  included: boolean;
}

export interface PriceTrendPoint {
  year: number;
  estimatedValue: number;
}

/** Ticked, and with a size: without one (0) there is no price per sq ft to average. */
export const countsTowardEstimate = (comp: CompProperty): boolean => comp.included && comp.sqft > 0;

/** Why the estimate uses fewer comparables than are ticked, or null when it uses them all. */
export function missingSizeNote(comps: CompProperty[]): string | null {
  const ticked = comps.filter((comp) => comp.included).length;
  const withoutSize = ticked - comps.filter(countsTowardEstimate).length;
  if (withoutSize === 0) return null;
  if (withoutSize === ticked) return "No ticked comparable has a size listed, so no estimate is shown.";
  return withoutSize === 1
    ? "1 ticked comparable has no size listed, so it is left out of the estimate."
    : `${withoutSize} ticked comparables have no size listed, so they are left out of the estimate.`;
}

export function recalculateEstimateFromComps(comps: CompProperty[], subjectSqft: number): number | null {
  const usable = comps.filter(countsTowardEstimate);
  if (usable.length === 0) return null;
  const avgPricePerSqft = usable.reduce((sum, c) => sum + c.salePrice / c.sqft, 0) / usable.length;
  return Math.round(avgPricePerSqft * subjectSqft);
}

// ---------------------------------------------------------------------------
// Feature 3: What-If Scenario Builder
// ---------------------------------------------------------------------------

export interface ScenarioInputs {
  interestRateDeltaPercent: number;
  holdingPeriodYears: number;
  marketAdjustmentPercent: number;
  occupancyRatePercent: number;
}

export type VerdictOutcome = "sell_now" | "rent_out" | "hold" | "renovate_now" | "wait";

export interface ScenarioOutput {
  verdict: VerdictOutcome;
  verdictLabel: string;
  projectedMonthlyNet: number;
}

/**
 * Stress-tests the user's own property: the mortgage is re-priced at the
 * shifted rate with the real amortization formula, and rent is scaled by
 * occupancy and the market adjustment, less the management fee. At the
 * model's own vacancy and no shifts this is exactly its monthly cash flow.
 */
export function calculateScenarioOutcome(inputs: ScenarioInputs, base: FinancingInputs): ScenarioOutput {
  const effectiveRate = Math.max(0, base.interestRatePercent + inputs.interestRateDeltaPercent);
  const monthlyCost = calculateFinancing({ ...base, interestRatePercent: effectiveRate }).totalMonthlyCost;
  const adjustedRent = base.monthlyRentalEstimate * (inputs.occupancyRatePercent / 100) * (1 + inputs.marketAdjustmentPercent / 100);
  const rentAfterManagement = adjustedRent * (1 - (base.managementPercent ?? 0) / 100);
  const projectedMonthlyNet = Math.round(rentAfterManagement - monthlyCost);

  let verdict: VerdictOutcome;
  let verdictLabel: string;

  if (projectedMonthlyNet > 200 && inputs.occupancyRatePercent >= 90) {
    verdict = "rent_out";
    verdictLabel = "Rent it out";
  } else if (inputs.marketAdjustmentPercent <= -6) {
    verdict = "wait";
    verdictLabel = "Wait and monitor";
  } else if (projectedMonthlyNet < -100) {
    verdict = "sell_now";
    verdictLabel = "Sell now";
  } else {
    verdict = "hold";
    verdictLabel = "Hold steady";
  }

  return { verdict, verdictLabel, projectedMonthlyNet };
}

// ---------------------------------------------------------------------------
// Feature 5: Neighborhood & Market Analytics
// ---------------------------------------------------------------------------

export interface NeighborhoodScores {
  walkScore: number;
  transitScore: number;
  schoolRating: number;
  zoning: string;
}

export type InventoryLevel = "low" | "medium" | "high";

export interface MarketVelocity {
  medianDaysOnMarket: number;
  daysOnMarketTrend: "rising" | "falling" | "stable";
  inventoryLevel: InventoryLevel;
  priceCutsPercent: number;
}

// ---------------------------------------------------------------------------
// Max Feature: Automated Capital Decision & Confidence-Scoring Engine
// ---------------------------------------------------------------------------

export interface CapitalDecisionInputs {
  homeValue: number;
  monthlyRent: number;
  monthlyOwnCost: number; // mortgage + tax + insurance + maintenance, in the first year
  /** The part of monthlyOwnCost that never rises, and stops when the loan is paid off. */
  monthlyMortgagePayment: number;
  loanTermYears: number;
  /** Rent and running costs rise by these every year. */
  growth: YearlyGrowth;
  /** Down payment and closing costs: what a buyer pays at the start, and somebody who goes on renting can invest. */
  upFrontCash: number;
  annualAppreciationPercent: number;
  holdingYears: number;
  sellingCostPercent: number; // agent commission + closing at eventual sale
  /** Rent left after empty months and the management fee. A landlord's income; an owner-occupier has neither cost. */
  monthlyRentCollected: number;
  /** What is owed today, and what will still be owed at the end of the hold. */
  loanBalanceNow: number;
  loanBalanceAtExit: number;
  /** One-off costs of buying (closing costs). Omitted = 0, the original behavior. Only rent-vs-buy pays them. */
  purchaseClosingCosts?: number;
}

/** How far apart the two paths are, against the larger of them. Either can be zero or negative once loans are counted. */
function relativeGap(advantage: number, a: number, b: number): number {
  return Math.abs(advantage) / Math.max(1, Math.abs(a), Math.abs(b));
}

export interface CapitalDecisionOutput {
  scenario: "rent_vs_buy" | "sell_vs_rent";
  recommendedAction: string;
  confidenceScore: number;
  netAdvantage: number; // positive = recommended action is better by this $ amount
  reasoning: string;
}

/** Every figure the rent-vs-buy comparison is made of, so a breakdown and the verdict can never disagree. */
export interface RentVsBuyBreakdown {
  /** The rent paid. */
  totalRentCost: number;
  /** What the money kept by renting earns, at REINVESTMENT_RETURN_PERCENT. Negative when renting is the dearer of the two month by month. */
  investmentEarnings: number;
  /** The rent paid, less those earnings. */
  netRentCost: number;
  futureValue: number;
  equityGained: number;
  sellingCosts: number;
  principalRepaid: number;
  ownershipPayments: number;
  closingCosts: number;
  /** Net cost of buying: payments and one-off costs, less the principal repaid and the value gained. */
  totalBuyCost: number;
}

/** Assumed yearly return on money invested instead of put into the home; the backend's ALTERNATIVE_INVESTMENT_ANNUAL_RETURN_PCT. */
export const REINVESTMENT_RETURN_PERCENT = 5.0;

/** The monthly money of one path, with the rent that path pays or collects. */
const monthlyMoney = (inputs: CapitalDecisionInputs, rent: number): MonthlyMoney => ({
  rent,
  runningCosts: inputs.monthlyOwnCost - inputs.monthlyMortgagePayment,
  mortgagePayment: inputs.monthlyMortgagePayment,
  loanTermYears: inputs.loanTermYears,
});

export function rentVsBuyBreakdown(inputs: CapitalDecisionInputs): RentVsBuyBreakdown {
  const monthly = monthlyMoney(inputs, inputs.monthlyRent);
  const totalRentCost = inputs.monthlyRent * 12 * compoundedYears(inputs.growth.rentPercent, inputs.holdingYears);
  const investmentEarnings = earningsOnMoneyKept(inputs.upFrontCash, monthly, inputs.growth, inputs.holdingYears, REINVESTMENT_RETURN_PERCENT);
  const netRentCost = totalRentCost - investmentEarnings;
  const appreciationFactor = Math.pow(1 + inputs.annualAppreciationPercent / 100, inputs.holdingYears);
  const futureValue = inputs.homeValue * appreciationFactor;
  const equityGained = futureValue - inputs.homeValue;
  const sellingCosts = futureValue * (inputs.sellingCostPercent / 100);
  // Principal paid off is kept as equity, so only the rest of each payment is a cost.
  const principalRepaid = inputs.loanBalanceNow - inputs.loanBalanceAtExit;
  const ownershipPayments = ownershipPaid(monthly, inputs.growth, inputs.holdingYears);
  const closingCosts = inputs.purchaseClosingCosts ?? 0;
  const totalBuyCost = ownershipPayments - principalRepaid - equityGained + sellingCosts + closingCosts;
  return { totalRentCost, investmentEarnings, netRentCost, futureValue, equityGained, sellingCosts, principalRepaid, ownershipPayments, closingCosts, totalBuyCost };
}

export function calculateRentVsBuy(inputs: CapitalDecisionInputs): CapitalDecisionOutput {
  const { netRentCost, totalBuyCost } = rentVsBuyBreakdown(inputs);

  const netAdvantage = Math.round(netRentCost - totalBuyCost);
  const recommendedAction = netAdvantage > 0 ? "Buy" : "Continue renting";
  const magnitude = relativeGap(netAdvantage, netRentCost, totalBuyCost);
  const confidenceScore = Math.min(95, Math.round(60 + magnitude * 100));

  return {
    scenario: "rent_vs_buy",
    recommendedAction,
    confidenceScore,
    netAdvantage: Math.abs(netAdvantage),
    reasoning: netAdvantage > 0
      ? `Buying saves an estimated $${Math.abs(netAdvantage).toLocaleString("en-US")} over ${inputs.holdingYears} years after home price growth, the loan you repay, eventual selling costs and what your money could earn if you kept renting.`
      : `Renting saves an estimated $${Math.abs(netAdvantage).toLocaleString("en-US")} over ${inputs.holdingYears} years at these figures, with the money you keep invested at ${REINVESTMENT_RETURN_PERCENT}% a year.`,
  };
}

/** Every figure the sell-vs-rent comparison is made of. */
export interface SellVsRentBreakdown {
  sellingCostsNow: number;
  netSaleProceeds: number;
  sellPathValue: number;
  /** Everything paid for owning the home until it is sold. */
  ownershipPayments: number;
  rentalCashFlow: number;
  futureValue: number;
  futureSellingCosts: number;
  rentPathValue: number;
}

export function sellVsRentBreakdown(inputs: CapitalDecisionInputs): SellVsRentBreakdown {
  const sellingCostsNow = inputs.homeValue * (inputs.sellingCostPercent / 100);
  const netSaleProceeds = inputs.homeValue - sellingCostsNow - inputs.loanBalanceNow;
  // A sale that does not clear the loan leaves a debt, not money to invest.
  const sellPathValue = netSaleProceeds > 0 ? netSaleProceeds * Math.pow(1 + REINVESTMENT_RETURN_PERCENT / 100, inputs.holdingYears) : netSaleProceeds;

  const ownershipPayments = ownershipPaid(monthlyMoney(inputs, inputs.monthlyRentCollected), inputs.growth, inputs.holdingYears);
  const rentalCashFlow = inputs.monthlyRentCollected * 12 * compoundedYears(inputs.growth.rentPercent, inputs.holdingYears) - ownershipPayments;
  const appreciationFactor = Math.pow(1 + inputs.annualAppreciationPercent / 100, inputs.holdingYears);
  const futureValue = inputs.homeValue * appreciationFactor;
  // The rental path still sells eventually, so it pays selling costs too --
  // just on the appreciated value at the end of the holding period.
  // Leaving them out would bias every comparison toward renting it out.
  const futureSellingCosts = futureValue * (inputs.sellingCostPercent / 100);
  const rentPathValue = rentalCashFlow + futureValue - futureSellingCosts - inputs.loanBalanceAtExit;
  return { sellingCostsNow, netSaleProceeds, sellPathValue, ownershipPayments, rentalCashFlow, futureValue, futureSellingCosts, rentPathValue };
}

export function calculateSellVsRent(inputs: CapitalDecisionInputs): CapitalDecisionOutput {
  const { sellPathValue, rentPathValue } = sellVsRentBreakdown(inputs);

  const netAdvantage = Math.round(rentPathValue - sellPathValue);
  const recommendedAction = netAdvantage > 0 ? "Rent it out" : "Sell now";
  const magnitude = relativeGap(netAdvantage, sellPathValue, rentPathValue);
  const confidenceScore = Math.min(95, Math.round(60 + magnitude * 100));

  return {
    scenario: "sell_vs_rent",
    recommendedAction,
    confidenceScore,
    netAdvantage: Math.abs(netAdvantage),
    reasoning: netAdvantage > 0
      ? `Renting it out is projected to net $${Math.abs(netAdvantage).toLocaleString("en-US")} more than selling and reinvesting the proceeds over ${inputs.holdingYears} years.`
      : `Selling and reinvesting the proceeds is projected to net $${Math.abs(netAdvantage).toLocaleString("en-US")} more than renting it out over ${inputs.holdingYears} years.`,
  };
}

// ---------------------------------------------------------------------------
// Max Feature: Hyper-Local Micro-Market Sensitivity & Rate Tracking
// ---------------------------------------------------------------------------

export interface RateTrackingPoint {
  weekLabel: string;
  ratePercent: number;
}

export interface MicroMarketSensitivity {
  sensitivityCoefficient: number; // how many % local prices move per 1% rate change, e.g. 1.4 = amplified, 0.6 = dampened
  interpretation: string;
  currentRate: number;
  rateChange30dPercent: number;
  projectedLocalPriceImpactPercent: number;
}

export function calculateMicroMarketSensitivity(
  sensitivityCoefficient: number,
  currentRate: number,
  rateChange30dPercent: number
): MicroMarketSensitivity {
  const projectedLocalPriceImpactPercent = Math.round(-rateChange30dPercent * sensitivityCoefficient * 100) / 100;
  const interpretation =
    sensitivityCoefficient >= 1.2
      ? "With this number, prices here react more to mortgage rates than in the country as a whole. It is your own guess, not a measured fact."
      : sensitivityCoefficient <= 0.8
      ? "With this number, prices here react less to mortgage rates than in the country as a whole. It is your own guess, not a measured fact."
      : "With this number, prices here react to mortgage rates about as much as in the country as a whole. It is your own guess, not a measured fact.";

  return {
    sensitivityCoefficient,
    interpretation,
    currentRate,
    rateChange30dPercent,
    projectedLocalPriceImpactPercent,
  };
}

// ---------------------------------------------------------------------------
// Shared property assumptions
// ---------------------------------------------------------------------------

/**
 * One set of numbers describing the user's property. Every dashboard tab
 * reads from it, so a change on one tab flows through to all the others
 * instead of each calculator keeping its own disconnected copy.
 */
export interface PropertyAssumptions {
  homeValue: number;
  livingAreaSqft: number;
  monthlyRent: number;
  interestRatePercent: number;
  loanTermYears: number;
  downPaymentPercent: number;
  annualHoa: number;
  annualInsurance: number;
  annualMaintenancePercent: number;
  annualPropertyTaxPercent: number;
  annualAppreciationPercent: number;
  holdingYears: number;
  sellingCostPercent: number;
  // Upfront renovation cash outlay for the Investment Scenario Simulator
  // (Task 3) -- modeled as additional cash invested at purchase, not as a
  // value-adding renovation (that's Run Evaluation's renovation_roi
  // scenario, which runs against the real backend engine). Defaults to 0
  // so every other existing tab's math is completely unaffected.
  renovationBudget: number;
  // Landlord costs added with the Investment Analysis section. Default 0 so
  // every figure computed before they existed is unchanged until the user
  // sets them.
  vacancyPercent: number;
  managementPercent: number;
  closingCostPercent: number;
  // Year-on-year growth for the holding-period projection. Rent growth
  // compounds the rent (and the vacancy and management that scale with it);
  // cost inflation compounds HOA, insurance, maintenance and property tax.
  // Default 0 so every figure computed before they existed is unchanged.
  annualRentGrowthPercent: number;
  annualCostInflationPercent: number;
}

export const DEFAULT_ASSUMPTIONS: PropertyAssumptions = {
  homeValue: 425000,
  livingAreaSqft: 1900,
  monthlyRent: 2400,
  interestRatePercent: 6.5,
  loanTermYears: 30,
  downPaymentPercent: 20,
  annualHoa: 0,
  annualInsurance: 1800,
  annualMaintenancePercent: 1,
  annualPropertyTaxPercent: 1.1,
  annualAppreciationPercent: 4.2,
  holdingYears: 7,
  sellingCostPercent: 7,
  renovationBudget: 0,
  vacancyPercent: 0,
  managementPercent: 0,
  closingCostPercent: 0,
  annualRentGrowthPercent: 0,
  annualCostInflationPercent: 0,
};

export function toFinancingInputs(a: PropertyAssumptions): FinancingInputs {
  return {
    purchasePrice: a.homeValue,
    interestRatePercent: a.interestRatePercent,
    loanTermYears: a.loanTermYears,
    downPaymentPercent: a.downPaymentPercent,
    annualHoa: a.annualHoa,
    annualInsurance: a.annualInsurance,
    annualMaintenancePercent: a.annualMaintenancePercent,
    annualPropertyTaxPercent: a.annualPropertyTaxPercent,
    monthlyRentalEstimate: a.monthlyRent,
    vacancyPercent: a.vacancyPercent,
    managementPercent: a.managementPercent,
  };
}

/** Monthly cost of owning, rent collected and the loan come straight from the financing calculator. */
export function toCapitalInputs(a: PropertyAssumptions): CapitalDecisionInputs {
  const financing = calculateFinancing(toFinancingInputs(a));
  const purchaseClosingCosts = a.homeValue * (a.closingCostPercent / 100);
  return {
    homeValue: a.homeValue,
    monthlyRent: a.monthlyRent,
    monthlyOwnCost: financing.totalMonthlyCost,
    monthlyMortgagePayment: financing.monthlyMortgagePayment,
    loanTermYears: a.loanTermYears,
    growth: { rentPercent: a.annualRentGrowthPercent, costPercent: a.annualCostInflationPercent },
    upFrontCash: a.homeValue * (a.downPaymentPercent / 100) + purchaseClosingCosts,
    annualAppreciationPercent: a.annualAppreciationPercent,
    holdingYears: a.holdingYears,
    sellingCostPercent: a.sellingCostPercent,
    monthlyRentCollected: a.monthlyRent - financing.monthlyVacancyLoss - financing.monthlyManagement,
    loanBalanceNow: financing.loanAmount,
    loanBalanceAtExit: calculateRemainingLoanBalance(financing.loanAmount, a.interestRatePercent, a.loanTermYears, a.holdingYears),
    purchaseClosingCosts,
  };
}

// ---------------------------------------------------------------------------
// Task 3: Investment Scenario Simulator
//
// FINANCIAL MODEL DISCLOSURE (same discipline as backend core/roi_engine.py
// and core/condition_adjustment.py): every number below comes from an
// actual formula applied to the user's own editable inputs. The
// optimistic/pessimistic case deltas are illustrative stress-test
// adjustments, not a backtested or calibrated forecast -- same role as
// ScenarioBuilder's existing slider ranges.
// ---------------------------------------------------------------------------

export interface InvestmentScenarioInputs {
  purchasePrice: number;
  renovationBudget: number;
  interestRatePercent: number;
  loanTermYears: number;
  downPaymentPercent: number;
  monthlyRent: number;
  annualHoa: number;
  annualInsurance: number;
  annualMaintenancePercent: number;
  annualPropertyTaxPercent: number;
  sellingCostPercent: number;
  holdingYears: number;
  annualAppreciationPercent: number;
  vacancyPercent?: number;
  managementPercent?: number;
  /** Purchase taxes, legal and lender fees as % of price, paid in cash. Omitted = 0. */
  closingCostPercent?: number;
  /** Rent rises by this much each year of the hold (%). Omitted = 0: rent held at today's figure. */
  annualRentGrowthPercent?: number;
  /** HOA, insurance, maintenance and property tax rise by this much each year (%). Omitted = 0. */
  annualCostInflationPercent?: number;
}

export interface InvestmentScenarioOutput {
  /** YEAR ONE: the first year's cash flow per month, before any rent growth or cost inflation. */
  monthlyCashFlow: number;
  /** YEAR ONE: monthlyCashFlow x 12. Later years differ when rent growth or cost inflation is set. */
  annualCashFlow: number;
  /**
   * Rental cash flow over the whole hold. Mortgage payments stop when the loan
   * is paid off. Rent and running costs compound year by year at the rent
   * growth and cost inflation rates; the mortgage payment is fixed.
   */
  cumulativeCashFlow: number;
  /** Paid at purchase: down payment, closing costs and renovation. */
  totalCashInvested: number;
  /** Own money added in the years the rent does not cover the costs. 0 when it always does. */
  cashAddedLater: number;
  /** Null when no cash is invested: there is nothing to measure a return against. */
  cashOnCashReturnPercent: number | null;
  projectedValueAtExit: number;
  remainingLoanBalanceAtExit: number;
  totalEquityAtExit: number;
  netSaleProceedsAtExit: number;
  netProfit: number;
  /** Net profit against all the money put in: totalCashInvested and cashAddedLater. Null when no cash is invested. */
  roiPercent: number | null;
  // Years of cumulative rental cash flow alone (not counting eventual sale
  // proceeds) needed to recoup totalCashInvested -- the simplest, most
  // conservative break-even definition. Null when annual cash flow is <= 0,
  // since cash flow alone would never recoup the investment. Measured on
  // year-one cash flow, like cashOnCashReturnPercent.
  breakevenYears: number | null;
}

export function toInvestmentScenarioInputs(a: PropertyAssumptions): InvestmentScenarioInputs {
  return {
    purchasePrice: a.homeValue,
    renovationBudget: a.renovationBudget,
    interestRatePercent: a.interestRatePercent,
    loanTermYears: a.loanTermYears,
    downPaymentPercent: a.downPaymentPercent,
    monthlyRent: a.monthlyRent,
    annualHoa: a.annualHoa,
    annualInsurance: a.annualInsurance,
    annualMaintenancePercent: a.annualMaintenancePercent,
    annualPropertyTaxPercent: a.annualPropertyTaxPercent,
    sellingCostPercent: a.sellingCostPercent,
    holdingYears: a.holdingYears,
    annualAppreciationPercent: a.annualAppreciationPercent,
    vacancyPercent: a.vacancyPercent,
    managementPercent: a.managementPercent,
    closingCostPercent: a.closingCostPercent,
    annualRentGrowthPercent: a.annualRentGrowthPercent,
    annualCostInflationPercent: a.annualCostInflationPercent,
  };
}

/**
 * Standard mortgage-amortization remaining-balance formula. Returns the
 * loan's full original amount if no payments have been made yet, and 0
 * once the term is fully paid off.
 */
export function calculateRemainingLoanBalance(
  loanAmount: number,
  annualRatePercent: number,
  termYears: number,
  yearsElapsed: number
): number {
  const monthlyRate = annualRatePercent / 100 / 12;
  const totalPayments = termYears * 12;
  const paymentsMade = Math.min(totalPayments, Math.max(0, yearsElapsed * 12));

  if (monthlyRate === 0) {
    return loanAmount * Math.max(0, 1 - paymentsMade / totalPayments);
  }
  const growth = Math.pow(1 + monthlyRate, totalPayments);
  const growthElapsed = Math.pow(1 + monthlyRate, paymentsMade);
  return Math.max(0, (loanAmount * (growth - growthElapsed)) / (growth - 1));
}

/** The model's monthly money in year one, and how it grows. */
function rentalMoney(inputs: InvestmentScenarioInputs, financing: FinancingOutput): { monthly: MonthlyMoney; growth: YearlyGrowth } {
  return {
    monthly: {
      rent: inputs.monthlyRent - financing.monthlyVacancyLoss - financing.monthlyManagement,
      runningCosts: financing.totalMonthlyCost - financing.monthlyMortgagePayment,
      mortgagePayment: financing.monthlyMortgagePayment,
      loanTermYears: inputs.loanTermYears,
    },
    growth: { rentPercent: inputs.annualRentGrowthPercent ?? 0, costPercent: inputs.annualCostInflationPercent ?? 0 },
  };
}

export function calculateInvestmentScenario(inputs: InvestmentScenarioInputs): InvestmentScenarioOutput {
  const financing = calculateFinancing({
    purchasePrice: inputs.purchasePrice,
    interestRatePercent: inputs.interestRatePercent,
    loanTermYears: inputs.loanTermYears,
    downPaymentPercent: inputs.downPaymentPercent,
    annualHoa: inputs.annualHoa,
    annualInsurance: inputs.annualInsurance,
    annualMaintenancePercent: inputs.annualMaintenancePercent,
    annualPropertyTaxPercent: inputs.annualPropertyTaxPercent,
    monthlyRentalEstimate: inputs.monthlyRent,
    vacancyPercent: inputs.vacancyPercent,
    managementPercent: inputs.managementPercent,
  });

  const downPayment = inputs.purchasePrice * (inputs.downPaymentPercent / 100);
  const loanAmount = inputs.purchasePrice - downPayment;
  // Renovation is modeled as additional cash paid at purchase, not financed
  // into the mortgage -- see PropertyAssumptions.renovationBudget's own doc.
  const closingCosts = inputs.purchasePrice * ((inputs.closingCostPercent ?? 0) / 100);
  const totalCashInvested = downPayment + closingCosts + inputs.renovationBudget;

  // monthlyCashFlow, annualCashFlow, cash-on-cash and break-even are YEAR ONE
  // figures: rent growth and cost inflation only change cumulativeCashFlow
  // (and the net profit and ROI built on it).
  const monthlyCashFlow = financing.monthlyRentalYield;
  const annualCashFlow = monthlyCashFlow * 12;
  const cashOnCashReturnPercent = totalCashInvested > 0 ? (annualCashFlow / totalCashInvested) * 100 : null;
  const breakevenYears = annualCashFlow > 0 ? totalCashInvested / annualCashFlow : null;

  const projectedValueAtExit = inputs.purchasePrice * Math.pow(1 + inputs.annualAppreciationPercent / 100, inputs.holdingYears);
  const remainingLoanBalanceAtExit = calculateRemainingLoanBalance(
    loanAmount, inputs.interestRatePercent, inputs.loanTermYears, inputs.holdingYears
  );
  const totalEquityAtExit = projectedValueAtExit - remainingLoanBalanceAtExit;
  const sellingCostsAtExit = projectedValueAtExit * (inputs.sellingCostPercent / 100);
  const netSaleProceedsAtExit = totalEquityAtExit - sellingCostsAtExit;

  // At 0% growth, the default, rent and costs stay as they are in year one.
  const { monthly, growth } = rentalMoney(inputs, financing);
  const cumulativeCashFlow = monthly.rent * 12 * compoundedYears(growth.rentPercent, inputs.holdingYears) - ownershipPaid(monthly, growth, inputs.holdingYears);
  const cashAddedLater = addedAlongTheWay(monthly, growth, inputs.holdingYears);
  const netProfit = netSaleProceedsAtExit + cumulativeCashFlow - totalCashInvested;
  // The money added in years the rent falls short is the owner's own as well.
  const roiPercent = totalCashInvested > 0 ? (netProfit / (totalCashInvested + cashAddedLater)) * 100 : null;

  return {
    monthlyCashFlow,
    annualCashFlow,
    cumulativeCashFlow,
    totalCashInvested,
    cashAddedLater,
    cashOnCashReturnPercent,
    projectedValueAtExit,
    remainingLoanBalanceAtExit,
    totalEquityAtExit,
    netSaleProceedsAtExit,
    netProfit,
    roiPercent,
    breakevenYears,
  };
}

export type ScenarioCase = "pessimistic" | "base" | "optimistic";

// Illustrative stress-test deltas applied on top of the user's own entered
// assumptions -- not a calibrated forecast. Percentage-point deltas for
// appreciation/rent (added directly); a percent-of-itself delta for costs
// (maintenance + property tax), since those scale with the home's value
// rather than being independent rates.
export const OPTIMISTIC_APPRECIATION_DELTA_PP = 1.5;
export const PESSIMISTIC_APPRECIATION_DELTA_PP = -1.5;
export const OPTIMISTIC_RENT_DELTA_PCT = 5;
export const PESSIMISTIC_RENT_DELTA_PCT = -5;
export const OPTIMISTIC_COST_DELTA_PCT = -5;
export const PESSIMISTIC_COST_DELTA_PCT = 5;

/** How far the two outer cases sit from the user's own inputs, the same distance each way. */
export interface CaseSpread {
  /** Percentage points a year added to or taken from appreciation. */
  appreciationPoints: number;
  /** Percent of the entered rent. */
  rentPercent: number;
  /** Percent of the entered maintenance and property tax rates. */
  costPercent: number;
}

/** The spread every case uses unless the user chooses another. */
export const STANDARD_CASE_SPREAD: CaseSpread = {
  appreciationPoints: OPTIMISTIC_APPRECIATION_DELTA_PP,
  rentPercent: OPTIMISTIC_RENT_DELTA_PCT,
  costPercent: Math.abs(OPTIMISTIC_COST_DELTA_PCT),
};

/** The inputs a given case is calculated from: the user's own for "base", stress-shifted otherwise. */
export function scenarioCaseInputs(
  inputs: InvestmentScenarioInputs,
  scenarioCase: ScenarioCase,
  spread: CaseSpread = STANDARD_CASE_SPREAD,
): InvestmentScenarioInputs {
  if (scenarioCase === "base") return inputs;

  const direction = scenarioCase === "optimistic" ? 1 : -1;
  const rentFactor = 1 + (direction * spread.rentPercent) / 100;
  const costFactor = 1 + (-direction * spread.costPercent) / 100;

  return {
    ...inputs,
    annualAppreciationPercent: inputs.annualAppreciationPercent + direction * spread.appreciationPoints,
    monthlyRent: Math.max(0, inputs.monthlyRent * rentFactor),
    annualMaintenancePercent: Math.max(0, inputs.annualMaintenancePercent * costFactor),
    annualPropertyTaxPercent: Math.max(0, inputs.annualPropertyTaxPercent * costFactor),
  };
}

export function calculateScenarioCases(
  inputs: InvestmentScenarioInputs,
  spread: CaseSpread = STANDARD_CASE_SPREAD,
): Record<ScenarioCase, InvestmentScenarioOutput> {
  return {
    pessimistic: calculateInvestmentScenario(scenarioCaseInputs(inputs, "pessimistic", spread)),
    base: calculateInvestmentScenario(inputs),
    optimistic: calculateInvestmentScenario(scenarioCaseInputs(inputs, "optimistic", spread)),
  };
}

// ---------------------------------------------------------------------------
// Investment verdict (Dashboard overview headline)
// ---------------------------------------------------------------------------

/**
 * A single, top-level buy/avoid read on the property, synthesized from data
 * every dashboard tab already fetches or computes -- never its own separate
 * valuation. Deliberately price-delta-first rather than a multi-factor
 * weighted score: a weighted blend of price, yield and confidence has no
 * single correct set of weights and is hard to explain in one sentence,
 * while "the estimated value is X% below/above the asking price" is exactly
 * the "transparent evaluation criteria" a verdict like this needs. Rental
 * yield is intentionally left out of the score itself -- the calling
 * component shows it alongside as a separate caveat line instead of folding
 * it into one opaque number.
 */
export type InvestmentVerdict = "strong_buy" | "buy" | "fair_value" | "overpriced" | "avoid";

export const INVESTMENT_VERDICT_LABEL: Record<InvestmentVerdict, string> = {
  strong_buy: "Strong Buy",
  buy: "Buy",
  fair_value: "Fair Value",
  overpriced: "Overpriced",
  avoid: "Avoid",
};

export interface InvestmentVerdictResult {
  verdict: InvestmentVerdict;
  /** (estimatedValue - askingPrice) / askingPrice * 100 -- positive means underpriced. */
  deltaPercent: number;
  /** True when low confidence capped what would otherwise have been a Strong Buy or Avoid. */
  confidenceGated: boolean;
  explanation: string;
}

const VERDICT_STRONG_THRESHOLD_PERCENT = 10;
const VERDICT_MODERATE_THRESHOLD_PERCENT = 3;
// Below this, the estimate is either a thin comps-only fallback or a
// low-confidence AVM -- too uncertain to show a confident Strong Buy/Avoid.
const VERDICT_LOW_CONFIDENCE_CUTOFF = 0.5;

/**
 * @param askingPrice What the property costs (PropertyAssumptions.homeValue).
 * @param estimatedValue Best available market-value estimate: the real AVM
 *   value when a property is connected and synced, else a comps-based
 *   estimate (recalculateEstimateFromComps), else null if neither exists.
 * @param confidence 0-1. Real AVM confidence when available; otherwise the
 *   caller should pass a conservative derived value (e.g. based on comp
 *   count) rather than a fabricated high number.
 */
export function calculateInvestmentVerdict(
  askingPrice: number,
  estimatedValue: number | null,
  confidence: number | null
): InvestmentVerdictResult {
  if (estimatedValue === null || askingPrice <= 0) {
    return {
      verdict: "fair_value",
      deltaPercent: 0,
      confidenceGated: true,
      explanation: "Not enough data yet to compare the asking price against an estimated value.",
    };
  }

  const deltaPercent = Math.round(((estimatedValue - askingPrice) / askingPrice) * 1000) / 10;

  let verdict: InvestmentVerdict;
  if (deltaPercent >= VERDICT_STRONG_THRESHOLD_PERCENT) verdict = "strong_buy";
  else if (deltaPercent >= VERDICT_MODERATE_THRESHOLD_PERCENT) verdict = "buy";
  else if (deltaPercent > -VERDICT_MODERATE_THRESHOLD_PERCENT) verdict = "fair_value";
  else if (deltaPercent > -VERDICT_STRONG_THRESHOLD_PERCENT) verdict = "overpriced";
  else verdict = "avoid";

  const isLowConfidence = confidence === null || confidence < VERDICT_LOW_CONFIDENCE_CUTOFF;
  let confidenceGated = false;
  if (isLowConfidence && verdict === "strong_buy") {
    verdict = "buy";
    confidenceGated = true;
  } else if (isLowConfidence && verdict === "avoid") {
    verdict = "overpriced";
    confidenceGated = true;
  }

  const direction = deltaPercent >= 0 ? "below" : "above";
  const magnitude = Math.abs(deltaPercent);
  const explanation = `Estimated value is ${magnitude}% ${direction} the asking price${
    confidenceGated ? ", capped by limited valuation confidence" : ""
  }.`;

  return { verdict, deltaPercent, confidenceGated, explanation };
}
