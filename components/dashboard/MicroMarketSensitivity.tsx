"use client";

import { useState } from "react";
import SourcedContent from "./SourcedContent";
import { ProjectedCornerLabel } from "./charts/shared";
import TrendChart from "./charts/TrendChart";
import { useValuationReportSource } from "./usePropertyData";
import { Card, Notice, TONE, signTone } from "./cards";
import { COLORS, FONT_FAMILY, METRIC_COLOR, TYPE } from "./theme";
import { calculateMicroMarketSensitivity } from "../../lib/premiumTypes";
import type { MortgageRateHistory } from "../../lib/api/client";
import { summarizeRateHistory } from "../../lib/publicMarketData";
import { formatAsOf } from "../../lib/sourceMeta";
import { useAssumptions } from "./AssumptionsContext";
import { EngineHeader, RangeField, StatRow, formatSignedCurrency, signedPercent } from "./ui";
import type { PanelProps } from "./PremiumDashboard";
import RateCredit from "./RateCredit";

function signedPoints(value: number | null): string {
  if (value === null) return "Not available";
  const rounded = Math.round(value * 100) / 100;
  return `${rounded >= 0 ? "+" : "−"}${Math.abs(rounded).toFixed(2)} pts`;
}

/** "Dec 23, 25": short enough that the dates under the chart do not run into each other. */
function formatWeek(isoDate: string): string {
  const date = new Date(isoDate);
  return Number.isNaN(date.getTime()) ? isoDate : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit", timeZone: "UTC" });
}

/** One percent of price for each point of rates: a plain starting point, not a measured figure. */
const NEUTRAL_SENSITIVITY = 1;

const HEADER = (
  <EngineHeader
    level="view"
    eyebrow="Mortgage rate changes"
    title="What if mortgage rates move?"
    description="See how a change in mortgage rates could change this property's price. You choose how strongly prices react."
  />
);

export default function MicroMarketSensitivity({ onNavigate }: PanelProps) {
  const { assumptions } = useAssumptions();
  const sourced = useValuationReportSource();

  return (
    <div>
      {HEADER}
      <SourcedContent sourced={sourced} subject="mortgage rate history" isForAnyHome lines={3} onNavigate={onNavigate}>
        {({ mortgage_rates: rates }, isDemo) =>
          rates && rates.points.length > 0 ? (
            <RateTracking rates={rates} homeValue={assumptions.homeValue} isDemo={isDemo} />
          ) : (
            <Notice title="No mortgage rate history has been loaded yet" />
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
  const impactColor = TONE[signTone(dollarImpact)].fg;
  const changeColor = (v: number | null) => (v === null ? COLORS.inkMuted : v < 0 ? COLORS.moss : COLORS.clay);

  return (
    <div className="grid lg:grid-cols-2 gap-4 items-start">
      <Card titleId="rate-history-title" title="30-year mortgage rate over time" tag={isDemo ? "Sample data" : undefined} description={`The national average over the last ${rates.points.length} weeks.`}>
        <div className="mb-4">
          <TrendChart
            points={rates.points.map((p) => ({ label: formatWeek(p.week_ending), value: p.rate_percent }))}
            color={METRIC_COLOR.loan}
            metric="30-year fixed rate"
            axisCaption="Average rate, % a year"
            formatValue={(v) => `${v.toFixed(2)}%`}
            isDemo={isDemo}
          />
        </div>
        <StatRow label={`Current rate (week ending ${formatAsOf(summary.latestWeek) ?? summary.latestWeek})`} value={`${summary.currentRatePercent.toFixed(2)}%`} />
        <StatRow label="Change over 4 weeks" value={signedPoints(summary.change4wPctPoints)} color={changeColor(summary.change4wPctPoints)} />
        <StatRow label={`Change over ${rates.points.length} weeks`} value={signedPoints(summary.change52wPctPoints)} color={changeColor(summary.change52wPctPoints)} />
        <RateCredit className="mt-3" asOf={summary.latestWeek} sampleCredit={isDemo ? rates.attribution : undefined} />
      </Card>

      <Card titleId="rate-effect-title" title="What it could do to the price" tag={isDemo ? "Sample data" : "Estimate"}>
        <RangeField
          label="% price change per 1 point of rates" display={`${sensitivityCoefficient.toFixed(1)}%`}
          value={sensitivityCoefficient} min={0.4} max={2.0} step={0.1} onChange={setSensitivityCoefficient}
        />
        <p className="mb-2"><ProjectedCornerLabel /></p>
        <p style={{ ...TYPE.heroFigure, color: impactColor }}>{signedPercent(result.projectedLocalPriceImpactPercent)}</p>
        <p className="mt-1 tabular-nums" style={{ ...TYPE.body, fontFamily: FONT_FAMILY.mono, color: impactColor }}>≈ {formatSignedCurrency(dollarImpact)} on {isDemo ? "the sample property" : "this property"}</p>
        <p className="mt-3" style={{ ...TYPE.body, color: COLORS.ink }}>{result.interpretation}</p>
        <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
          {summary.change4wPctPoints === null ? "No 4-week rate change is available to apply yet." : `Applies the rate change of the last 4 weeks (${signedPoints(summary.change4wPctPoints)}).`}
        </p>
      </Card>
    </div>
  );
}
