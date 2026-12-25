"use client";

/**
 * components/dashboard/ValuationSpectrum.tsx
 *
 * The workspace's signature graphic: every piece of valuation evidence on
 * one price scale, a lane each, with its exact figure beside it --
 *   - the estimated market value and the range the model gave with it,
 *   - the range the included comparables imply for this size of home,
 *   - the asking price, whose line runs through every lane, so it is plain
 *     whether it falls inside a range or outside it.
 * The scale is never bent. When the asking price is far from everything
 * else the evidence is drawn a second time on a scale of its own, and the
 * chart says so. Evidence that is missing is named, never filled in.
 */

import { useRef, type ReactNode } from "react";
import { DEFAULT_ASSUMPTIONS } from "../../lib/premiumTypes";
import { axisTicks, evidenceCloseUp, type AxisTick } from "../../lib/valuationAxis";
import { buildValuationSpectrum, roundEstimate } from "../../lib/workspaceAnalytics";
import { ChartTooltip, useActiveMark, useElementWidth, type ActiveMark } from "./charts/shared";
import { COLORS, TINT, TYPE } from "./theme";
import { formatCompactCurrency, formatCurrency, formatEstimate, formatPercent } from "./ui";
import type { ValuationEvidence } from "./useValuationEvidence";

const LANE_HEIGHT = 44;
/** Below this the difference would print as 0.0%. */
const LEVEL_WITHIN_PERCENT = 0.05;
const MIN_BAND_PX = 6;

type MarkKey = "estimate" | "comparables" | "asking";

interface Mark {
  key: MarkKey;
  /** Where the point sits along the lane, in percent; null for a range on its own. */
  point: number | null;
  band: { low: number; high: number } | null;
  color: string;
  title: string;
  value: string;
  note: string;
}

const LANE_GRID = "grid gap-x-5 md:grid-cols-[176px_minmax(0,1fr)_200px] md:py-1.5 lg:grid-cols-[200px_minmax(0,1fr)_290px] items-center";

function LaneMarks({ mark, active }: { mark: Mark; active: ActiveMark<MarkKey> }) {
  const isActive = active.active === mark.key;
  const center = mark.point ?? (mark.band ? (mark.band.low + mark.band.high) / 2 : 0);
  return (
    <>
      {mark.band && (
        <div
          className="ws-grow absolute ws-print-band"
          style={{
            left: `${mark.band.low}%`, width: `${mark.band.high - mark.band.low}%`, minWidth: MIN_BAND_PX, top: LANE_HEIGHT / 2 - 9, height: 18, borderRadius: 5,
            backgroundColor: mark.key === "estimate" ? TINT.accentBandStrong : TINT.mossSoft, border: `1px solid ${mark.color}`,
          }}
        />
      )}
      {mark.point !== null && (
        <div
          className="ws-grow absolute ws-print-mark"
          style={{
            left: `${mark.point}%`, top: LANE_HEIGHT / 2 - 7, width: 14, height: 14, marginLeft: -7,
            transform: mark.key === "estimate" ? "rotate(45deg)" : undefined, borderRadius: mark.key === "estimate" ? 2 : "50%",
            backgroundColor: mark.key === "estimate" ? mark.color : COLORS.canvas, border: `2px solid ${mark.key === "estimate" ? COLORS.canvas : mark.color}`,
            boxShadow: isActive ? `0 0 0 2px ${mark.color}` : undefined,
          }}
        />
      )}
      {/* The target is larger than the mark, so it can be hit with a finger. */}
      <button
        type="button"
        aria-label={`${mark.title}: ${mark.value}. ${mark.note}`}
        {...active.markProps(mark.key)}
        className="ws-grow absolute no-print"
        style={{ left: `${center}%`, top: 0, width: 44, height: LANE_HEIGHT, marginLeft: -22, borderRadius: 8, background: "none", cursor: "default" }}
      />
    </>
  );
}

