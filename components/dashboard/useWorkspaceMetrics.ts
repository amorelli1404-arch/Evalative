"use client";

/**
 * components/dashboard/useWorkspaceMetrics.ts
 *
 * The derived investment numbers the Overview and Investment sections both
 * show, computed once from the shared assumptions with the existing tested
 * engines (calculateFinancing via AssumptionsContext, then assessProperty in
 * lib/verdictSensitivity.ts, which chains the scenario, yield and assessment engines) -- so the headline
 * on the Overview can never drift from the model it links to.
 *
 * Each group of values is memoised on the inputs it actually reads, so
 * editing one assumption recomputes only what depends on it: the verdict
 * search, for example, is not re-run when only the holding period changes.
 */

import { useMemo } from "react";
import {
  calculateDayOneEquity,
  estimateAnnualReturnPercent,
  summarizeCapitalReturn,
  type CapitalReturnSummary,
  type DayOneEquity,
} from "../../lib/capitalReturn";
import { startingFiguresIn, type StartingFigure } from "../../lib/enteredFigures";
import { projectHolding, type HoldingYearPoint } from "../../lib/holdingProjection";
import {
  toInvestmentScenarioInputs,
  type FinancingOutput,
  type InvestmentScenarioOutput,
  type PropertyAssumptions,
} from "../../lib/premiumTypes";
import {
  VERDICT_ASSUMPTION_KEYS,
  assessProperty,
  findVerdictChanges,
  listMissingInformation,
  listVerdictAssumptions,
  suggestNextAction,
  type MissingInformationItem,
  type NextAction,
  type ValuationBasis,
  type VerdictAssumption,
  type VerdictChange,
} from "../../lib/verdictSensitivity";
import {
  rankAssessmentReasons,
  selectMainRisks,
  selectStrongestReasons,
  type AcquisitionCosts,
  type AssessmentFinding,
  type AssessmentReason,
  type InvestmentAssessment,
  type YieldMetrics,
} from "../../lib/workspaceAnalytics";
import { useAssumptions } from "./AssumptionsContext";
import { useValuationEvidence, type ValuationEvidence } from "./useValuationEvidence";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { useWorkspace } from "./workspace/WorkspaceProvider";

export interface WorkspaceMetrics {
  financing: FinancingOutput;
  acquisition: AcquisitionCosts;
  yields: YieldMetrics;
  baseCase: InvestmentScenarioOutput;
  assessment: InvestmentAssessment;
  evidence: ValuationEvidence;
  /** Nearest price, rent and rate moves that would change the rating. */
  verdictChanges: VerdictChange[];
  /** Every scored factor as a reason, strongest first. */
  rankedReasons: AssessmentReason[];
  /** The three strongest of rankedReasons (fewer when factors had no data). */
  strongestReasons: AssessmentReason[];
  /** Up to three risks, most important first. The full list is assessment.risks. */
  mainRisks: AssessmentFinding[];
  /** The inputs the verdict rests on, each marked live, default or entered. */
  verdictAssumptions: VerdictAssumption[];
  /** What is absent or unverified in the evidence and the assumptions. */
  missingInformation: MissingInformationItem[];
  /** One suggested next step, with the section to open. */
  nextAction: NextAction;
  /** Estimated value minus the loan on day one; null without a value estimate. */
  dayOneEquity: DayOneEquity | null;
  /** Cash-on-cash return for the snapshot; null when no cash is invested. */
  annualReturnPercent: number | null;
  /** The base case year by year: value, loan balance, equity, cash flow to date, net if sold. */
  holdingProjection: HoldingYearPoint[];
  /** Cash put in against what comes back over the holding period; null when no cash is invested. */
  capitalReturn: CapitalReturnSummary | null;
}

/**
 * The assumptions, held at the same object until one the verdict reads
 * changes. Fields the verdict ignores may be stale in it, which is the point.
 */
function useVerdictAssumptions(assumptions: PropertyAssumptions): PropertyAssumptions {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- deliberately keyed on the verdict's own inputs, not the whole object
  return useMemo(() => assumptions, VERDICT_ASSUMPTION_KEYS.map((key) => assumptions[key]));
}

