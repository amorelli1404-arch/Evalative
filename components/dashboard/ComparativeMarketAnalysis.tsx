"use client";

import type { ReactNode } from "react";
import { COLORS, FONT_FAMILY } from "./theme";
import { recalculateEstimateFromComps, type CompProperty } from "../../lib/premiumTypes";
import { AssumptionFields, useAssumptions } from "./AssumptionsContext";
import { DataTable, Eyebrow, Panel, SectionHeader, formatCurrency, formatEstimate, type DataTableColumn } from "./ui";

/** The figures of a comparable left out of the estimate are struck through, and still readable. */
function dimmed(comp: CompProperty, content: ReactNode): ReactNode {
  return comp.included ? content : <span style={{ color: COLORS.inkMuted, textDecoration: "line-through" }}>{content}</span>;
}

function comparableColumns(onToggle: (id: string) => void): DataTableColumn<CompProperty>[] {
  return [
    {
      key: "location",
      label: "Comparable",
      isRowHeader: true,
      minWidth: 210,
      cell: (comp) => (
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={comp.included} onChange={() => onToggle(comp.id)} aria-label={`Include ${comp.addressLabel} in the estimate`} style={{ accentColor: COLORS.accent }} />
          <span>
            {dimmed(comp, comp.addressLabel)}
            {!comp.included && <span className="block text-xs mt-0.5" style={{ color: COLORS.inkMuted }}>Not included</span>}
          </span>
        </label>
      ),
    },
    { key: "price", label: "Price", isNumeric: true, color: COLORS.ink, cell: (comp) => dimmed(comp, formatCurrency(comp.salePrice)) },
    { key: "sqft", label: "Sq ft", isNumeric: true, cell: (comp) => dimmed(comp, comp.sqft.toLocaleString("en-US")) },
    { key: "perSqft", label: "$/sq ft", isNumeric: true, cell: (comp) => dimmed(comp, comp.sqft > 0 ? `$${Math.round(comp.salePrice / comp.sqft)}` : "—") },
    { key: "days", label: "Days on market", isNumeric: true, cell: (comp) => dimmed(comp, comp.daysOnMarket ?? "—") },
    { key: "distance", label: "Distance", isNumeric: true, cell: (comp) => dimmed(comp, comp.distanceMiles === null ? "—" : `${comp.distanceMiles.toFixed(1)} mi`) },
  ];
}

export default function ComparativeMarketAnalysis() {
  const { assumptions, comps, toggleComp } = useAssumptions();
  const estimatedValue = recalculateEstimateFromComps(comps, assumptions.livingAreaSqft);
  const includedCount = comps.filter((c) => c.included).length;

  return (
    <div className="flex flex-col gap-10">
      <div>
        <SectionHeader
          className="mb-8"
          level="view"
          eyebrow="Comparables estimator"
          title="What are similar homes priced at?"
          description="Untick any home that isn't a fair match and the estimate updates."
          action={
            <span className="text-sm" aria-live="polite" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {includedCount} of {comps.length} included
            </span>
          }
        />

        <div className="mb-6">
          <DataTable caption="Comparables used for the estimate" columns={comparableColumns(toggleComp)} rows={comps} rowKey={(comp) => comp.id} />
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <Panel tone="accent">
            <Eyebrow className="mb-1">Estimated value from included comps</Eyebrow>
            <span className="text-2xl" style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>
              {estimatedValue !== null ? formatEstimate(estimatedValue) : "Include at least 1 comp"}
            </span>
            {estimatedValue !== null && (
              <p className="text-xs mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Average price per sq ft of the included comparables × your {assumptions.livingAreaSqft.toLocaleString("en-US")} sq ft.
              </p>
            )}
          </Panel>
          <AssumptionFields keys={["livingAreaSqft", "homeValue"]} />
        </div>
      </div>

    </div>
  );
}