function Lane({ mark, askingPct, active, width, emptyText, label, value, detail }: {
  mark: Mark | null; askingPct: number | null; active: ActiveMark<MarkKey>; width: number; emptyText: string; label: string; value: string; detail: ReactNode;
}) {
  const tooltipX = mark === null ? 0 : ((mark.point ?? (mark.band ? (mark.band.low + mark.band.high) / 2 : 0)) / 100) * width;
  return (
    <div className={LANE_GRID}>
      <div className="flex items-baseline justify-between gap-3 md:block">
        <span style={{ ...TYPE.body, fontWeight: 600, lineHeight: 1.4, color: COLORS.ink }}>{label}</span>
        <span className="md:hidden tabular-nums" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{value}</span>
      </div>
      <div className="relative" style={{ height: LANE_HEIGHT }}>
        <div className="absolute inset-x-0 ws-print-mark" style={{ top: LANE_HEIGHT / 2, height: 1, backgroundColor: COLORS.hairline }} />
        {askingPct !== null && <div className="ws-grow absolute inset-y-0 ws-print-mark" style={{ left: `${askingPct}%`, width: 0, borderLeft: `1px dashed ${COLORS.inkMuted}` }} />}
        {mark === null ? (
          <span className="absolute left-0" style={{ top: LANE_HEIGHT / 2 - 11, paddingRight: 10, ...TYPE.caption, color: COLORS.inkMuted, backgroundColor: COLORS.paper }}>{emptyText}</span>
        ) : (
          <LaneMarks mark={mark} active={active} />
        )}
        {mark !== null && active.active === mark.key && width > 0 && (
          <ChartTooltip x={tooltipX} y={LANE_HEIGHT / 2 - 6} chartWidth={width} title={mark.title}>
            <span className="block tabular-nums" style={{ ...TYPE.body, fontWeight: 600, lineHeight: 1.4, color: COLORS.ink }}>{mark.value}</span>
            <span className="block" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{mark.note}</span>
          </ChartTooltip>
        )}
      </div>
      <div className="md:text-right">
        <span className="hidden md:block tabular-nums" style={{ ...TYPE.body, fontWeight: 600, lineHeight: 1.4, color: COLORS.ink }}>{value}</span>
        <span className="block" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{detail}</span>
      </div>
    </div>
  );
}

function Axis({ ticks, children }: { ticks: AxisTick[]; children?: ReactNode }) {
  return (
    <div className={LANE_GRID} aria-hidden="true">
      <span className="hidden md:block" />
      <div className="relative" style={{ height: 24, borderTop: `1px solid ${COLORS.lineStrong}` }}>
        {/* Every other label goes where five would touch. */}
        {ticks.map((tick, index) => (
          <span key={tick.value} className={`absolute whitespace-nowrap tabular-nums ${ticks.length > 4 && index % 2 === 1 ? "max-xl:hidden" : ""}`} style={{ left: `${tick.pct}%`, top: 6, transform: "translateX(-50%)", ...TYPE.source, lineHeight: 1.2, color: COLORS.inkMuted }}>
            {tick.label}
          </span>
        ))}
        {children}
      </div>
      <span className="hidden md:block" />
    </div>
  );
}

/** The answer in words, above the picture of it. */
function Difference({ amount, percent, evidence }: { amount: number | null; percent: number | null; evidence: ValuationEvidence }) {
  if (amount === null || percent === null) {
    return <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>There is no estimate to compare the asking price with yet.</p>;
  }
  // Neither of these is a real asking price, so there is no difference to report.
  if (evidence.isPriceFromValuation) return <p style={{ ...TYPE.body, color: COLORS.ink }}>The price here is the valuation filled in. Enter the real asking price to see the difference.</p>;
  if (evidence.isStartingPrice) return <p style={{ ...TYPE.body, color: COLORS.ink }}>The price here is a starting figure. Enter the asking price to see how it compares.</p>;
  const isLevel = Math.abs(percent) < LEVEL_WITHIN_PERCENT;
  const isUpside = amount > 0;
  const color = isLevel ? COLORS.ink : isUpside ? COLORS.moss : COLORS.clay;
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="tabular-nums" style={{ ...TYPE.figureLarge, color }}>{isLevel ? "Level with asking" : formatEstimate(Math.abs(roundEstimate(amount)))}</span>
      {!isLevel && (
        <span style={{ ...TYPE.body, color: COLORS.ink }}>
          {isUpside ? "potential upside" : "potential downside"}: the estimate is {formatPercent(Math.abs(percent))} {isUpside ? "above" : "below"} the asking price.
        </span>
      )}
    </p>
  );
}

