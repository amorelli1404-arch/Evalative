/**
 * lib/monthlyReport/build.ts
 *
 * One property as the client update records it. Every figure comes from the
 * property record, the saved work or the open property's last sync; the
 * results come from the workspace's own calculators.
 *
 * A figure still at the model's starting value was never entered, so it is
 * left out together with everything that rests on it.
 */

import type { MarketIntelligence, PropertyMarketData, ValuationReport } from "../api/client";
import { readAssumptions, type AssumptionLimits } from "../assumptionStorage";
import { rowsFromComparableSales } from "../comparableRows";
import { toConfidenceFraction } from "../confidenceScale";
import { readLocalProperties } from "../localPortfolio";
import { cleanSeries } from "../marketHistory";
import { isFigureEntered, type StartingFigure } from "../enteredFigures";
import { DEFAULT_ASSUMPTIONS, calculateFinancing, toFinancingInputs, type PropertyAssumptions } from "../premiumTypes";
import { buildOpportunities, ownPlanSummary } from "../propertyOpportunities";
import type { PropertyRecord } from "../propertyRecords";
import { readPlan, readPlanSettings, usesNationalFigures } from "../renovationPlan";
import { summarizeRentalComps } from "../rentalAnalytics";
import { computeScenarioOutcome, readScenarios } from "../scenarioCompare";
import { assessProperty, findVerdictChanges, listMissingInformation, suggestNextAction } from "../verdictSensitivity";
import type { MonthlyStore } from "./store";
import { MAX_COMPARABLES, type AdviceSnapshot, type ComparablesSnapshot, type HomeSnapshot, type MarketSnapshot, type MortgageRateSnapshot, type PlanSnapshot, type RentalSnapshot } from "./types";

/** The open account property's data from its last sync. Never sample data; a part still loading is undefined. */
export interface ConnectedFacts {
  propertyId: string;
  marketData: PropertyMarketData | undefined;
  report: ValuationReport | undefined;
  intelligence: MarketIntelligence | undefined;
}

export interface BuildContext {
  store: MonthlyStore;
  connected: ConnectedFacts | null;
  limits?: AssumptionLimits;
}


/** The property's saved figures; null when it has none of its own. */
function savedAssumptions(record: PropertyRecord, { store, limits }: BuildContext): PropertyAssumptions | null {
  if (record.status !== "own") return readAssumptions(store, record.id, { limits });
  return readLocalProperties(store, { limits }).find((property) => property.id === record.id)?.assumptions ?? null;
}

function startingFigures(price: number | null, rent: number | null, confirmed?: PropertyRecord["confirmed"]): StartingFigure[] {
  return [
    ...(price !== null && !isFigureEntered("homeValue", price, confirmed) ? (["price"] as const) : []),
    ...(rent !== null && !isFigureEntered("monthlyRent", rent, confirmed) ? (["rent"] as const) : []),
  ];
}

function planSnapshot(record: PropertyRecord, assumptions: PropertyAssumptions | null, { store }: BuildContext): PlanSnapshot | null {
  const projects = readPlan(store, record.id);
  const figures = assumptions ?? DEFAULT_ASSUMPTIONS;
  const summary = ownPlanSummary(projects, {
    sellingCostPercent: figures.sellingCostPercent,
    monthsOfWork: readPlanSettings(store, record.id).monthsOfWork,
    monthlyCarryingCost: Math.round(calculateFinancing(toFinancingInputs(figures)).totalMonthlyCost),
  });
  if (summary === null || summary.selectedCount === 0) return null;
  const hasOwnPrice = isFigureEntered("homeValue", figures.homeValue, record.confirmed);
  return {
    projectCount: summary.selectedCount,
    cost: summary.totalCost,
    valueAdded: summary.totalValueAdded,
    netGain: hasOwnPrice ? summary.netGain : null,
    usesNationalAverages: projects.some((project) => project.isSelected && usesNationalFigures(project)),
  };
}

