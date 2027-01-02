"use client";

/**
 * components/dashboard/ComparativeMarketAnalysis.tsx
 *
 * The comparables estimator: the shared comparables table with its include
 * switches, and the value the included listings imply for this property.
 */

import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { rowsFromEstimatorComparables } from "../../lib/comparableRows";
import { countsTowardEstimate, missingSizeNote, recalculateEstimateFromComps } from "../../lib/premiumTypes";
import { AssumptionFields, useAssumptions } from "./AssumptionsContext";
import ComparablesTable from "./ComparablesTable";
import { EmptyState } from "./states";
import { Eyebrow, Panel, SectionHeader, formatEstimate } from "./ui";
import { noEstimateStep } from "./useValuationEvidence";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { useWorkspace } from "./workspace/WorkspaceProvider";

/** A home typed in by hand has nothing to compare it with yet. */
function NoComparables() {
  const { canConnect } = useWorkspace();
  return (
    <div className="flex flex-col gap-8">
      <SectionHeader level="view" eyebrow="Comparables" title="Comparable listings and their asking prices" />
      <EmptyState title="No estimate yet">There are no comparables for this home. {noEstimateStep(canConnect)}</EmptyState>
      <div className="max-w-xl"><AssumptionFields keys={["livingAreaSqft", "homeValue"]} /></div>
    </div>
  );
}

export default function ComparativeMarketAnalysis() {
  const { assumptions, comps, toggleComp, connectedProperty } = useAssumptions();
  const isTypedHome = useOpenProperty().ownRecord !== null;
  const isDemo = connectedProperty.propertyId === null;
  const estimatedValue = recalculateEstimateFromComps(comps, assumptions.livingAreaSqft);
  const includedCount = comps.filter(countsTowardEstimate).length;
  const sizeNote = missingSizeNote(comps);
  if (isTypedHome) return <NoComparables />;

  return (
    <div className="flex flex-col gap-10">
      <div>
        <SectionHeader
          className="mb-8"
          level="view"
          eyebrow="Comparables"
          tag={isDemo ? "Sample data" : undefined}
          title="Comparable listings and their asking prices"
          description="These are asking prices from listings, not sale prices. Untick any that is not a fair match and the estimate updates."
          action={
            <span className="text-sm" aria-live="polite" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {includedCount} of {comps.length} included
            </span>
          }
        />

        <div className="mb-6">
          <ComparablesTable caption="Comparables used for the estimate" rows={rowsFromEstimatorComparables(comps)} onToggleIncluded={toggleComp} />
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <Panel tone="accent">
            <Eyebrow className="mb-1">Estimated value from the comparables you ticked</Eyebrow>
            <span className="text-2xl" style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>
              {estimatedValue !== null ? formatEstimate(estimatedValue) : sizeNote ? "No estimate" : "Tick at least 1 comparable"}
            </span>
            {sizeNote && <p className="mt-2" style={{ ...TYPE.body, color: COLORS.ink }}>{sizeNote}</p>}
            {estimatedValue !== null && (
              <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
                Average price per sq ft of the included comparables × {assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft of living area.
              </p>
            )}
          </Panel>
          <AssumptionFields keys={["livingAreaSqft", "homeValue"]} />
        </div>
      </div>

    </div>
  );
}
