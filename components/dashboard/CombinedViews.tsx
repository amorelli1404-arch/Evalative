"use client";

/**
 * components/dashboard/CombinedViews.tsx
 *
 * Views that answer one question in two parts: the model on the figures
 * entered, then the other part behind one row. Each part carries an id so
 * that the old view keys (metrics, dynamic_renovation, scenario) can still
 * deep-link to it; see WORKSPACE_VIEW_ALIASES in lib/workspaceNav.ts.
 */

import { useConnectedProperty } from "./AssumptionsContext";
import Fold from "./Fold";
import DynamicRenovationEngine from "./DynamicRenovationEngine";
import InvestmentMetrics from "./InvestmentMetrics";
import InvestmentModel from "./InvestmentModel";
import InvestmentScenarioSimulator from "./InvestmentScenarioSimulator";
import RenovationROI from "./RenovationROI";
import ScenarioBuilder from "./ScenarioBuilder";
import ScenarioComparison, { SCENARIO_COMPARISON_ID } from "./ScenarioComparison";
import { useSavedScenarios } from "./useSavedScenarios";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { SPACE } from "./theme";
import type { PanelProps } from "./PremiumDashboard";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";

/** Remounts a model when another property opens, so slider ranges and stress tests do not carry over. */
function useHomeKey(): string {
  return useOpenProperty().id ?? "sample";
}

function useIsSynced(): boolean {
  // Only the connection matters here, so editing an assumption does not re-render the merged view's frame.
  const connectedProperty = useConnectedProperty();
  return connectedProperty.propertyId !== null && connectedProperty.property?.data_sync_status === "synced";
}

/** Investment Analysis: the editable model, then the same questions answered from the property's data alone. */
export function InvestmentAnalysisView(props: PanelProps) {
  const isSynced = useIsSynced();
  const homeKey = useHomeKey();
  return (
    <>
      <InvestmentModel key={homeKey} {...props} />
      <Fold id={WORKSPACE_ANCHORS.metrics} className="mt-4" title={isSynced ? "This property’s live data" : "More return measures"} detail="Net operating income, debt coverage and total return, from the value and rent estimate">
        <InvestmentMetrics {...props} />
      </Fold>
    </>
  );
}

/** Work before listing: national recoup rates on the costs entered, then the same projects at today's construction costs. */
export function RenovationView(props: PanelProps) {
  return (
    <>
      <RenovationROI />
      <Fold id={WORKSPACE_ANCHORS.costAdjusted} className="mt-2" title="The same work at today’s costs" detail="What each project costs now compared with 2024, from the government’s construction cost indexes">
        <DynamicRenovationEngine {...props} />
      </Fold>
    </>
  );
}

/** Scenarios: three return cases, a stress test of rate, rent and occupancy, then saved plans side by side. */
export function ReturnScenariosView() {
  const saved = useSavedScenarios();
  const homeKey = useHomeKey();
  return (
    <>
      <InvestmentScenarioSimulator key={homeKey} scenarios={saved.scenarios} />
      <div className={`mt-2 ${SPACE.folds}`}>
        <Fold id={WORKSPACE_ANCHORS.whatIf} title="What if rates, rent or vacancy change?" detail="Test a worse case. The figures you entered stay as they are">
          <ScenarioBuilder key={homeKey} onSave={saved.save} />
        </Fold>
        {/* A browser that refuses to keep a plan says so in here, so it opens then. */}
        <Fold id={SCENARIO_COMPARISON_ID} isOpen={saved.storageWarning !== null} title="Save and compare plans" detail={saved.scenarios.length === 0 ? "Save these figures under a name, change something and see both side by side" : `${saved.scenarios.length} saved for this property`}>
          <ScenarioComparison saved={saved} />
        </Fold>
      </div>
    </>
  );
}
