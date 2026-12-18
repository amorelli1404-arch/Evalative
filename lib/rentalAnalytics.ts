/**
 * lib/rentalAnalytics.ts
 *
 * Pure maths behind the Rental Analysis section.
 *
 * - summarizeRentalComps: statistics over RentCast's real rental
 *   comparables for the connected property.
 * - calculateShortTermRental: a short-let model driven ONLY by the user's
 *   own inputs. No short-term rental data source is connected, so nothing
 *   here is market data and the UI must say so.
 * - compareRentalStrategies: long-term vs short-term on the same footing --
 *   each strategy's own costs, then the same costs of owning and the same
 *   mortgage.
 */

const DAYS_PER_YEAR = 365;

export interface RentalCompInput {
  listing_rent: number | null;
  square_footage: number | null;
}

export interface RentalCompSummary {
  count: number;
  medianRent: number;
  lowRent: number;
  highRent: number;
  /** Monthly rent per sq ft, from comps that report both rent and size. Null if none do. */
  medianRentPerSqft: number | null;
  /** medianRentPerSqft x the subject's living area. Null without either. */
  impliedRent: number | null;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function summarizeRentalComps(comps: RentalCompInput[], subjectSqft: number): RentalCompSummary | null {
  const rents = comps.map((c) => c.listing_rent).filter((r): r is number => r !== null && r > 0);
  if (rents.length === 0) return null;
  const perSqft = comps
    .filter((c) => c.listing_rent !== null && c.listing_rent > 0 && c.square_footage !== null && c.square_footage > 0)
    .map((c) => (c.listing_rent as number) / (c.square_footage as number));
  const medianRentPerSqft = perSqft.length > 0 ? median(perSqft) : null;
  return {
    count: rents.length,
    medianRent: median(rents),
    lowRent: Math.min(...rents),
    highRent: Math.max(...rents),
    medianRentPerSqft,
    impliedRent: medianRentPerSqft !== null && subjectSqft > 0 ? medianRentPerSqft * subjectSqft : null,
  };
}

export interface ShortTermRentalInput {
  nightlyRate: number;
  occupancyPercent: number;
  averageStayNights: number;
  cleaningCostPerStay: number;
  /** Host-side platform fee, % of booking revenue. */
  platformFeePercent: number;
  /** Short-let management, % of booking revenue. */
  managementPercent: number;
  /** Utilities, internet and consumables the host pays on a short let. */
  monthlyUtilities: number;
}

export interface ShortTermRentalResult {
  nightsBooked: number;
  stays: number;
  grossRevenue: number;
  cleaning: number;
  platformFees: number;
  management: number;
  utilities: number;
  /** Revenue less the short-let costs above, before the costs of owning and the mortgage. */
  netOperatingIncome: number;
}

export function calculateShortTermRental(input: ShortTermRentalInput): ShortTermRentalResult {
  const nightsBooked = DAYS_PER_YEAR * (Math.min(100, Math.max(0, input.occupancyPercent)) / 100);
  const stays = input.averageStayNights > 0 ? nightsBooked / input.averageStayNights : 0;
  const grossRevenue = nightsBooked * input.nightlyRate;
  const cleaning = stays * input.cleaningCostPerStay;
  const platformFees = grossRevenue * (input.platformFeePercent / 100);
  const management = grossRevenue * (input.managementPercent / 100);
  const utilities = input.monthlyUtilities * 12;
  return {
    nightsBooked,
    stays,
    grossRevenue,
    cleaning,
    platformFees,
    management,
    utilities,
    netOperatingIncome: grossRevenue - cleaning - platformFees - management - utilities,
  };
}

export interface StrategyOutcome {
  /** Income actually collected in a year. */
  revenue: number;
  /** Costs specific to the strategy (management, cleaning, fees, utilities). */
  strategyCosts: number;
  annualCashFlow: number;
}

export interface StrategyComparison {
  longTerm: StrategyOutcome;
  shortTerm: StrategyOutcome;
  /** shortTerm - longTerm annual cash flow. Positive favours the short let. */
  difference: number;
}

export function compareRentalStrategies(input: {
  longTerm: { annualRent: number; vacancyPercent: number; managementPercent: number };
  shortTerm: ShortTermRentalResult;
  /** Tax, insurance, HOA and maintenance -- paid whichever way it is let. */
  annualOwnershipCosts: number;
  annualDebtService: number;
}): StrategyComparison {
  const shared = input.annualOwnershipCosts + input.annualDebtService;
  const ltRevenue = input.longTerm.annualRent * (1 - input.longTerm.vacancyPercent / 100);
  const ltCosts = ltRevenue * (input.longTerm.managementPercent / 100);
  const longTerm = { revenue: ltRevenue, strategyCosts: ltCosts, annualCashFlow: ltRevenue - ltCosts - shared };
  const stCosts = input.shortTerm.grossRevenue - input.shortTerm.netOperatingIncome;
  const shortTerm = {
    revenue: input.shortTerm.grossRevenue,
    strategyCosts: stCosts,
    annualCashFlow: input.shortTerm.netOperatingIncome - shared,
  };
  return { longTerm, shortTerm, difference: shortTerm.annualCashFlow - longTerm.annualCashFlow };
}
