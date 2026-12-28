"use client";

/**
 * components/dashboard/useReportDocument.ts
 *
 * The printable report for whatever the workspace is analysing, built from
 * the same hooks the sections read, so it cannot disagree with them. The
 * layout and wording live in lib/reportDocument.ts; nothing is fetched or
 * sent here beyond what those sections already load. The rental, market and
 * sources parts take live data only: a hook whose source is "demo" or "none"
 * contributes nothing, and the report says the figure is not available.
 */

import type { MortgageRateSnapshot, Property, ValuationReport } from "../../lib/api/client";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { usePropertyFacts } from "./usePropertyFacts";
import { PRICE_FROM_VALUATION_NOTE, STARTING_PRICE_NOTE, buildReportDocument, type ReportDocument, type ReportPropertyInput } from "../../lib/reportDocument";
import { comparablesSourceNote, reportComparables, reportMarket, reportRental, reportScenarios, reportSources } from "../../lib/reportInput";
import { DEFAULT_ASSUMPTIONS, toInvestmentScenarioInputs } from "../../lib/premiumTypes";
import { rentToCheckAgainst } from "../../lib/rentEstimate";
import { RISK_GRADE_LABEL, gradeRisk } from "../../lib/riskGrade";
import { buildRiskScenarios, projectHorizons } from "../../lib/riskScenarios";
import { classifyAssumptions, type NamedScenario } from "../../lib/scenarioCompare";
import { VERDICT_SCOPE, VERDICT_SCOPE_NOTE, capReasonOf } from "../../lib/verdictCopy";
import type { MissingInformationItem, VerdictChange } from "../../lib/verdictSensitivity";
import { buildValuationSpectrum, roundEstimate } from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { LEVER_COPY, RATING_COPY, RELIABILITY_COPY } from "./InvestmentAssessmentPanel";
import {
  useInvestmentMetricsSource,
  useMarketDataSource,
  useMarketIntelligenceSource,
  useRelevanceContext,
  useValuationReportSource,
  type SourcedData,
} from "./usePropertyData";
import type { AnalysisStatus, ValuationEvidence } from "./useValuationEvidence";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

const STATUS_COPY: Record<AnalysisStatus, string> = {
  sample: "Sample data",
  syncing: "Live data still loading",
  failed: "Live data could not be loaded",
  synced: "Live data loaded",
};

/** Shown to a round figure, as on the Overview; an estimate is not known to the dollar. */
const rounded = (value: number | null) => (value === null ? null : roundEstimate(value));

function changeText(change: VerdictChange): string {
  const copy = LEVER_COPY[change.lever];
  return `${copy.label} of ${copy.format(change.thresholdValue)} ${copy.bound[change.direction]} would read as ${RATING_COPY[change.resultingRating].label}.`;
}

const NOT_LOOKED_UP = "No address looked up. There are no comparables, so the price has not been checked against homes nearby.";

/** The list's own words for a home without an address speak of samples, and a typed-in home is given none. */
function limitationText(item: MissingInformationItem, isOwn: boolean): string {
  return isOwn && item.key === "no_property" ? NOT_LOOKED_UP : `${item.label}. ${item.whyItMatters}`;
}

function describeProperty(property: Property | undefined, livingAreaSqft: number, beds: number | null, baths: number | null, status: AnalysisStatus): ReportPropertyInput {
  return {
    addressLine: property?.address_line1 ?? null,
    locality: property ? `${property.city}, ${property.state} ${property.zip_code}` : null,
    bedrooms: beds,
    bathrooms: baths,
    livingAreaSqft: livingAreaSqft > 0 ? livingAreaSqft : null,
    yearBuilt: property?.year_built ?? null,
    dataStatus: STATUS_COPY[status],
    propertyType: property?.property_type ?? null,
  };
}

function deltaPercent(evidence: ValuationEvidence): number | null {
  const { askingPrice, estimatedValue, rangeLow, rangeHigh, compRange } = evidence;
  return buildValuationSpectrum({ askingPrice, estimatedValue, rangeLow, rangeHigh, compLow: compRange?.low ?? null, compHigh: compRange?.high ?? null }).deltaPercent;
}

/** A hook's data only when it is real; demo and withheld data never reach the live-only parts of the report. */
function liveOnly<T>(sourced: SourcedData<T>): T | undefined {
  return sourced.source === "live" ? sourced.data : undefined;
}

/**
 * The weekly rate series is preferred; the rate read with the property is
 * the newest entry of the same series, so it has the same publisher.
 */
function mortgageRateFacts(synced: MortgageRateSnapshot | undefined, series: ValuationReport["mortgage_rates"] | undefined) {
  if (series) {
    const latest = series.points.length > 0 ? series.points[series.points.length - 1].week_ending : null;
    return { ratePercent: series.current_rate_percent, asOf: latest, attribution: series.attribution };
  }
  return synced ? { ratePercent: synced.current_rate_percent, asOf: synced.current_as_of, attribution: "Source: Freddie Mac Primary Mortgage Market Survey" } : null;
}

