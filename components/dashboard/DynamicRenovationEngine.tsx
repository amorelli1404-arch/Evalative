"use client";

import { useState } from "react";
import { COLORS } from "./theme";
import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, calculateDynamicRenovationROI, type ProjectType } from "../../lib/premiumTypes";
import { EngineHeader, Panel, RangeField, SectionTitle, SourceNote, StatRow, choiceProps, formatCurrency, signedPercent } from "./ui";

export default function DynamicRenovationEngine() {
  const [selectedType, setSelectedType] = useState<ProjectType>("kitchen");
  const [materialTrend, setMaterialTrend] = useState(2.5);
  const [laborTrend, setLaborTrend] = useState(1.2);

  const result = calculateDynamicRenovationROI(selectedType, materialTrend, laborTrend);
  const base = NATIONAL_ROI_BY_PROJECT[selectedType];
  const netCost = result.costEstimate - result.adjustedValueAdded;

  return (
    <div>
      <EngineHeader
        title="Dynamic renovation ROI engine"
        description="Recoup rates adjusted for current material and labor cost movement, not the static national average."
      />

      <div role="group" aria-label="Project" className="mb-10 flex flex-wrap gap-2">
        {PROJECT_TYPES.map((type) => (
          <button key={type} type="button" onClick={() => setSelectedType(type)} aria-pressed={selectedType === type} {...choiceProps(selectedType === type)}>
            {NATIONAL_ROI_BY_PROJECT[type].label}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-x-14 gap-y-10 md:grid-cols-2">
        <section>
          <SectionTitle>Cost movement</SectionTitle>
          <RangeField
            label="Material cost index, 90-day trend" display={signedPercent(materialTrend)}
            value={materialTrend} min={-8} max={8} step={0.5} onChange={setMaterialTrend}
          />
          <RangeField
            label="Labor cost index, 90-day trend" display={signedPercent(laborTrend)}
            value={laborTrend} min={-8} max={8} step={0.5} onChange={setLaborTrend}
          />
          <SourceNote>National baseline recoup rate for this project: {Math.round(base.recoupRate * 100)}%</SourceNote>
        </section>

        <Panel tone="gold">
          <SectionTitle className="mb-2">{base.label}</SectionTitle>
          <StatRow label="Adjusted recoup rate" value={`${Math.round(result.adjustedRecoupRate * 100)}%`} strong />
          <StatRow label="Current cost estimate" value={formatCurrency(result.costEstimate)} />
          <StatRow label="Value added at resale" value={formatCurrency(result.adjustedValueAdded)} strong />
          <StatRow
            label={netCost > 0 ? "Out of pocket after resale bump" : "Gain after resale bump"}
            value={formatCurrency(Math.abs(netCost))}
            color={netCost > 0 ? COLORS.clay : COLORS.moss}
          />
        </Panel>
      </div>
    </div>
  );
}
