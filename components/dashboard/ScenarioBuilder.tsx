"use client";

/**
 * components/dashboard/ScenarioBuilder.tsx
 *
 * The what-if stress test: move rate, rent, occupancy and holding period
 * without touching the model itself. The result is the same calculation the
 * model uses (computeScenarioOutcome on the stressed assumptions), shown
 * against the current figures, and can be saved for comparison. The hold,
 * rent or sell reading is the separate decision rule in premiumTypes.
 */

import { useState } from "react";
import { calculateScenarioOutcome, type PropertyAssumptions, type ScenarioInputs, type VerdictOutcome } from "../../lib/premiumTypes";
import { computeScenarioOutcome, diffScenarios, formatMetricDelta, formatMetricValue, stressToAssumptions, type ScenarioMetricDiff } from "../../lib/scenarioCompare";
import { useAssumptions } from "./AssumptionsContext";
import { Card, SecondaryButton } from "./cards";
import SaveScenarioForm from "./SaveScenarioForm";
import { differenceTone } from "./ScenarioComparison";
import { COLORS, TYPE } from "./theme";
import { DataTable, Disclosure, RangeField, signedPercent, type DataTableColumn } from "./ui";
import type { SavedScenarios } from "./useSavedScenarios";

const VERDICT_COLOR: Record<VerdictOutcome, string> = {
  sell_now: COLORS.clay,
  rent_out: COLORS.moss,
  hold: COLORS.ochre,
  renovate_now: COLORS.moss,
  wait: COLORS.ochre,
};

const MIN_OCCUPANCY_PERCENT = 80;
const MAX_HOLDING_YEARS = 10;
/** Three columns, few enough to fit a phone without scrolling. */
const TABLE_MIN_WIDTH_PX = 280;

const RESULT_COLUMNS: DataTableColumn<ScenarioMetricDiff>[] = [
  { key: "outcome", label: "Outcome", isRowHeader: true, cell: (diff) => diff.label },
  { key: "model", label: "Your figures now", isNumeric: true, cell: (diff) => formatMetricValue(diff.unit, diff.base) },
  {
    key: "stressed",
    label: "What-if test",
    isNumeric: true,
    color: COLORS.ink,
    cell: (diff) => {
      const tone = differenceTone(diff.isBetter);
      return (
        <>
          <span className="block">{formatMetricValue(diff.unit, diff.other)}</span>
          <span className="block mt-0.5" style={{ ...TYPE.source, color: tone.color }}>{formatMetricDelta(diff.unit, diff.delta)}{tone.word}</span>
        </>
      );
    },
  },
];

/** Sliders at rest describe the current model, so nothing differs until one is moved. */
function atRest(assumptions: PropertyAssumptions): ScenarioInputs {
  return {
    interestRateDeltaPercent: 0,
    marketAdjustmentPercent: 0,
    occupancyRatePercent: Math.max(MIN_OCCUPANCY_PERCENT, Math.ceil(100 - assumptions.vacancyPercent)),
    holdingPeriodYears: assumptions.holdingYears,
  };
}

interface VariablesProps {
  inputs: ScenarioInputs;
  assumptions: PropertyAssumptions;
  onMove: <K extends keyof ScenarioInputs>(key: K, value: number) => void;
}

function Variables({ inputs, assumptions, onMove }: VariablesProps) {
  const effectiveRate = Math.max(0, assumptions.interestRatePercent + inputs.interestRateDeltaPercent);
  return (
    <div role="group" aria-label="Change these to see">
      <RangeField
        label={`Interest rate change (→ ${effectiveRate.toFixed(2)}%)`}
        display={signedPercent(inputs.interestRateDeltaPercent)}
        value={inputs.interestRateDeltaPercent} min={-2} max={2} step={0.25}
        onChange={(v) => onMove("interestRateDeltaPercent", v)}
      />
      <RangeField
        label="Years you keep it"
        display={`${inputs.holdingPeriodYears} yrs`}
        value={inputs.holdingPeriodYears} min={1} max={Math.max(MAX_HOLDING_YEARS, assumptions.holdingYears)} step={1}
        onChange={(v) => onMove("holdingPeriodYears", v)}
      />
      <RangeField
        label="Change in rent"
        display={signedPercent(inputs.marketAdjustmentPercent)}
        value={inputs.marketAdjustmentPercent} min={-10} max={10} step={1}
        onChange={(v) => onMove("marketAdjustmentPercent", v)}
      />
      <RangeField
        label="Share of the year it is rented"
        display={`${inputs.occupancyRatePercent}%`}
        value={inputs.occupancyRatePercent} min={MIN_OCCUPANCY_PERCENT} max={100} step={1}
        onChange={(v) => onMove("occupancyRatePercent", v)}
      />
    </div>
  );
}

export default function ScenarioBuilder({ onSave }: { onSave: SavedScenarios["save"] }) {
  const { assumptions, financingInputs } = useAssumptions();
  const [moved, setMoved] = useState<Partial<ScenarioInputs>>({});
  const inputs: ScenarioInputs = { ...atRest(assumptions), ...moved };

  const stressed = stressToAssumptions(assumptions, inputs);
  const headline = diffScenarios(computeScenarioOutcome(assumptions), computeScenarioOutcome(stressed)).filter((diff) => diff.isHeadline);
  // The verdict uses the same vacancy as the cash flow above it, never a kinder one.
  const output = calculateScenarioOutcome({ ...inputs, occupancyRatePercent: 100 - stressed.vacancyPercent }, financingInputs);

  return (
    <Card
      titleId="what-if-title"
      title="What if rates, rent or empty months change?"
      description="Try a worse case here. Your own figures stay as they are."
      action={<SecondaryButton className="no-print" onClick={() => setMoved({})}>Reset the what-if test</SecondaryButton>}
    >
      <div className="grid lg:grid-cols-2 gap-x-10 gap-y-4">
        <div className="min-w-0">
          <Variables inputs={inputs} assumptions={assumptions} onMove={(key, value) => setMoved((prev) => ({ ...prev, [key]: value }))} />
          <div className="flex items-baseline justify-between gap-4 p-3" style={{ backgroundColor: COLORS.inset, borderRadius: "var(--ws-radius)" }}>
            <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Hold, rent or sell</span>
            <span className="text-right" style={{ ...TYPE.subTitle, color: VERDICT_COLOR[output.verdict] }}>{output.verdictLabel}</span>
          </div>
          <Disclosure summary="How the what-if test works">
            The mortgage is worked out at the new rate, the rent changes by the amount you choose, and empty time can raise your empty months figure
            but never lower it.
          </Disclosure>
        </div>
        <div className="min-w-0">
          <DataTable caption="The what-if test next to your figures now" columns={RESULT_COLUMNS} rows={headline} rowKey={(diff) => diff.key} minWidth={TABLE_MIN_WIDTH_PX} />
          <div className="mt-4">
            <SaveScenarioForm id="save-stress-scenario" label="Save this what-if test as" placeholder="e.g. Rates up 1 point" isSecondary onSave={(name) => onSave(name, stressed)} />
          </div>
        </div>
      </div>
    </Card>
  );
}
