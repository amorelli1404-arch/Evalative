"use client";

/**
 * components/dashboard/verdict/useVerdictReadings.ts
 *
 * The readings shown around the verdict that the score itself does not
 * contain: how far the price is from the estimate, the risk grade and how
 * far the data can be trusted. All of them read the shared workspace metrics.
 */

import { useState } from "react";
import { assessDataConfidence, type DataConfidence } from "../../../lib/dataConfidence";
import { gradeRisk, type RiskAssessment } from "../../../lib/riskGrade";
import { useAssumptions } from "../AssumptionsContext";
import type { WorkspaceMetrics } from "../useWorkspaceMetrics";

export interface VerdictReadings {
  /** A price has been entered, so the figures built on it describe this property. */
  hasPrice: boolean;
  /** List price minus estimated value; null when there is nothing honest to compare. */
  difference: number | null;
  differencePercent: number | null;
  risk: RiskAssessment;
  confidence: DataConfidence;
}

export function useVerdictReadings(metrics: WorkspaceMetrics, realRent: number | null): VerdictReadings {
  const { assumptions } = useAssumptions();
  // Fixed for the life of the page so a figure does not change mid-read.
  const [today] = useState(() => new Date().toISOString());
  const { evidence, yields, baseCase, acquisition } = metrics;
  const hasPrice = !evidence.isStartingPrice && assumptions.homeValue > 0;

  // A price that is only the valuation filled in has no difference worth reporting.
  const difference = hasPrice && !evidence.isPriceFromValuation && evidence.estimatedValue !== null ? assumptions.homeValue - evidence.estimatedValue : null;
  const differencePercent = difference !== null && evidence.estimatedValue ? (difference / evidence.estimatedValue) * 100 : null;

  return {
    hasPrice,
    difference,
    differencePercent,
    risk: gradeRisk({
      monthlyCashFlow: baseCase.monthlyCashFlow,
      dscr: yields.dscr,
      priceAboveValuePercent: differencePercent,
      loanToValuePercent: assumptions.homeValue > 0 ? (acquisition.loanAmount / assumptions.homeValue) * 100 : null,
      vacancyPercent: assumptions.vacancyPercent,
    }),
    confidence: assessDataConfidence({
      isSampleData: evidence.isSampleData,
      usingRealAvm: evidence.usingRealAvm,
      avmConfidence: evidence.confidence,
      comparableCount: evidence.compRange?.count ?? 0,
      valuationAsOf: evidence.asOf,
      today,
      hasEnteredPrice: hasPrice && !evidence.isPriceFromValuation,
      hasKnownArea: !evidence.isStartingArea,
      hasCheckedRent: realRent !== null,
    }),
  };
}
