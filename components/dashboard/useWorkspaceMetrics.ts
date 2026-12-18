"use client";

/**
 * components/dashboard/useWorkspaceMetrics.ts
 *
 * The derived investment numbers the Overview and Investment sections both
 * show, computed once from the shared assumptions with the existing tested
 * engines (calculateFinancing via AssumptionsContext, calculateInvestmentScenario,
 * calculateYieldMetrics, calculateInvestmentAssessment) -- so the headline
 * on the Overview can never drift from the model it links to.
 */

import { calculateInvestmentScenario, toInvestmentScenarioInputs, type InvestmentScenarioOutput, type FinancingOutput } from "../../lib/premiumTypes";
import {
  calculateInvestmentAssessment,
  calculateYieldMetrics,
  type InvestmentAssessment,
  type YieldMetrics,
} from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { useValuationEvidence, type ValuationEvidence } from "./useValuationEvidence";

export interface WorkspaceMetrics {
  financing: FinancingOutput;
  yields: YieldMetrics;
  baseCase: InvestmentScenarioOutput;
  assessment: InvestmentAssessment;
  evidence: ValuationEvidence;
}

export function useWorkspaceMetrics(): WorkspaceMetrics {
  const { assumptions, financing, financingInputs } = useAssumptions();
  const evidence = useValuationEvidence();

  const yields = calculateYieldMetrics(financingInputs);
  const baseCase = calculateInvestmentScenario(toInvestmentScenarioInputs(assumptions));
  const assessment = calculateInvestmentAssessment({
    askingPrice: assumptions.homeValue,
    estimatedValue: evidence.estimatedValue,
    valuationConfidence: evidence.confidence,
    isSampleData: evidence.isSampleData,
    monthlyCashFlow: baseCase.monthlyCashFlow,
    cashOnCashPercent: baseCase.cashOnCashReturnPercent,
    grossYieldPercent: yields.grossYieldPercent,
    dscr: yields.dscr,
  });

  return { financing, yields, baseCase, assessment, evidence };
}