export function useReportDocument(metrics: WorkspaceMetrics, saved: NamedScenario[], generatedOn: Date): ReportDocument {
  const { assumptions, comps, connectedProperty } = useAssumptions();
  const { property, marketData } = connectedProperty;
  const market = useMarketDataSource();
  const relevance = useRelevanceContext();
  const liveMetrics = liveOnly(useInvestmentMetricsSource());
  const liveIntelligence = liveOnly(useMarketIntelligenceSource());
  const liveValuationReport = liveOnly(useValuationReportSource());
  const liveListings = liveOnly(market)?.comparables ?? [];
  const { evidence, assessment } = metrics;
  const isDemo = evidence.isSampleData;
  const ownRecord = useOpenProperty().ownRecord;
  const { facts } = usePropertyFacts(ownRecord?.id ?? null);
  const lookedUpOn = property?.last_synced_at ?? null;
  const rating = RATING_COPY[assessment.rating];
  const reliability = RELIABILITY_COPY[assessment.reliability];

  const scenarioInputs = toInvestmentScenarioInputs(assumptions);
  const hasComparablePrice = !evidence.isStartingPrice && !evidence.isPriceFromValuation && evidence.estimatedValue !== null && evidence.estimatedValue > 0;
  const risk = gradeRisk({
    monthlyCashFlow: metrics.baseCase.monthlyCashFlow,
    dscr: metrics.yields.dscr,
    priceAboveValuePercent: hasComparablePrice ? ((assumptions.homeValue - (evidence.estimatedValue as number)) / (evidence.estimatedValue as number)) * 100 : null,
    loanToValuePercent: assumptions.homeValue > 0 ? (metrics.acquisition.loanAmount / assumptions.homeValue) * 100 : null,
    vacancyPercent: assumptions.vacancyPercent,
  });

  const rental = reportRental(assumptions.monthlyRent, rentToCheckAgainst(liveMetrics, connectedProperty.rentEstimate), liveIntelligence?.rental_comparables);

  return buildReportDocument({
    generatedOn,
    projection: projectHorizons(scenarioInputs),
    risk: { gradeLabel: RISK_GRADE_LABEL[risk.grade], reasons: risk.factors.map((factor) => factor.text), scenarios: buildRiskScenarios(scenarioInputs) },
    isDemo,
    ownProperty: ownRecord ? { title: ownRecord.title, locality: ownRecord.locality } : null,
    hasStartingFigures: evidence.isStartingPrice || evidence.isStartingArea,
    hasStartingRent: evidence.status === "synced" && rental.rentEstimate === null && assumptions.monthlyRent === DEFAULT_ASSUMPTIONS.monthlyRent,
    property: {
      ...describeProperty(property, evidence.isStartingArea ? 0 : assumptions.livingAreaSqft, relevance.subject.bedrooms, relevance.subject.bathrooms, evidence.status),
      // The sample property's rooms and age are not this one's; what was typed in for it is.
      ...(ownRecord ? { propertyType: facts.propertyType ?? null, bedrooms: facts.bedrooms ?? null, bathrooms: facts.bathrooms ?? null, yearBuilt: facts.yearBuilt ?? null } : {}),
    },
    valuation: {
      estimatedValue: rounded(evidence.estimatedValue),
      rangeLow: rounded(evidence.rangeLow),
      rangeHigh: rounded(evidence.rangeHigh),
      askingPrice: evidence.askingPrice,
      askingPriceNote: evidence.isPriceFromValuation ? PRICE_FROM_VALUATION_NOTE : evidence.isStartingPrice ? STARTING_PRICE_NOTE : undefined,
      deltaPercent: deltaPercent(evidence),
      sourceLabel: evidence.sourceLabel,
      asOf: evidence.asOf,
    },
    confidence: {
      reliabilityLabel: reliability.label,
      reliabilityDetail: reliability.detail,
      confidence: evidence.confidence,
      isCapped: assessment.isCapped,
      capReason: capReasonOf(assessment, ownRecord !== null),
      limitations: metrics.missingInformation.map((item) => limitationText(item, ownRecord !== null)),
    },
    comparables: {
      rows: reportComparables(ownRecord ? [] : market.data?.comparables ?? [], comps, isDemo, relevance),
      impliedLow: rounded(evidence.compRange?.low ?? null),
      impliedHigh: rounded(evidence.compRange?.high ?? null),
      sourceNote: comparablesSourceNote(isDemo, lookedUpOn),
    },
    financials: { monthlyRent: assumptions.monthlyRent, acquisition: metrics.acquisition, financing: metrics.financing, yields: metrics.yields },
    rental,
    market: reportMarket(liveValuationReport?.market_conditions),
    sources: reportSources({
      valuation: marketData ? { value: marketData.current_avm_value, asOf: marketData.current_avm_as_of } : null,
      comparableCount: liveListings.length,
      comparablesAsOf: lookedUpOn,
      mortgageRate: mortgageRateFacts(marketData?.mortgage_rate, liveValuationReport?.mortgage_rates),
      rentEstimate: rental.rentEstimate,
      market: liveValuationReport?.market_conditions
        ? { asOfMonth: liveValuationReport.market_conditions.as_of_month, attribution: liveValuationReport.market_conditions.attribution }
        : null,
    }),
    scenarios: reportScenarios(assumptions, saved),
    assumptions,
    assumptionProvenance: classifyAssumptions(assumptions, {
      isSynced: evidence.status === "synced",
      marketValue: marketData?.current_avm_value ?? null,
      marketRatePercent: marketData?.mortgage_rate.current_rate_percent ?? null,
      monthlyRent: connectedProperty.rentEstimate?.value ?? null,
      livingAreaSqft: property?.living_area_sqft ?? null,
    }),
    verdict: {
      ratingLabel: `${rating.label} ${VERDICT_SCOPE}`,
      ratingLine: `${rating.line} ${VERDICT_SCOPE_NOTE}`,
      score: assessment.score,
      factors: assessment.factors,
      positives: assessment.positives,
      risks: assessment.risks,
      changes: metrics.verdictChanges.map(changeText),
    },
  });
}
