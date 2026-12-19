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
import { COLORS, FONT_FAMILY } from "./theme";
import { calculateScenarioOutcome, type PropertyAssumptions, type ScenarioInputs, type VerdictOutcome } from "../../lib/premiumTypes";
import { computeScenarioOutcome, diffScenarios, formatMetricDelta, formatMetricValue, stressToAssumptions } from "../../lib/scenarioCompare";
import { useAssumptions } from "./AssumptionsContext";
import SaveScenarioForm from "./SaveScenarioForm";
import { differenceTone } from "./ScenarioComparison";
import { Eyebrow, Meter, Panel, RangeField, SectionTitle, signedPercent } from "./ui";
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

/** Sliders at rest describe the current model, so nothing differs until one is moved. */
function atRest(assumptions: PropertyAssumptions): ScenarioInputs {
  return {
    interestRateDeltaPercent: 0,
    marketAdjustmentPercent: 0,
    occupancyRatePercent: Math.max(MIN_OCCUPANCY_PERCENT, Math.ceil(100 - assumptions.vacancyPercent)),
    holdingPeriodYears: assumptions.holdingYears,
  };
}

export default function ScenarioBuilder({ onSave }: { onSave: SavedScenarios["save"] }) {
  const { assumptions, financingInputs } = useAssumptions();
  const [moved, setMoved] = useState<Partial<ScenarioInputs>>({});
  const inputs: ScenarioInputs = { ...atRest(assumptions), ...moved };
  const update = <K extends keyof ScenarioInputs>(key: K, value: number) => setMoved((prev) => ({ ...prev, [key]: value }));

  const stressed = stressToAssumptions(assumptions, inputs);
  const headline = diffScenarios(computeScenarioOutcome(assumptions), computeScenarioOutcome(stressed)).filter((diff) => diff.isHeadline);
  const output = calculateScenarioOutcome(inputs, financingInputs);
  const effectiveRate = Math.max(0, assumptions.interestRatePercent + inputs.interestRateDeltaPercent);

  return (
    <div className="grid md:grid-cols-2 gap-10">
      <div>
        <div className="flex items-baseline justify-between mb-6">
          <SectionTitle className="">Adjust the variables</SectionTitle>
          <button
            type="button"
            onClick={() => setMoved({})}
            className="ws-link text-xs"
            style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
          >
            Reset
          </button>
        </div>
        <RangeField
          label={`Interest rate change (→ ${effectiveRate.toFixed(2)}%)`}
          display={signedPercent(inputs.interestRateDeltaPercent)}
          value={inputs.interestRateDeltaPercent} min={-2} max={2} step={0.25}
          onChange={(v) => update("interestRateDeltaPercent", v)}
        />
        <RangeField
          label="Holding period"
          display={`${inputs.holdingPeriodYears} yrs`}
          value={inputs.holdingPeriodYears} min={1} max={Math.max(MAX_HOLDING_YEARS, assumptions.holdingYears)} step={1}
          onChange={(v) => update("holdingPeriodYears", v)}
        />
        <RangeField
          label="Market rent adjustment"
          display={signedPercent(inputs.marketAdjustmentPercent)}
          value={inputs.marketAdjustmentPercent} min={-10} max={10} step={1}
          onChange={(v) => update("marketAdjustmentPercent", v)}
        />
        <RangeField
          label="Occupancy rate"
          display={`${inputs.occupancyRatePercent}%`}
          value={inputs.occupancyRatePercent} min={MIN_OCCUPANCY_PERCENT} max={100} step={1}
          onChange={(v) => update("occupancyRatePercent", v)}
        />
      </div>

      <div>
        <SectionTitle className="mb-6">Against your current model</SectionTitle>
        <dl className="mb-6" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          {headline.map((diff) => {
            const tone = differenceTone(diff.isBetter);
            return (
              <div key={diff.key} className="flex items-baseline justify-between gap-4 py-2.5" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
                <dt className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{diff.label}</dt>
                <dd className="text-right shrink-0">
                  <span className="block text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{formatMetricValue(diff.unit, diff.other)}</span>
                  <span className="block text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: tone.color }}>{formatMetricDelta(diff.unit, diff.delta)}{tone.word}</span>
                </dd>
              </div>
            );
          })}
        </dl>
        <Panel padding="p-6">
          <div className="mb-5">
            <Eyebrow>Hold, rent or sell</Eyebrow>
            <span className="text-2xl" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: VERDICT_COLOR[output.verdict] }}>
              {output.verdictLabel}
            </span>
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <Eyebrow className="">Confidence score</Eyebrow>
              <span className="text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{output.confidenceScore}%</span>
            </div>
            <Meter percent={output.confidenceScore} />
          </div>
        </Panel>
        <p className="text-xs mt-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Starts from your current numbers and leaves them unchanged. The mortgage is re-priced at the new rate, rent
          moves by the market adjustment, and empty time can raise your vacancy figure but never lower it.
        </p>
        <div className="mt-6">
          <SaveScenarioForm id="save-stress-scenario" label="Save this stress test as" placeholder="e.g. Rates up 1 point" onSave={(name) => onSave(name, stressed)} />
        </div>
      </div>
    </div>
  );
}
