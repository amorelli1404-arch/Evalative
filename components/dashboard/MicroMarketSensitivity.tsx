"use client";

import { useState } from "react";
import SourcedContent from "./SourcedContent";
import TrendChart from "./charts/TrendChart";
import { useValuationReportSource } from "./usePropertyData";
import { endSentence } from "../../lib/sentence";
import { COLORS, FONT_FAMILY } from "./theme";
import { calculateMicroMarketSensitivity } from "../../lib/premiumTypes";
import type { MortgageRateHistory } from "../../lib/api/client";
import { summarizeRateHistory } from "../../lib/publicMarketData";
import { useAssumptions } from "./AssumptionsContext";
import { EngineHeader, Eyebrow, Panel, RangeField, SourceNote, StatRow, formatSignedCurrency, signedPercent } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

function signedPoints(value: number | null): string {
  if (value === null) return "Not available";
  const rounded = Math.round(value * 100) / 100;
  return `${rounded >= 0 ? "+" : "−"}${Math.abs(rounded).toFixed(2)} pts`;
}

/** One percent of price for each point of rates: a plain starting point, not a measured figure. */
const NEUTRAL_SENSITIVITY = 1;

const HEADER = (
  <EngineHeader
    level="view"
    eyebrow="Rate sensitivity"
    title="What if mortgage rates move?"
    description="Test how a change in mortgage rates could move this home's price, using a sensitivity you choose."
  />
);

export default function MicroMarketSensitivity({ onNavigate }: PanelProps) {
  const { assumptions } = useAssumptions();
  const sourced = useValuationReportSource();

  return (
    <div>
      {HEADER}
      <SourcedContent sourced={sourced} subject="mortgage rate history" lines={3} onNavigate={onNavigate}>
        {({ mortgage_rates: rates }, isDemo) =>
          rates && rates.points.length > 0 ? (
            <RateTracking rates={rates} homeValue={assumptions.homeValue} isDemo={isDemo} />
          ) : (
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>No mortgage rate history has been loaded yet.</p>
          )
        }
      </SourcedContent>
    </div>
  );
}

/** Presentational: rate history + sensitivity lever. Exported so it can be shown with a captured response. */
export function RateTracking({ rates, homeValue, isDemo = false }: { rates: MortgageRateHistory; homeValue: number; isDemo?: boolean }) {
  const [sensitivityCoefficient, setSensitivityCoefficient] = useState(NEUTRAL_SENSITIVITY);
  const summary = summarizeRateHistory(rates.points);
  if (!summary) return null;
  const rateChange30d = summary.change4wPctPoints ?? 0;
  const result = calculateMicroMarketSensitivity(sensitivityCoefficient, summary.currentRatePercent, rateChange30d);
  const dollarImpact = Math.round(homeValue * (result.projectedLocalPriceImpactPercent / 100));
  const impactColor = result.projectedLocalPriceImpactPercent >= 0 ? COLORS.moss : COLORS.clay;
  const changeColor = (v: number | null) => (v === null ? COLORS.inkMuted : v < 0 ? COLORS.moss : COLORS.clay);

  return (
    <div>
      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <Eyebrow>30-year fixed rate, last {rates.points.length} weeks</Eyebrow>
          <div className="mb-4">
            <TrendChart
              points={rates.points.map((p) => ({ label: p.week_ending, value: p.rate_percent }))}
              color={COLORS.accent}
              metric="30-year fixed rate"
              axisCaption="Average rate, % a year"
              formatValue={(v) => `${v.toFixed(2)}%`}
              isDemo={isDemo}
            />
          </div>
          <StatRow label={`Current rate (week ending ${summary.latestWeek})`} value={`${summary.currentRatePercent.toFixed(2)}%`} />
          <StatRow label="Change over 4 weeks" value={signedPoints(summary.change4wPctPoints)} color={changeColor(summary.change4wPctPoints)} />
          <StatRow label={`Change over ${rates.points.length} weeks`} value={signedPoints(summary.change52wPctPoints)} color={changeColor(summary.change52wPctPoints)} />
          <div className="mt-2"><SourceNote>{endSentence(rates.attribution)}</SourceNote></div>
        </div>

        <div>
          <RangeField
            label="Your assumption: % price change per 1 point of rates" display={`${sensitivityCoefficient.toFixed(1)}%`}
            value={sensitivityCoefficient} min={0.4} max={2.0} step={0.1} onChange={setSensitivityCoefficient}
          />
          <Panel tone="accent">
            <Eyebrow className="mb-1">Price effect at your assumption</Eyebrow>
            <span className="text-2xl block" style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600, letterSpacing: "-0.02em", color: impactColor }}>
              {signedPercent(result.projectedLocalPriceImpactPercent)}
            </span>
            <span className="text-sm block mb-3" style={{ fontFamily: FONT_FAMILY.mono, color: impactColor }}>
              ≈ {formatSignedCurrency(dollarImpact)} on your home
            </span>
            <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              {result.interpretation}
            </p>
            <p className="mt-2 text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {summary.change4wPctPoints === null ? "No 4-week rate change is available to apply yet." : `Applies the rate change of the last 4 weeks (${signedPoints(summary.change4wPctPoints)}).`}
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
