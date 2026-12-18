"use client";

import { useState } from "react";
import { ErrorState, LoadingState } from "./states";
import { COLORS, FONT_FAMILY } from "./theme";
import { calculateMicroMarketSensitivity } from "../../lib/premiumTypes";
import type { MortgageRateHistory } from "../../lib/api/client";
import { useValuationReport } from "../../lib/api/hooks";
import { summarizeRateHistory, type RatePoint } from "../../lib/publicMarketData";
import { useAssumptions } from "./AssumptionsContext";
import { EngineHeader, Eyebrow, Panel, RangeField, SourceNote, StatRow, TextAction, formatSignedCurrency, signedPercent } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

function signedPoints(value: number | null): string {
  if (value === null) return "Not available";
  const rounded = Math.round(value * 100) / 100;
  return `${rounded >= 0 ? "+" : ""}${rounded.toFixed(2)} pts`;
}

function RateSparkline({ points }: { points: RatePoint[] }) {
  const width = 480;
  const height = 100;
  const padding = 20;
  const values = points.map((p) => p.rate_percent);
  const minVal = Math.min(...values);
  const range = Math.max(...values) - minVal || 1;

  const xFor = (i: number) => padding + (i / Math.max(1, points.length - 1)) * (width - padding * 2);
  const yFor = (v: number) => height - padding - ((v - minVal) / range) * (height - padding * 2);
  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(i)} ${yFor(p.rate_percent)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label={`${points.length}-week 30-year fixed rate trend`}>
      <path d={pathD} fill="none" stroke={COLORS.gold} strokeWidth="2" />
      {points.map((p, i) => (
        <circle key={p.week_ending} cx={xFor(i)} cy={yFor(p.rate_percent)} r="2" fill={COLORS.gold}>
          <title>{`Week ending ${p.week_ending}: ${p.rate_percent}%`}</title>
        </circle>
      ))}
    </svg>
  );
}

const HEADER = (
  <EngineHeader
    title="Micro-Market Sensitivity & Rate Tracking"
    description="How much your specific market moves — up or down — for every 1% change in mortgage rates."
  />
);

export default function MicroMarketSensitivity({ onNavigate }: PanelProps) {
  const { assumptions, connectedProperty } = useAssumptions();
  const isSynced = connectedProperty.property?.data_sync_status === "synced";
  const propertyId = connectedProperty.propertyId ?? undefined;
  const { valuationReport, error, isLoading, refresh } = useValuationReport(propertyId, isSynced);
  const rates = valuationReport?.mortgage_rates ?? null;
  const header = HEADER;
  const muted = (text: string) => (
    <p className="text-sm leading-relaxed max-w-2xl" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{text}</p>
  );

  if (!propertyId || !isSynced) {
    return (
      <div>
        {header}
        {muted("Rate tracking uses Freddie Mac's weekly survey through a connected property's report, so nothing is shown for the sample property rather than made-up rates.")}
        <TextAction onClick={() => onNavigate("overview")} className="mt-3">Connect a property on the Overview</TextAction>
      </div>
    );
  }
  if (isLoading) return <div>{header}<LoadingState label="Loading mortgage rate history" lines={3} /></div>;
  if (error) return <div>{header}<ErrorState message="Could not load mortgage rate history right now." onRetry={() => { void refresh(); }} /></div>;
  if (!rates || rates.points.length === 0) return <div>{header}{muted("No mortgage rate history has been loaded yet.")}</div>;

  return <RateTracking rates={rates} homeValue={assumptions.homeValue} />;
}

/** Presentational: rate history + sensitivity lever. Exported so it can be shown with a captured response. */
export function RateTracking({ rates, homeValue }: { rates: MortgageRateHistory; homeValue: number }) {
  const [sensitivityCoefficient, setSensitivityCoefficient] = useState(1.3);
  const summary = summarizeRateHistory(rates.points);
  if (!summary) return null;
  const header = HEADER;
  const rateChange30d = summary.change4wPctPoints ?? 0;
  const result = calculateMicroMarketSensitivity(sensitivityCoefficient, summary.currentRatePercent, rateChange30d);
  const dollarImpact = Math.round(homeValue * (result.projectedLocalPriceImpactPercent / 100));
  const impactColor = result.projectedLocalPriceImpactPercent >= 0 ? COLORS.moss : COLORS.clay;
  const changeColor = (v: number | null) => (v === null ? COLORS.inkMuted : v < 0 ? COLORS.moss : COLORS.clay);

  return (
    <div>
      {header}

      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <Eyebrow>30-year fixed rate, last {rates.points.length} weeks</Eyebrow>
          <div className="rounded-sm border p-4 mb-4" style={{ borderColor: COLORS.hairline }}>
            <RateSparkline points={rates.points} />
          </div>
          <StatRow label={`Current rate (week ending ${summary.latestWeek})`} value={`${summary.currentRatePercent.toFixed(2)}%`} />
          <StatRow label="Change over 4 weeks" value={signedPoints(summary.change4wPctPoints)} color={changeColor(summary.change4wPctPoints)} />
          <StatRow label={`Change over ${rates.points.length} weeks`} value={signedPoints(summary.change52wPctPoints)} color={changeColor(summary.change52wPctPoints)} />
          <div className="mt-2"><SourceNote>{rates.attribution}.</SourceNote></div>
        </div>

        <div>
          <RangeField
            label="Local sensitivity coefficient" display={`${sensitivityCoefficient.toFixed(1)}x`}
            value={sensitivityCoefficient} min={0.4} max={2.0} step={0.1} onChange={setSensitivityCoefficient}
          />
          <Panel tone="gold">
            <Eyebrow className="mb-1">Projected local price impact</Eyebrow>
            <span className="text-2xl block" style={{ fontFamily: FONT_FAMILY.mono, color: impactColor }}>
              {signedPercent(result.projectedLocalPriceImpactPercent)}
            </span>
            <span className="text-sm block mb-3" style={{ fontFamily: FONT_FAMILY.mono, color: impactColor }}>
              ≈ {formatSignedCurrency(dollarImpact)} on your home
            </span>
            <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              {result.interpretation}
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