export default function ValuationSpectrum({ evidence }: { evidence: ValuationEvidence }) {
  const { askingPrice, estimatedValue, rangeLow, rangeHigh, compRange, usingRealAvm, confidencePercent } = evidence;
  const input = { askingPrice, estimatedValue, rangeLow, rangeHigh, compLow: compRange?.low ?? null, compHigh: compRange?.high ?? null };
  const spectrum = buildValuationSpectrum(input);
  const closeUp = evidenceCloseUp(input, spectrum);

  const rootRef = useRef<HTMLDivElement>(null);
  const [trackRef, trackWidth] = useElementWidth<HTMLDivElement>();
  const main = useActiveMark<MarkKey>(rootRef);
  const closeRef = useRef<HTMLDivElement>(null);
  const close = useActiveMark<MarkKey>(closeRef);

  const estimateLabel = usingRealAvm ? "Estimated market value" : "Similar homes estimate";
  const rangeText = rangeLow !== null && rangeHigh !== null ? `${formatCurrency(rangeLow)} to ${formatCurrency(rangeHigh)}` : null;
  const estimateDetail = rangeText ?? (usingRealAvm ? "No range returned with it" : "A range needs a connected property");
  const compText = compRange ? `${formatCompactCurrency(compRange.low)} to ${formatCompactCurrency(compRange.high)}` : "None included";
  const compDetail = compRange ? `From ${compRange.count} similar home${compRange.count === 1 ? "" : "s"}` : "Include one to see its range";

  const estimateMark = (point: number | null, low: number | null, high: number | null): Mark | null =>
    point === null || estimatedValue === null ? null : {
      key: "estimate", point, band: low !== null && high !== null ? { low, high } : null, color: COLORS.accent, title: estimateLabel, value: formatEstimate(estimatedValue),
      note: [rangeText ? `Range ${rangeText}` : null, confidencePercent !== null ? `${confidencePercent}% sure` : null].filter(Boolean).join(". ") || estimateDetail,
    };
  const compMark = (low: number | null, high: number | null): Mark | null =>
    low === null || high === null || !compRange ? null : {
      key: "comparables", point: null, band: { low, high }, color: COLORS.forest, title: "Similar homes suggest", value: `${formatCurrency(compRange.low)} to ${formatCurrency(compRange.high)}`,
      note: `${compDetail}, each price per square foot applied to this home's size`,
    };
  // A home kept in this browser also has sample comparables, but its own price is one the user typed.
  const isSamplePrice = evidence.isSampleData && askingPrice === DEFAULT_ASSUMPTIONS.homeValue;
  const askingMark: Mark = { key: "asking", point: spectrum.askingPct, band: null, color: COLORS.ink, title: "Asking price", value: formatCurrency(askingPrice), note: evidence.isPriceFromValuation ? "Filled in from the valuation" : evidence.isStartingPrice ? "A starting figure, not entered yet" : isSamplePrice ? "The sample property's price" : "The price you entered" };

  return (
    <figure className="m-0">
      <Difference amount={spectrum.deltaAmount} percent={spectrum.deltaPercent} evidence={evidence} />
      <div ref={rootRef} {...main.containerProps} className="mt-4 flex flex-col gap-3 md:gap-0" role="group" aria-label="The asking price next to the value estimates">
        <Lane mark={estimateMark(spectrum.estimatePct, spectrum.rangeLowPct, spectrum.rangeHighPct)} askingPct={spectrum.askingPct} active={main} width={trackWidth} emptyText="No estimate yet" label={estimateLabel} value={estimatedValue === null ? "Not available" : formatEstimate(estimatedValue)} detail={estimateDetail} />
        <Lane mark={compMark(spectrum.compLowPct, spectrum.compHighPct)} askingPct={spectrum.askingPct} active={main} width={trackWidth} emptyText="No similar homes included" label="Similar homes suggest" value={compText} detail={compDetail} />
        <Lane mark={askingMark} askingPct={spectrum.askingPct} active={main} width={trackWidth} emptyText="" label="Asking price" value={formatCurrency(askingPrice)} detail={askingMark.note} />
        <Axis ticks={axisTicks(spectrum.domainMin, spectrum.domainMax)}><div ref={trackRef} className="absolute inset-0" /></Axis>
      </div>

      {closeUp && (
        <div className="mt-6 pt-5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>A closer look at the estimates</p>
          <p className="mb-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            The asking price is so far from the estimate that the ranges are hard to tell apart above. Here they are again, closer up. The asking price is off this scale.
          </p>
          <div ref={closeRef} {...close.containerProps} className="flex flex-col gap-3 md:gap-0" role="group" aria-label="Valuation evidence on its own price scale, without the asking price">
            <Lane mark={estimateMark(closeUp.estimatePct, closeUp.rangeLowPct, closeUp.rangeHighPct)} askingPct={null} active={close} width={trackWidth} emptyText="No estimate yet" label={estimateLabel} value={estimatedValue === null ? "Not available" : formatEstimate(estimatedValue)} detail={estimateDetail} />
            <Lane mark={compMark(closeUp.compLowPct, closeUp.compHighPct)} askingPct={null} active={close} width={trackWidth} emptyText="No similar homes included" label="Similar homes suggest" value={compText} detail={compDetail} />
            <Axis ticks={axisTicks(closeUp.domainMin, closeUp.domainMax)} />
          </div>
        </div>
      )}
      <figcaption className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        The dashed line is the asking price and the diamond is the estimate. {rangeText ? "The bands are the ranges that the valuation model and the similar homes give." : "The band is the range the similar homes suggest."}
      </figcaption>
    </figure>
  );
}
