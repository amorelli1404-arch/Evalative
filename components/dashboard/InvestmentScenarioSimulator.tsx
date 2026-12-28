"use client";

/**
 * components/dashboard/InvestmentScenarioSimulator.tsx
 *
 * The live simulator: the model's inputs beside the results they lead to,
 * then the same deal as three cases, year by year, with one thing gone wrong
 * at a time, and against public data. Every figure comes from lib/; nothing
 * is computed inline. All results are before tax.
 */

import { useMemo } from "react";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import { scenarioMatching } from "../../lib/modelInputs";
import { toInvestmentScenarioInputs } from "../../lib/premiumTypes";
import type { NamedScenario } from "../../lib/scenarioCompare";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";
import { useAssumptions } from "./AssumptionsContext";
import Fold, { openFoldsAt } from "./Fold";
import HoldingProjection from "./HoldingProjection";
import MarketRealityCheck from "./MarketRealityCheck";
import ModelWorkspace from "./ModelWorkspace";
import { Horizons, Setbacks } from "./RiskAndHorizons";
import ScenarioCases from "./ScenarioCases";
import { SAVE_CURRENT_FIELD_ID, SCENARIO_COMPARISON_ID } from "./ScenarioComparison";
import styles from "./modelInputs.module.css";
import { COLORS, SPACE, TYPE } from "./theme";
import { SectionHeader, TextAction } from "./ui";
import { useCaseSpread } from "./useCaseSpread";
import { useWorkspaceMetrics } from "./useWorkspaceMetrics";

/** Shows the saved scenarios and puts the cursor in the field that names a new one. */
function goToScenarioComparison() {
  const comparison = document.getElementById(SCENARIO_COMPARISON_ID);
  if (comparison) openFoldsAt(comparison);
  comparison?.scrollIntoView({ block: "start", behavior: scrollBehaviorFor(prefersReducedMotion()) });
  document.getElementById(SAVE_CURRENT_FIELD_ID)?.focus({ preventScroll: true });
}

/** Whether the numbers on screen are kept under a name, and the way to do it. */
function SavedStatus({ scenarios }: { scenarios: readonly NamedScenario[] }) {
  const { assumptions } = useAssumptions();
  const match = scenarioMatching(assumptions, scenarios);
  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <p className="min-w-0 break-words" style={{ ...TYPE.source, color: match ? COLORS.moss : COLORS.inkMuted }}>
        {match ? `Saved as "${match.name}"` : "Not saved as a scenario"}
      </p>
      <TextAction onClick={goToScenarioComparison}>{match ? "Compare scenarios" : "Save or compare"}</TextAction>
    </div>
  );
}

export default function InvestmentScenarioSimulator({ scenarios }: { scenarios: readonly NamedScenario[] }) {
  const { assumptions } = useAssumptions();
  const metrics = useWorkspaceMetrics();
  const spreadControl = useCaseSpread();
  const inputs = useMemo(() => toInvestmentScenarioInputs(assumptions), [assumptions]);

  return (
    <div className={SPACE.view}>
      <SectionHeader
        className="max-w-3xl"
        level="view"
        eyebrow="Best and worst cases"
        title="The deal in the worst, expected and best case"
        description="Change a figure and the profit, the monthly costs and all three cases change with it."
      />
      <ModelWorkspace metrics={metrics} resultsFooter={<SavedStatus scenarios={scenarios} />} />
      <ScenarioCases inputs={inputs} spreadControl={spreadControl} />
      <div className={SPACE.stack}>
        <div className="grid xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] gap-4">
          <HoldingProjection spread={spreadControl.spread} />
          <Horizons inputs={inputs} />
        </div>
        {/* The reality check renders nothing until public data has loaded; the setbacks then take the full row. */}
        <Fold id={WORKSPACE_ANCHORS.setbacks} title="What could go wrong" detail="What five setbacks would cost, and your assumptions beside market figures">
          <div className={styles.pair}>
            <Setbacks inputs={inputs} />
            <MarketRealityCheck />
          </div>
        </Fold>
      </div>
    </div>
  );
}
