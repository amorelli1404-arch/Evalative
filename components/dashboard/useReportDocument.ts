"use client";

/**
 * components/dashboard/useReportDocument.ts
 *
 * The printable report for whatever the workspace is analysing, built from
 * the same hooks the sections read, so it cannot disagree with them. The
 * layout and wording live in lib/reportDocument.ts; nothing is fetched or
 * sent here beyond what those sections already load.
 */

import type { Property } from "../../lib/api/client";
import { buildReportDocument, type ReportDocument, type ReportPropertyInput } from "../../lib/reportDocument";
import { reportComparables, reportScenarios } from "../../lib/reportInput";
import { toInvestmentScenarioInputs } from "../../lib/premiumTypes";
import { RISK_GRADE_LABEL, gradeRisk } from "../../lib/riskGrade";
import { buildRiskScenarios, projectHorizons } from "../../lib/riskScenarios";
import { classifyAssumptions, type NamedScenario } from "../../lib/scenarioCompare";
import type { VerdictChange } from "../../lib/verdictSensitivity";
import { buildValuationSpectrum, roundEstimate } from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { LEVER_COPY, RATING_COPY, RELIABILITY_COPY } from "./InvestmentAssessmentPanel";
import { useMarketDataSource, useRelevanceContext } from "./usePropertyData";
import type { AnalysisStatus, ValuationEvidence } from "./useValuationEvidence";
import type { WorkspaceMetrics } from "./useWorkspaceMetrics";

const STATUS_COPY: Record<AnalysisStatus, string> = {
  sample: "Demonstration data",
  syncing: "Live data still syncing",
  failed: "Live data could not be synced",
  synced: "Live data synced",
};

/** Shown to a round figure, as on the Overview; an estimate is not known to the dollar. */
const rounded = (value: number | null) => (value === null ? null : roundEstimate(value));

function changeText(change: VerdictChange): string {
  const copy = LEVER_COPY[change.lever];
  return `${copy.label} of ${copy.format(change.thresholdValue)} ${copy.bound[change.direction]} would read as ${RATING_COPY[change.resultingRating].label}.`;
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

export function useReportDocument(metrics: WorkspaceMetrics, saved: NamedScenario[], generatedOn: Date): ReportDocument {
  const { assumptions, comps, connectedProperty } = useAssumptions();
  const { property, marketData } = connectedProperty;
  const market = useMarketDataSource();
  const relevance = useRelevanceContext();
  const { evidence, assessment } = metrics;
  const isDemo = evidence.isSampleData;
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

  return buildReportDocument({
    generatedOn,
    projection: projectHorizons(scenarioInputs),
    risk: { gradeLabel: RISK_GRADE_LABEL[risk.grade], reasons: risk.factors.map((factor) => factor.text), scenarios: buildRiskScenarios(scenarioInputs) },
    isDemo,
    hasStartingFigures: evidence.isStartingPrice || evidence.isStartingArea,
    property: describeProperty(property, evidence.isStartingArea ? 0 : assumptions.livingAreaSqft, relevance.subject.bedrooms, relevance.subject.bathrooms, evidence.status),
    valuation: {
      estimatedValue: rounded(evidence.estimatedValue),
      rangeLow: rounded(evidence.rangeLow),
      rangeHigh: rounded(evidence.rangeHigh),
      askingPrice: evidence.askingPrice,
      askingPriceNote: evidence.isPriceFromValuation ? "Automated valuation; asking price not entered" : evidence.isStartingPrice ? "Starting figure, not entered" : undefined,
      deltaPercent: deltaPercent(evidence),
      sourceLabel: evidence.sourceLabel,
      asOf: evidence.asOf,
    },
    confidence: {
      reliabilityLabel: reliability.label,
      reliabilityDetail: reliability.detail,
      confidence: evidence.confidence,
      isCapped: assessment.isCapped,
      limitations: metrics.missingInformation.map((item) => `${item.label}. ${item.whyItMatters}`),
    },
    comparables: {
      rows: reportComparables(market.data?.comparables ?? [], comps, isDemo, relevance),
      impliedLow: rounded(evidence.compRange?.low ?? null),
      impliedHigh: rounded(evidence.compRange?.high ?? null),
      sourceNote: isDemo ? "Source: Evalative demonstration set." : "Source: RentCast.",
    },
    financials: { monthlyRent: assumptions.monthlyRent, acquisition: metrics.acquisition, financing: metrics.financing, yields: metrics.yields },
    scenarios: reportScenarios(assumptions, saved),
    assumptions,
    assumptionProvenance: classifyAssumptions(assumptions, {
      isSynced: evidence.status === "synced",
      marketValue: marketData?.current_avm_value ?? null,
      marketRatePercent: marketData?.mortgage_rate.current_rate_percent ?? null,
      livingAreaSqft: property?.living_area_sqft ?? null,
    }),
    verdict: {
      ratingLabel: rating.label,
      ratingLine: rating.line,
      score: assessment.score,
      factors: assessment.factors,
      positives: assessment.positives,
      risks: assessment.risks,
      changes: metrics.verdictChanges.map(changeText),
    },
  });
}
