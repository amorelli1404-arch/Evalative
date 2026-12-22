"use client";

/**
 * components/dashboard/CombinedViews.tsx
 *
 * Sections that used to split one question across two sub-tabs -- one on
 * your own typed-in figures, one on the connected property's real data --
 * now show both on a single page, the model first. Each part carries an id so that the
 * old view keys (metrics, dynamic_renovation, scenario) can still deep-link
 * to it; see VIEW_ALIASES in PremiumDashboard.
 */

import type { ReactNode } from "react";
import { useConnectedProperty } from "./AssumptionsContext";
import DynamicRenovationEngine from "./DynamicRenovationEngine";
import InvestmentMetrics from "./InvestmentMetrics";
import InvestmentModel from "./InvestmentModel";
import InvestmentScenarioSimulator from "./InvestmentScenarioSimulator";
import RenovationROI from "./RenovationROI";
import ScenarioBuilder from "./ScenarioBuilder";
import ScenarioComparison, { SCENARIO_COMPARISON_ID } from "./ScenarioComparison";
import { useSavedScenarios } from "./useSavedScenarios";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { COLORS, FONT_FAMILY } from "./theme";
import type { PanelProps } from "./PremiumDashboard";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";

/** One part of a merged view, spaced like any other section. Its content carries the visible heading. */
function Part({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <section id={id} aria-label={label} className="ws-anchor mt-8">
      {children}
    </section>
  );
}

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
      <Part id={WORKSPACE_ANCHORS.metrics} label={isSynced ? "This property's synced data" : "Investment metrics"}>
        <InvestmentMetrics {...props} isSynced={isSynced} />
      </Part>
    </>
  );
}

/** Renovation: national recoup rates on your costs, then (Max) the same projects at today's construction costs. */
export function RenovationView(props: PanelProps) {
  return (
    <>
      <RenovationROI onNavigate={props.onNavigate} />
      {props.tier === "max" ? (
        <Part id={WORKSPACE_ANCHORS.costAdjusted} label="Adjusted for today's construction costs">
          <DynamicRenovationEngine {...props} />
        </Part>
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
      <Part id={WORKSPACE_ANCHORS.whatIf} label="What if: stress-test rate, rent and occupancy">
        <ScenarioBuilder key={homeKey} onSave={saved.save} />
      </Part>
      <Part id={SCENARIO_COMPARISON_ID} label="Scenario comparison">
        <ScenarioComparison saved={saved} />
      </Part>
    </>
  );
}
