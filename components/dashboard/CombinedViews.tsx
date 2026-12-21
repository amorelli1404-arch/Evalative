"use client";

/**
 * components/dashboard/CombinedViews.tsx
 *
 * Sections that used to split one question across two sub-tabs -- one on
 * your own typed-in figures, one on the connected property's real data --
 * now show both on a single page. The real-data part appears only once a
 * property is synced, so the sample property never shows an empty "connect
 * first" panel next to a working model. Each part carries an id so that the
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
import ScenarioComparison from "./ScenarioComparison";
import { useSavedScenarios } from "./useSavedScenarios";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow } from "./ui";
import type { PanelProps } from "./PremiumDashboard";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";

/** One part of a merged view. `showLabel` is off when the part already has its own heading. */
function Part({ id, label, children, showLabel = true }: { id: string; label: string; children: ReactNode; showLabel?: boolean }) {
  return (
    <section id={id} aria-label={label} className="ws-anchor mt-16 pt-12" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      {showLabel && <Eyebrow>{label}</Eyebrow>}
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

/** Investment Analysis: the editable model, plus the real-data metrics once a property is synced. */
export function InvestmentAnalysisView(props: PanelProps) {
  const isSynced = useIsSynced();
  const homeKey = useHomeKey();
  if (!isSynced) {
    return (
      <>
        <InvestmentModel key={homeKey} {...props} />
        <Part id={WORKSPACE_ANCHORS.metrics} label="Investment metrics" showLabel={false}>
          <InvestmentMetrics {...props} />
        </Part>
      </>
    );
  }
  return (
    <>
      <section id={WORKSPACE_ANCHORS.metrics} aria-label="This property's synced data" className="ws-anchor">
        <Eyebrow>This property&apos;s synced data</Eyebrow>
        <InvestmentMetrics {...props} />
      </section>
      <Part id="view-model" label="Your model · move the levers">
        <InvestmentModel key={homeKey} {...props} />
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
        <Part id={WORKSPACE_ANCHORS.costAdjusted} label="Adjusted for today's construction costs" showLabel={false}>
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
      <InvestmentScenarioSimulator key={homeKey} />
      <Part id={WORKSPACE_ANCHORS.whatIf} label="What if · stress-test rate, rent and occupancy">
        <ScenarioBuilder key={homeKey} onSave={saved.save} />
      </Part>
      <Part id="view-scenario-comparison" label="Scenario comparison">
        <ScenarioComparison saved={saved} />
      </Part>
    </>
  );
}
