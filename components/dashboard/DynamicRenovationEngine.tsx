"use client";

/**
 * Work before listing: the same projects at today's construction costs.
 *
 * Takes a price for each project in 2024 dollars and brings it to today's
 * cost with the BLS construction-cost multiplier from the valuation report,
 * then shows how much of today's cost the resale bump recovers. Replaces
 * the former hand-set "material / labor trend" sliders.
 */

import { useState } from "react";
import type { ValuationReport } from "../../lib/api/client";
import SourcedContent from "./SourcedContent";
import { useValuationReportSource } from "./usePropertyData";
import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, type ProjectType } from "../../lib/premiumTypes";
import { calculateCostAdjustedRenovation, describeCostDrift } from "../../lib/renovationCost";
import type { PanelProps } from "./PremiumDashboard";
import { endSentence } from "../../lib/sentence";
import { Card, ChangingFigure, StatGrid, StatTile } from "./cards";
import { ChoiceGroup, type Choice } from "./kitchen/controls";
import { COLORS, TYPE } from "./theme";
import { Disclosure, NumberField, SourceNote, formatCurrency } from "./ui";

type ConstructionCosts = NonNullable<ValuationReport["construction_costs"]>;

const PROJECT_CHOICES: readonly Choice<ProjectType>[] = PROJECT_TYPES.map((type) => ({ value: type, label: NATIONAL_ROI_BY_PROJECT[type].label }));

const HEADER = (
  <p className="mb-4" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
    What a project costs today compared with 2024, from the government&apos;s construction cost indexes, and how much of that cost a sale is estimated to return.
  </p>
);

function monthYear(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/** Presentational: one cost index reading. Exported so it can be shown with a captured response. */
export function CostAdjustedRenovation({ costs, isDemo = false }: { costs: ConstructionCosts; isDemo?: boolean }) {
  const [selectedType, setSelectedType] = useState<ProjectType>("kitchen_minor");
  const [prices2024, setPrices2024] = useState<Partial<Record<ProjectType, number>>>({});
  const price2024 = prices2024[selectedType] ?? NATIONAL_ROI_BY_PROJECT[selectedType].baselineCost;
  const result = calculateCostAdjustedRenovation(selectedType, price2024, costs.cost_multiplier_vs_2024);
  const outOfPocket = result.todayCost - result.valueAdded;

  return (
    <Card titleId="cost-adjusted-title" title={`Remodeling materials and labor now cost ${describeCostDrift(costs.cost_multiplier_vs_2024)}`} tag={isDemo ? "Sample data" : undefined}>
      <ChoiceGroup label="Project type" value={selectedType} choices={PROJECT_CHOICES} onChange={setSelectedType} />

      <div className="mt-5 grid lg:grid-cols-12 gap-x-6 gap-y-5 items-start">
        <div className="lg:col-span-4">
          <NumberField
            label="Price for this project in 2024 dollars ($)"
            value={price2024}
            step={500}
            min={0}
            onChange={(v) => setPrices2024((prev) => ({ ...prev, [selectedType]: v }))}
          />
          <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
            Prefilled with a rough national cost, not a quote. Replace it with a 2024 quote or price you trust.
          </p>
        </div>

        <StatGrid isPaired label="At today's construction costs" className="lg:col-span-8">
          <StatTile label="Share of today's cost recovered" isMain>{result.recoupPercent}%</StatTile>
          <StatTile label="Cost today" detail={`${formatCurrency(Math.abs(result.extraCostSince2024))} ${result.extraCostSince2024 >= 0 ? "more than in 2024" : "less than in 2024"}`}>
            <ChangingFigure value={result.todayCost} format={formatCurrency} />
          </StatTile>
          <StatTile label="Added to sale price"><ChangingFigure value={result.valueAdded} format={formatCurrency} /></StatTile>
          <StatTile label={outOfPocket > 0 ? "Not recovered at sale" : "Gain at sale"} tone={outOfPocket > 0 ? "negative" : "positive"}>
            <ChangingFigure value={Math.abs(outOfPocket)} format={formatCurrency} />
          </StatTile>
        </StatGrid>
      </div>

      <div className="mt-4">
        <SourceNote>
          Cost index: materials as of {monthYear(costs.materials_as_of)}, labor as of {monthYear(costs.labor_as_of)}. {endSentence(costs.attribution)}
        </SourceNote>
        <Disclosure summary="How this is calculated">
          Today&apos;s cost is your 2024 price × {costs.cost_multiplier_vs_2024.toFixed(4)}: the latest producer price index for
          residential construction materials and the construction wage index, each compared with its 2024 average and blended
          55% materials, 45% labor. The value added at resale is the national recoup rate for this project (
          {result.nationalRecoupPercent}%) applied to the 2024 price, assuming that buyers don&apos;t pay more for a
          finished project because it cost more to build. National figures, not quotes for this address.
        </Disclosure>
      </div>
    </Card>
  );
}

/** Container: the cost index from the connected property's report, or labelled sample data when none is connected. */
export default function DynamicRenovationEngine({ onNavigate }: PanelProps) {
  const sourced = useValuationReportSource();
  return (
    <div>
      {HEADER}
      <SourcedContent sourced={sourced} subject="the construction cost index" isForAnyHome lines={3} onNavigate={onNavigate}>
        {(report, isDemo) =>
          report.construction_costs ? (
            <CostAdjustedRenovation costs={report.construction_costs} isDemo={isDemo} />
          ) : (
            <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>The construction cost index has not been loaded yet.</p>
          )
        }
      </SourcedContent>
    </div>
  );
}