function scenarioSnapshots(record: PropertyRecord, { store }: BuildContext): Pick<HomeSnapshot, "scenarios" | "omittedScenarios"> {
  const saved = readScenarios(store, record.id);
  const real = saved.filter(({ assumptions }) => startingFigures(assumptions.homeValue, assumptions.monthlyRent, record.confirmed).length === 0);
  return {
    scenarios: real.map(({ name, assumptions }) => {
      const outcome = computeScenarioOutcome(assumptions);
      return { name, monthlyCashFlow: outcome.monthlyCashFlow, cashInvested: outcome.totalCashInvested, netProfit: outcome.projectedOutcome, holdingYears: assumptions.holdingYears };
    }),
    omittedScenarios: saved.length - real.length,
  };
}

function comparablesSnapshot(marketData: PropertyMarketData): ComparablesSnapshot | null {
  const rows = rowsFromComparableSales(marketData.comparables);
  if (rows.length === 0) return null;
  const nearest = [...rows].sort((a, b) => (a.distanceMiles ?? Number.MAX_VALUE) - (b.distanceMiles ?? Number.MAX_VALUE)).slice(0, MAX_COMPARABLES);
  return {
    source: "RentCast valuation response",
    asOf: marketData.current_avm_as_of,
    total: rows.length,
    rows: nearest.map(({ address, askingPrice, sqft, distanceMiles }) => ({ address, askingPrice, sqft, distanceMiles })),
  };
}

function marketSnapshot({ market_conditions: market }: ValuationReport): MarketSnapshot | null {
  if (market === null) return null;
  return {
    zipCode: market.zip_code,
    month: market.as_of_month,
    medianAskingPrice: market.median_listing_price,
    medianAskingPriceYearChange: market.median_listing_price_yoy_pct,
    medianDaysOnMarket: market.median_days_on_market,
    homesForSale: market.active_listing_count,
    isSmallSample: market.low_sample_warning,
    source: market.attribution,
  };
}

function mortgageRateSnapshot({ mortgage_rates: rates }: ValuationReport): MortgageRateSnapshot | null {
  if (rates === null) return null;
  const weeks = cleanSeries(rates.points.map((point) => ({ date: point.week_ending, value: point.rate_percent })), false);
  return { percent: rates.current_rate_percent, weekEnding: weeks[weeks.length - 1]?.date ?? null, source: rates.attribution };
}

function rentalSnapshot(intelligence: MarketIntelligence): RentalSnapshot | null {
  const points = cleanSeries(intelligence.rental_trend.points.map((point) => ({ date: point.recorded_at, value: point.monthly_rent })), false);
  const latest = points[points.length - 1];
  const summary = summarizeRentalComps(intelligence.rental_comparables, 0);
  if (!latest && summary === null) return null;
  return {
    estimate: latest ? { monthlyRent: latest.value, asOf: latest.date } : null,
    listings: summary && { count: summary.count, medianRent: summary.medianRent, lowRent: summary.lowRent, highRent: summary.highRent },
    source: "RentCast",
  };
}

/** What to enter first; null when both the price and the rent were entered. */
function missingFigureStep(record: PropertyRecord, starting: readonly StartingFigure[]): string | null {
  if (record.value === null) return "Enter this property's price. The update cannot say anything about its value without one.";
  if (starting.length === 0) return null;
  if (starting.length > 1) return "Enter this property's price and rent. Both are still the model's starting figures, so the update leaves them out.";
  return `Enter this property's ${starting[0]}. It is still the model's starting figure, so the update leaves it out.`;
}

/** A browser-kept property: only its own arithmetic counts, because the comparables around it are samples. */
function ownAdvice(record: PropertyRecord, assumptions: PropertyAssumptions, starting: readonly StartingFigure[], store: MonthlyStore): AdviceSnapshot {
  const basis = { estimatedValue: null, confidence: null, isSampleData: true };
  const { assessment, baseCase } = assessProperty(assumptions, basis);
  const { monthlyCashFlow } = baseCase;
  const nextStep = missingFigureStep(record, starting)
    ?? suggestNextAction({ assessment, changes: [], missing: [], status: "sample", ownFigures: { monthlyCashFlow, missing: starting } }).text;
  const isIncomplete = starting.length > 0 || record.value === null;
  return { ...(isIncomplete && { isAssessed: false }), opportunities: isIncomplete ? [] : opportunitiesFor(record, assumptions, [], monthlyCashFlow, store), nextStep };
}

