"use client";

/**
 * components/dashboard/useWorkspaceMetrics.ts
 *
 * The derived investment numbers the Overview and Investment sections both
 * show, computed once from the shared assumptions with the existing tested
 * engines (calculateFinancing via AssumptionsContext, then assessProperty in
 * lib/verdictSensitivity.ts, which chains the scenario, yield and assessment engines) -- so the headline
 * on the Overview can never drift from the model it links to.
 */

import type { FinancingOutput, InvestmentScenarioOutput } from "../../lib/premiumTypes";
import { assessProperty, findVerdictChanges, type VerdictChange } from "../../lib/verdictSensitivity";
import type { AcquisitionCosts, InvestmentAssessment, YieldMetrics } from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { useValuationEvidence, type ValuationEvidence } from "./useValuationEvidence";

export interface WorkspaceMetrics {
  financing: FinancingOutput;
  acquisition: AcquisitionCosts;
  yields: YieldMetrics;
  baseCase: InvestmentScenarioOutput;
  assessment: InvestmentAssessment;
  evidence: ValuationEvidence;
  /** Nearest price, rent and rate moves that would change the rating. */
  verdictChanges: VerdictChange[];
}

export function useWorkspaceMetrics(): WorkspaceMetrics {
  const { assumptions, financing } = useAssumptions();
  const evidence = useValuationEvidence();
  const basis = { estimatedValue: evidence.estimatedValue, confidence: evidence.confidence, isSampleData: evidence.isSampleData };

  return { financing, evidence, ...assessProperty(assumptions, basis), verdictChanges: findVerdictChanges(assumptions, basis) };
}
