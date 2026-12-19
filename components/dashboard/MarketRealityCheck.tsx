"use client";

/**
 * Scenarios › reality check: the user's appreciation and mortgage-rate
 * assumptions next to real public data from the valuation report (FHFA
 * price indexes, Freddie Mac PMMS). It only reports where the assumptions
 * sit; it never changes them.
 */

import type { ValuationReport } from "../../lib/api/client";
import { checkAppreciation, checkInterestRate, type AppreciationCheck, type RateCheck } from "../../lib/marketRealityCheck";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { DataTag } from "./states";
import { Eyebrow, SourceNote } from "./ui";
import { useValuationReportSource } from "./usePropertyData";

const withFullStop = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);
const pct = (v: number) => `${v >= 0 ? "" : "−"}${Math.abs(v).toFixed(1)}%`;

const APPRECIATION_VERDICT: Record<AppreciationCheck["position"], { text: string; color: string }> = {
  above: { text: "Higher than every local figure — an optimistic assumption.", color: COLORS.ochre },
  within: { text: "Within the range of local figures.", color: COLORS.moss },
  below: { text: "Lower than every local figure — a cautious assumption.", color: COLORS.inkMuted },
};

const RATE_VERDICT: Record<RateCheck["position"], { text: string; color: string }> = {
  below: { text: "Below today's national average — check it matches a real quote.", color: COLORS.ochre },
  near: { text: "Close to today's national average.", color: COLORS.moss },
  above: { text: "Above today's national average — a cautious assumption.", color: COLORS.inkMuted },
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, borderTop: `1px solid ${COLORS.hairline}` }}>
      <span>{label}</span>
      <span className="whitespace-nowrap" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{value}</span>
    </div>
  );
}

function Verdict({ text, color }: { text: string; color: string }) {
  return <p className="text-sm mt-2" style={{ fontFamily: FONT_FAMILY.body, color }}>{text}</p>;
}

/** Presentational. Exported so it can be shown with a captured response. */
export function MarketRealityPanel({
  report, appreciationPercent, interestRatePercent, isDemo = false,
}: { report: ValuationReport; appreciationPercent: number; interestRatePercent: number; isDemo?: boolean }) {
  const metroName = report.location.metro_name ?? (report.price_trend.metro?.geography === "state" ? "This state" : "This metro area");
  const appreciation = checkAppreciation(appreciationPercent, {
    neighborhood: report.price_trend.neighborhood ? { ...report.price_trend.neighborhood, name: "This neighbourhood" } : null,
    metro: report.price_trend.metro ? { ...report.price_trend.metro, name: metroName } : null,
  });
  const rate = checkInterestRate(interestRatePercent, report.mortgage_rates);
  if (!appreciation && !rate) return null;

  return (
    <section aria-label="Reality check">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-3">
        <Eyebrow className="">{isDemo ? "Reality check · your assumptions against sample market figures" : "Reality check · your assumptions against public data"}</Eyebrow>
        {isDemo && <DataTag kind="Demo data" />}
      </div>
      <div className="grid md:grid-cols-2 gap-8">
        {appreciation && (
          <div>
            <Row label="Your appreciation a year" value={pct(appreciation.assumed)} />
            {appreciation.references.map((r) => <Row key={r.label} label={r.label} value={pct(r.value)} />)}
            <Verdict {...APPRECIATION_VERDICT[appreciation.position]} />
            <SourceNote>{report.price_trend.attribution}</SourceNote>
          </div>
        )}
        {rate && (
          <div>
            <Row label="Your mortgage rate" value={`${rate.assumed.toFixed(2)}%`} />
            <Row label={`30-year average, week ending ${rate.latestWeek}`} value={`${rate.current.toFixed(2)}%`} />
            <Row label="Range over the last 52 weeks" value={`${rate.low.toFixed(2)}% – ${rate.high.toFixed(2)}%`} />
            <Verdict {...RATE_VERDICT[rate.position]} />
            <SourceNote>
              {withFullStop(report.mortgage_rates?.attribution ?? "")}{" "}
              A national average for borrowers with strong credit; your own quote can differ.
            </SourceNote>
          </div>
        )}
      </div>
    </section>
  );
}

/** Container: shows nothing until a connected property's report has loaded; the sample property uses labelled demo figures. */
export default function MarketRealityCheck() {
  const { assumptions } = useAssumptions();
  const { data: valuationReport, isDemo } = useValuationReportSource();
  if (!valuationReport) return null;
  return (
    <MarketRealityPanel
      report={valuationReport}
      appreciationPercent={assumptions.annualAppreciationPercent}
      interestRatePercent={assumptions.interestRatePercent}
      isDemo={isDemo}
    />
  );
}