function opportunitiesFor(record: PropertyRecord, assumptions: PropertyAssumptions, verdictChanges: ReturnType<typeof findVerdictChanges>, monthlyCashFlow: number, store: MonthlyStore): AdviceSnapshot["opportunities"] {
  const financing = toFinancingInputs(assumptions);
  const plan = ownPlanSummary(readPlan(store, record.id), {
    sellingCostPercent: assumptions.sellingCostPercent,
    monthsOfWork: readPlanSettings(store, record.id).monthsOfWork,
    monthlyCarryingCost: Math.round(calculateFinancing(financing).totalMonthlyCost),
  });
  return buildOpportunities({ isStartingPrice: false, isOwnFigures: record.status === "own", verdictChanges, financing, monthlyCashFlow, plan })
    .map(({ title, detail, basis }) => ({ title, detail, basis }));
}

/** The open account property. Null without an automated valuation: the verdict would have nothing to stand on. */
function connectedAdvice(record: PropertyRecord, assumptions: PropertyAssumptions, marketData: PropertyMarketData, store: MonthlyStore): AdviceSnapshot | null {
  const estimatedValue = marketData.current_avm_value;
  if (estimatedValue === null) return null;
  const starting = startingFigures(assumptions.homeValue === estimatedValue ? null : assumptions.homeValue, assumptions.monthlyRent);
  if (starting.length > 0) {
    return { isAssessed: false, opportunities: [], nextStep: `Enter the ${starting.join(" and ")} for this property. The analysis still uses the model's starting ${starting.length > 1 ? "figures" : "figure"}.` };
  }
  const basis = { estimatedValue, confidence: toConfidenceFraction(marketData.current_avm_confidence), isSampleData: false };
  const { assessment, baseCase } = assessProperty(assumptions, basis);
  const changes = findVerdictChanges(assumptions, basis);
  const missing = listMissingInformation({
    evidence: {
      status: "synced", askingPrice: assumptions.homeValue, estimatedValue, confidence: basis.confidence, usingRealAvm: true,
      rangeLow: marketData.current_avm_value_low, rangeHigh: marketData.current_avm_value_high,
      compRange: marketData.comparables.length > 0 ? { count: marketData.comparables.length } : null,
    },
    assumptions,
  });
  return {
    opportunities: opportunitiesFor(record, assumptions, changes, baseCase.monthlyCashFlow, store),
    nextStep: suggestNextAction({ assessment, changes, missing, status: "synced" }).text,
  };
}

function connectedParts(record: PropertyRecord, assumptions: PropertyAssumptions | null, { store, connected }: BuildContext): Pick<HomeSnapshot, "comparables" | "market" | "rental" | "mortgageRate" | "advice"> {
  // Sample comparables surround a browser-kept property, so it never has market facts.
  const facts = record.status === "synced" && connected?.propertyId === record.id ? connected : null;
  const { marketData, report, intelligence } = facts ?? {};
  return {
    comparables: marketData ? comparablesSnapshot(marketData) : null,
    market: report ? marketSnapshot(report) : null,
    rental: intelligence ? rentalSnapshot(intelligence) : null,
    mortgageRate: report ? mortgageRateSnapshot(report) : null,
    advice: marketData && assumptions ? connectedAdvice(record, assumptions, marketData, store) : null,
  };
}

/** One property for the update. The caller passes real records only; the sample property has none. */
export function buildHomeSnapshot(record: PropertyRecord, context: BuildContext): HomeSnapshot {
  const assumptions = savedAssumptions(record, context);
  const isOwn = record.status === "own";
  const starting = isOwn ? startingFigures(record.value, record.monthlyRent, record.confirmed) : [];
  const hasPrice = record.value !== null && !starting.includes("price");
  const connected = connectedParts(record, assumptions, context);
  return {
    id: record.id,
    title: record.title,
    locality: record.locality,
    status: record.status,
    value: hasPrice ? { amount: record.value as number, basis: isOwn ? "entered" : "estimate", asOf: isOwn ? null : record.valuedAt } : null,
    monthlyRent: starting.includes("rent") ? null : record.monthlyRent,
    equity: starting.includes("price") ? null : record.equity,
    monthlyCashFlow: starting.length > 0 ? null : record.monthlyCashFlow,
    startingFigures: starting,
    ...scenarioSnapshots(record, context),
    plan: planSnapshot(record, assumptions, context),
    ...connected,
    advice: isOwn && assumptions ? ownAdvice(record, assumptions, starting, context.store) : connected.advice,
  };
}
