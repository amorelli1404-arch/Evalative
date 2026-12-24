"use client";

/**
 * components/dashboard/CombinedViews.tsx
 *
 * Sections that used to split one question across two sub-tabs -- one on
 * your own typed-in figures, one on the connected property's real data --
 * now show both on a single page: the model, then the other part behind one
 * row. Each part carries an id so that the
 * old view keys (metrics, dynamic_renovation, scenario) can still deep-link
 * to it; see VIEW_ALIASES in PremiumDashboard.
 */

import { useConnectedProperty } from "./AssumptionsContext";
import Fold from "./Fold";
import { MaxBadge } from "./ui";
import DynamicRenovationEngine from "./DynamicRenovationEngine";
import InvestmentMetrics from "./InvestmentMetrics";
import InvestmentModel from "./InvestmentModel";
import InvestmentScenarioSimulator from "./InvestmentScenarioSimulator";
import RenovationROI from "./RenovationROI";
import ScenarioBuilder from "./ScenarioBuilder";
import ScenarioComparison, { SCENARIO_COMPARISON_ID } from "./ScenarioComparison";
import { useSavedScenarios } from "./useSavedScenarios";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { COLORS, FONT_FAMILY, SPACE } from "./theme";
import type { PanelProps } from "./PremiumDashboard";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";

/** Remounts a model when another home opens, so slider ranges and stress tests do not carry over. */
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
      <Fold id={WORKSPACE_ANCHORS.metrics} className="mt-4" title={isSynced ? "This property’s live data" : "For investors: more measures"} detail="Net income, how far the rent covers the loan, and total return, from the value and rent estimate">
        <InvestmentMetrics {...props} />
      </Fold>
    </>
  );
}

/** Renovation: national recoup rates on your costs, then (Max) the same projects at today's construction costs. */
export function RenovationView(props: PanelProps) {
  return (
    <>
      <RenovationROI onNavigate={props.onNavigate} />
      {props.tier === "max" ? (
        <Fold id={WORKSPACE_ANCHORS.costAdjusted} className="mt-2" title="Renovation at today’s prices" detail="The same projects at today’s construction costs, from the government’s cost indexes" badge={<MaxBadge />}>
          <DynamicRenovationEngine {...props} />
        </Fold>
      ) : (
        <p id={WORKSPACE_ANCHORS.costAdjusted} className="ws-anchor mt-10 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Max adjusts these projects for today&apos;s construction costs, using the government cost index.{" "}
          <a href="/pricing" className="ws-link" style={{ color: COLORS.ink }}>Compare plans</a>
        </p>
      )}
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
        <Fold id={WORKSPACE_ANCHORS.whatIf} title="What if rates, rent or empty months change?" detail="Try a worse case. Your own figures stay as they are">
          <ScenarioBuilder key={homeKey} onSave={saved.save} />
        </Fold>
        {/* A browser that refuses to keep a plan says so in here, so it opens then. */}
        <Fold id={SCENARIO_COMPARISON_ID} isOpen={saved.storageWarning !== null} title="Save and compare plans" detail={saved.scenarios.length === 0 ? "Keep these numbers under a name, change something and see both side by side" : `${saved.scenarios.length} saved for this property`}>
          <ScenarioComparison saved={saved} />
        </Fold>
      </div>
    </>
  );
}
