"use client";

/**
 * Renovation › cost-adjusted renovation.
 *
 * Takes a price for each project in 2024 dollars and brings it to today's
 * cost with the BLS construction-cost multiplier from the valuation report,
 * then shows how much of today's cost the resale bump recovers. Replaces
 * the former hand-set "material / labour trend" sliders.
 */

import { useState } from "react";
import type { ValuationReport } from "../../lib/api/client";
import SourcedContent from "./SourcedContent";
import { useValuationReportSource } from "./usePropertyData";
import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, type ProjectType } from "../../lib/premiumTypes";
import { calculateCostAdjustedRenovation, describeCostDrift } from "../../lib/renovationCost";
import type { PanelProps } from "./PremiumDashboard";
import { endSentence } from "../../lib/sentence";
import { COLORS, FONT_FAMILY } from "./theme";
import { Disclosure, EngineHeader, NumberField, Panel, SourceNote, StatRow, formatCurrency } from "./ui";

type ConstructionCosts = NonNullable<ValuationReport["construction_costs"]>;

const HEADER = (
  <EngineHeader
    title="Cost-adjusted renovation"
    description="What a project costs today compared with 2024, from the government's construction cost indexes — and how much of it you get back at resale."
  />
);

function monthYear(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/** Presentational: one cost index reading. Exported so it can be shown with a captured response. */
export function CostAdjustedRenovation({ costs }: { costs: ConstructionCosts }) {
  const [selectedType, setSelectedType] = useState<ProjectType>("kitchen_minor");
  const [prices2024, setPrices2024] = useState<Partial<Record<ProjectType, number>>>({});
  const price2024 = prices2024[selectedType] ?? NATIONAL_ROI_BY_PROJECT[selectedType].baselineCost;
  const result = calculateCostAdjustedRenovation(selectedType, price2024, costs.cost_multiplier_vs_2024);
  const outOfPocket = result.todayCost - result.valueAdded;

  return (
    <div>
      {HEADER}
      <p className="text-base mb-6 max-w-2xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        Remodelling materials and labour now cost {describeCostDrift(costs.cost_multiplier_vs_2024)}.
      </p>

      <div className="flex gap-2 mb-6 flex-wrap" role="group" aria-label="Project type">
        {PROJECT_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={selectedType === type}
            onClick={() => setSelectedType(type)}
            className="px-3 py-1.5 text-xs rounded-sm border"
            style={{
              fontFamily: FONT_FAMILY.body,
              borderColor: selectedType === type ? COLORS.gold : COLORS.hairline,
              backgroundColor: selectedType === type ? COLORS.goldSoft : COLORS.raised,
              color: COLORS.ink,
            }}
          >
            {NATIONAL_ROI_BY_PROJECT[type].label}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <div className="flex flex-col gap-3">
          <NumberField
            label="Price for this project in 2024 dollars ($)"
            value={price2024}
            step={500}
            min={0}
            onChange={(v) => setPrices2024((prev) => ({ ...prev, [selectedType]: v }))}
          />
          <p className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Prefilled with a national rule-of-thumb cost, not a quote. Replace it with a 2024 quote or price you trust.
          </p>
        </div>

        <Panel tone="gold">
          <StatRow label="Cost today" value={formatCurrency(result.todayCost)} strong />
          <StatRow
            label={result.extraCostSince2024 >= 0 ? "More than in 2024" : "Less than in 2024"}
            value={formatCurrency(Math.abs(result.extraCostSince2024))}
          />
          <StatRow label="Value added at resale" value={formatCurrency(result.valueAdded)} />
          <StatRow label="Share of today's cost recovered" value={`${result.recoupPercent}%`} strong />
          <StatRow
            label={outOfPocket > 0 ? "Out of pocket after resale bump" : "Gain after resale bump"}
            value={formatCurrency(Math.abs(outOfPocket))}
            color={outOfPocket > 0 ? COLORS.clay : COLORS.moss}
          />
        </Panel>
      </div>

      <div className="mt-6">
        <SourceNote>
          Cost index: materials as of {monthYear(costs.materials_as_of)}, labour as of {monthYear(costs.labor_as_of)}. {endSentence(costs.attribution)}
        </SourceNote>
        <Disclosure summary="How this is calculated">
          Today&apos;s cost is your 2024 price × {costs.cost_multiplier_vs_2024.toFixed(4)}: the latest producer price index for
          residential construction materials and the construction wage index, each compared with its 2024 average and blended
          55% materials, 45% labour. The resale bump is the national recoup rate for this project (
          {result.nationalRecoupPercent}%) applied to the 2024 price, on the assumption that buyers don&apos;t pay more for a
          finished project because it cost more to build. National figures, not quotes for this address.
        </Disclosure>
      </div>
    </div>
  );
}

/** Container: the cost index from the connected property's report, or labelled demo data when none is connected. */
export default function DynamicRenovationEngine({ onNavigate }: PanelProps) {
  const sourced = useValuationReportSource();
  return (
    <div>
      {HEADER}
      <SourcedContent sourced={sourced} subject="the construction cost index" lines={3} onNavigate={onNavigate}>
        {(report) =>
          report.construction_costs ? (
            <CostAdjustedRenovation costs={report.construction_costs} />
          ) : (
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>The construction cost index has not been loaded yet.</p>
          )
        }
      </SourcedContent>
    </div>
  );
}