/** `rentEstimate`: the live rent estimate for this address, so the rent is not listed as unchecked. */
export function useWorkspaceMetrics({ rentEstimate = null }: { rentEstimate?: number | null } = {}): WorkspaceMetrics {
  const { assumptions, financing, connectedProperty } = useAssumptions();
  const evidence = useValuationEvidence();
  // A home kept in this browser: its figures are the user's, the comparables around it are samples.
  const { ownRecord } = useOpenProperty();
  const { canConnect } = useWorkspace();
  const hasOwnFigures = ownRecord !== null;
  const missingFigures = ownRecord === null ? "" : startingFiguresIn(assumptions, ownRecord.confirmed).join(" ");
  const { estimatedValue, confidence, isSampleData, status, usingRealAvm, askingPrice, rangeLow, rangeHigh } = evidence;
  const includedComps = evidence.compRange?.count ?? null;
  const { marketData } = connectedProperty;
  const liveHomeValue = status === "synced" ? marketData?.current_avm_value ?? null : null;
  const liveRate = status === "synced" ? marketData?.mortgage_rate.current_rate_percent ?? null : null;
  const liveRent = status === "synced" ? connectedProperty.rentEstimate?.value ?? null : null;

  const basis = useMemo<ValuationBasis>(() => ({ estimatedValue, confidence, isSampleData }), [estimatedValue, confidence, isSampleData]);
  const verdictInputs = useVerdictAssumptions(assumptions);

  const core = useMemo(() => assessProperty(assumptions, basis), [assumptions, basis]);
  // The rating only moves with the verdict's inputs, so the assessment object is held until one of
  // them changes and everything read from it below is left alone by edits to the other assumptions.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- core.assessment is equal for equal verdictInputs and basis
  const assessment = useMemo(() => core.assessment, [verdictInputs, basis]);
  const verdictChanges = useMemo(() => findVerdictChanges(verdictInputs, basis), [verdictInputs, basis]);

  const rankedReasons = useMemo(() => rankAssessmentReasons(assessment), [assessment]);
  const strongestReasons = useMemo(() => selectStrongestReasons(assessment), [assessment]);
  const mainRisks = useMemo(() => selectMainRisks(assessment), [assessment]);

  const verdictAssumptions = useMemo(
    () => listVerdictAssumptions(verdictInputs, { homeValue: liveHomeValue, monthlyRent: liveRent, interestRatePercent: liveRate }),
    [verdictInputs, liveHomeValue, liveRent, liveRate],
  );
  const missingInformation = useMemo(
    () =>
      listMissingInformation({
        evidence: {
          status,
          askingPrice,
          estimatedValue,
          confidence,
          rangeLow,
          rangeHigh,
          usingRealAvm,
          compRange: includedComps === null ? null : { count: includedComps },
        },
        assumptions: verdictInputs,
        rentEstimate,
        hasOwnFigures,
      }),
    [status, askingPrice, estimatedValue, confidence, rangeLow, rangeHigh, usingRealAvm, includedComps, verdictInputs, rentEstimate, hasOwnFigures],
  );
  const { monthlyCashFlow } = core.baseCase;
  const nextAction = useMemo(
    () => suggestNextAction({ assessment, changes: verdictChanges, missing: missingInformation, status, canConnect, ownFigures: hasOwnFigures ? { monthlyCashFlow, missing: missingFigures.split(" ").filter(Boolean) as StartingFigure[] } : undefined }),
    [assessment, verdictChanges, missingInformation, status, canConnect, hasOwnFigures, missingFigures, monthlyCashFlow],
  );

  const { acquisition, yields, baseCase } = core;
  const dayOneEquity = useMemo(() => calculateDayOneEquity(estimatedValue, acquisition.loanAmount), [estimatedValue, acquisition.loanAmount]);
  const annualReturnPercent = useMemo(() => estimateAnnualReturnPercent(baseCase), [baseCase]);
  const holdingProjection = useMemo(() => projectHolding(toInvestmentScenarioInputs(assumptions)), [assumptions]);
  const capitalReturn = useMemo(() => summarizeCapitalReturn(baseCase, assumptions.holdingYears), [baseCase, assumptions.holdingYears]);

  return {
    financing,
    evidence,
    acquisition,
    yields,
    baseCase,
    assessment,
    verdictChanges,
    rankedReasons,
    strongestReasons,
    mainRisks,
    verdictAssumptions,
    missingInformation,
    nextAction,
    dayOneEquity,
    annualReturnPercent,
    holdingProjection,
    capitalReturn,
  };
}
