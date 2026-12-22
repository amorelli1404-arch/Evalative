"use client";

import { useState } from "react";
import { COLORS, FONT_FAMILY } from "./theme";
import { calculateScenarioOutcome, type ScenarioInputs, type VerdictOutcome } from "../../lib/premiumTypes";
import { useAssumptions } from "./AssumptionsContext";
import { Eyebrow, Figure, Meter, Panel, RangeField, SectionTitle, TextAction, ViewHeader, formatSignedCurrency, signedPercent } from "./ui";

const VERDICT_COLOR: Record<VerdictOutcome, string> = {
  sell_now: COLORS.clay,
  rent_out: COLORS.moss,
  hold: COLORS.ochre,
  renovate_now: COLORS.moss,
  wait: COLORS.ochre,
};

const START: Omit<ScenarioInputs, "holdingPeriodYears"> = {
  interestRateDeltaPercent: 0,
  marketAdjustmentPercent: 0,
  occupancyRatePercent: 95,
};

export default function ScenarioBuilder() {
  const { assumptions, financingInputs } = useAssumptions();
  const [inputs, setInputs] = useState<ScenarioInputs>({ ...START, holdingPeriodYears: assumptions.holdingYears });
  const update = <K extends keyof ScenarioInputs>(key: K, value: number) => setInputs((prev) => ({ ...prev, [key]: value }));

  const output = calculateScenarioOutcome(inputs, financingInputs);
  const effectiveRate = Math.max(0, assumptions.interestRatePercent + inputs.interestRateDeltaPercent);

  return (
    <div className="flex flex-col gap-10">
      <ViewHeader title="What if rates, rents or occupancy move?">
        Starts from your property&apos;s numbers on the Overview tab. The mortgage is re-priced at the new rate, and rent is
        scaled by the market adjustment and occupancy.
      </ViewHeader>

      {/* On a phone the outcome stands above the sliders, or one would move them blind. */}
      <div className="grid items-start gap-x-14 gap-y-8 md:grid-cols-2">
        <section aria-label="Variables" className="order-last md:order-none">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <SectionTitle className="">Adjust the variables</SectionTitle>
            <TextAction onClick={() => setInputs({ ...START, holdingPeriodYears: assumptions.holdingYears })} muted>Reset</TextAction>
          </div>
          <RangeField
            label={`Interest rate change (to ${effectiveRate.toFixed(2)}%)`}
            display={signedPercent(inputs.interestRateDeltaPercent)}
            value={inputs.interestRateDeltaPercent} min={-2} max={2} step={0.25}
            onChange={(v) => update("interestRateDeltaPercent", v)}
          />
          <RangeField
            label="Holding period"
            display={`${inputs.holdingPeriodYears} yrs`}
            value={inputs.holdingPeriodYears} min={1} max={10} step={1}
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
            value={inputs.occupancyRatePercent} min={80} max={100} step={1}
            onChange={(v) => update("occupancyRatePercent", v)}
          />
        </section>

        <Panel tone="gold">
          <div aria-live="polite">
            <Eyebrow className="mb-1">Verdict</Eyebrow>
            <Figure color={VERDICT_COLOR[output.verdict]}>{output.verdictLabel}</Figure>
            <div className="mt-5 grid grid-cols-2 gap-x-6">
              <div>
                <Eyebrow className="mb-1">Projected monthly net</Eyebrow>
                <Figure size="md" color={output.projectedMonthlyNet >= 0 ? COLORS.moss : COLORS.clay}>
                  {formatSignedCurrency(output.projectedMonthlyNet)}
                  <span className="ml-1 text-sm font-normal" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>a month</span>
                </Figure>
              </div>
              <div>
                <Eyebrow className="mb-1">Confidence score</Eyebrow>
                <Figure size="md">{output.confidenceScore}%</Figure>
                <div className="mt-2.5">
                  <Meter percent={output.confidenceScore} thin color={COLORS.ink} />
                </div>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
