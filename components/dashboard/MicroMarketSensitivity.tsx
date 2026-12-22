"use client";

import { useState } from "react";
import { COLORS, FONT_FAMILY } from "./theme";
import { calculateMicroMarketSensitivity } from "../../lib/premiumTypes";
import { SAMPLE_RATE_HISTORY } from "../../lib/sampleData";
import { useAssumptions } from "./AssumptionsContext";
import LineChart from "./LineChart";
import { EngineHeader, Eyebrow, Figure, Panel, RangeField, SectionTitle, StatRow, Text, formatSignedCurrency, plainSentence, signedPercent } from "./ui";

const RATE_POINTS = SAMPLE_RATE_HISTORY.map((p) => ({
  label: p.weekLabel === "now" ? "Now" : `${parseInt(p.weekLabel, 10)} weeks ago`,
  value: p.ratePercent,
}));

export default function MicroMarketSensitivity() {
  const { assumptions } = useAssumptions();
  const [sensitivityCoefficient, setSensitivityCoefficient] = useState(1.3);
  const currentRate = SAMPLE_RATE_HISTORY[SAMPLE_RATE_HISTORY.length - 1].ratePercent;
  const rateChange30d = Math.round((currentRate - SAMPLE_RATE_HISTORY[SAMPLE_RATE_HISTORY.length - 5].ratePercent) * 100) / 100;

  const result = calculateMicroMarketSensitivity(sensitivityCoefficient, currentRate, rateChange30d);
  const dollarImpact = Math.round(assumptions.homeValue * (result.projectedLocalPriceImpactPercent / 100));
  const impactColor = result.projectedLocalPriceImpactPercent >= 0 ? COLORS.moss : COLORS.clay;

  return (
    <div>
      <EngineHeader
        title="Micro-market sensitivity and rate tracking"
        description="How much your specific market moves, up or down, for every 1% change in mortgage rates."
      />

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <section>
          <SectionTitle className="mb-1">30-year fixed rate, last 8 weeks</SectionTitle>
          <LineChart name="30-year fixed rate by week" points={RATE_POINTS} formatValue={(v) => `${v.toFixed(2)}%`} surface={COLORS.canvas} />
          <div className="mt-6">
            <StatRow label="Current rate" value={`${currentRate}%`} />
            <StatRow label="30-day change" value={signedPercent(rateChange30d)} color={rateChange30d < 0 ? COLORS.moss : COLORS.clay} />
          </div>
        </section>

        <section>
          <RangeField
            label="Local sensitivity coefficient" display={`${sensitivityCoefficient.toFixed(1)}×`}
            value={sensitivityCoefficient} min={0.4} max={2.0} step={0.1} onChange={setSensitivityCoefficient}
          />
          <Panel tone="gold">
            <Eyebrow className="mb-1">Projected local price impact</Eyebrow>
            <Figure color={impactColor}>{signedPercent(result.projectedLocalPriceImpactPercent)}</Figure>
            <p className="mb-4 mt-1 text-[15px] font-semibold" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              About {formatSignedCurrency(dollarImpact)} on your home
            </p>
            <Text>{plainSentence(result.interpretation)}</Text>
          </Panel>
        </section>
      </div>
    </div>
  );
}
