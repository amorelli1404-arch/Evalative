"use client";

/**
 * Scenarios › reality check: the user's appreciation and mortgage-rate
 * assumptions next to real public data from the valuation report (FHFA
 * price indexes, Freddie Mac PMMS). It only reports where the assumptions
 * sit; it never changes them.
 */

import type { ReactNode } from "react";
import { isNotSwitchedOn } from "../../lib/accountAccess";
import type { TrendSeries, ValuationReport } from "../../lib/api/client";
import { checkAppreciation, checkInterestRate, type AppreciationCheck, type RateCheck } from "../../lib/marketRealityCheck";
import { endSentence } from "../../lib/sentence";
import { formatAsOf } from "../../lib/sourceMeta";
import { RetryButton } from "./AccountNotice";
import { useAssumptions } from "./AssumptionsContext";
import { Card } from "./cards";
import RateCredit from "./RateCredit";
import { ErrorState, SourceLine, StatusDot } from "./states";
import { COLORS, TYPE } from "./theme";
import { SourceNote } from "./ui";
import { useValuationReportSource } from "./usePropertyData";

const pct = (v: number) => `${v >= 0 ? "" : "−"}${Math.abs(v).toFixed(1)}%`;

const APPRECIATION_VERDICT: Record<AppreciationCheck["position"], { text: string; color: string }> = {
  above: { text: "Higher than every local figure: a hopeful guess.", color: COLORS.ochre },
  within: { text: "Within the range of local figures.", color: COLORS.moss },
  below: { text: "Lower than every local figure: a careful guess.", color: COLORS.inkMuted },
};

const RATE_VERDICT: Record<RateCheck["position"], { text: string; color: string }> = {
  below: { text: "Below today's national average. Check it matches a real quote.", color: COLORS.ochre },
  near: { text: "Close to today's national average.", color: COLORS.moss },
  above: { text: "Above today's national average: a careful guess.", color: COLORS.inkMuted },
};

interface ComparisonProps {
  /** The reader's own figure, set above what it is compared with. */
  label: string;
  value: string;
  references: { label: string; value: string }[];
  verdict: { text: string; color: string };
  /** Where the references come from. */
  children: ReactNode;
}

const VERDICT_DOT_PX = 8;

function Comparison({ label, value, references, verdict, children }: ComparisonProps) {
  return (
    <div className="min-w-0">
      <dl>
        <div className="flex items-baseline justify-between gap-4 pb-3">
          <dt style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{label}</dt>
          <dd className="whitespace-nowrap" style={{ ...TYPE.stat, color: COLORS.ink }}>{value}</dd>
        </div>
        {references.map((reference) => (
          <div key={reference.label} className="flex items-baseline justify-between gap-4 py-2" style={{ ...TYPE.caption, color: COLORS.inkMuted, borderTop: `1px solid ${COLORS.hairline}` }}>
            <dt>{reference.label}</dt>
            <dd className="whitespace-nowrap text-right" style={{ ...TYPE.figure, color: COLORS.ink }}>{reference.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1 pt-3 mb-1.5 flex items-baseline gap-2" style={{ ...TYPE.caption, fontWeight: 600, color: verdict.color, borderTop: `1px solid ${COLORS.hairline}` }}>
        <StatusDot color={verdict.color} size={VERDICT_DOT_PX} />
        {verdict.text}
      </p>
      {children}
    </div>
  );
}

const LIVE_TITLE = "Reality check: your figures against public data";
const RATE_LIMITATION = "A national average for borrowers with strong credit; a lender's quote can differ";

/** One line for each index: a census tract's is yearly and a metro area's quarterly, so they end on different days. */
function PriceIndexSources({ series, attribution }: { series: { name: string; trend: TrendSeries | null }[]; attribution: string }) {
  const shown = series.flatMap(({ name, trend }) => (trend === null ? [] : [{ name, asOf: trend.points[trend.points.length - 1]?.period_end }]));
  return <>{shown.map(({ name, asOf }, index) => <SourceLine key={name} source={`FHFA House Price Index, ${name}`} asOf={asOf} limitation={index === shown.length - 1 ? attribution : null} />)}</>;
}

/** Presentational. Exported so it can be shown with a captured response. */
export function MarketRealityPanel({
  report, appreciationPercent, interestRatePercent, isDemo = false,
}: { report: ValuationReport; appreciationPercent: number; interestRatePercent: number; isDemo?: boolean }) {
  const { neighborhood, metro, attribution } = report.price_trend;
  const isState = metro?.geography === "state";
  const metroName = report.location.metro_name ?? (isState ? "This state" : "This metro area");
  const rateWeek = report.mortgage_rates?.points[report.mortgage_rates.points.length - 1]?.week_ending ?? null;
  const appreciation = checkAppreciation(appreciationPercent, {
    neighborhood: neighborhood ? { ...neighborhood, name: "This census tract" } : null,
    metro: metro ? { ...metro, name: metroName } : null,
  });
  const rate = checkInterestRate(interestRatePercent, report.mortgage_rates);
  if (!appreciation && !rate) return null;

  return (
    <Card
      titleId="reality-check-title"
      title={isDemo ? "Reality check: your figures against sample market figures" : LIVE_TITLE}
      tag={isDemo ? "Sample data" : undefined}
    >
      {/* Split by the room in the card, which is half the page on wide screens. */}
      <div className="grid gap-x-10 gap-y-8" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))" }}>
        {appreciation && (
          <Comparison
            label="Home price growth in your figures, a year"
            value={pct(appreciation.assumed)}
            references={appreciation.references.map((reference) => ({ label: reference.label, value: pct(reference.value) }))}
            verdict={APPRECIATION_VERDICT[appreciation.position]}
          >
            {isDemo
              ? <SourceNote>{endSentence(attribution)}</SourceNote>
              : <PriceIndexSources attribution={attribution} series={[{ name: "this census tract", trend: neighborhood }, { name: report.location.metro_name ?? (isState ? "this state" : "this metro area"), trend: metro }]} />}
          </Comparison>
        )}
        {rate && (
          <Comparison
            label="Mortgage rate in your figures"
            value={`${rate.assumed.toFixed(2)}%`}
            references={[
              { label: `30-year average, week ending ${formatAsOf(rate.latestWeek) ?? rate.latestWeek}`, value: `${rate.current.toFixed(2)}%` },
              { label: "Range over the last 52 weeks", value: `${rate.low.toFixed(2)}% to ${rate.high.toFixed(2)}%` },
            ]}
            verdict={RATE_VERDICT[rate.position]}
          >
            <RateCredit asOf={rateWeek} limitation={RATE_LIMITATION} sampleCredit={isDemo ? report.mortgage_rates?.attribution : undefined} />
          </Comparison>
        )}
      </div>
    </Card>
  );
}

/** Container: shows nothing until a connected property's report has loaded, and says so when it could not be; the sample property uses labelled demo figures. */
export default function MarketRealityCheck() {
  const { assumptions } = useAssumptions();
  const { data: valuationReport, isDemo, error, refresh } = useValuationReportSource();
  if (!valuationReport) {
    if (!error || isNotSwitchedOn(error)) return null;
    return (
      <Card titleId="reality-check-title" title={LIVE_TITLE}>
        <ErrorState message="Could not load the public data right now." actions={<RetryButton onRetry={refresh} />} />
      </Card>
    );
  }
  return (
    <MarketRealityPanel
      report={valuationReport}
      appreciationPercent={assumptions.annualAppreciationPercent}
      interestRatePercent={assumptions.interestRatePercent}
      isDemo={isDemo}
    />
  );
}
