"use client";

/**
 * components/dashboard/ValuationSpectrum.tsx
 *
 * The workspace's signature graphic: one horizontal price axis carrying
 * every piece of valuation evidence at once:
 *   - the estimated market value (real AVM, or comps estimate when no AVM),
 *   - the AVM's own low/high range (only when RentCast returned one),
 *   - the range the included comparables imply for this size of home,
 *   - the asking/purchase price the user entered,
 *   - and the gap between asking and estimate, as upside or downside.
 * Every marker is optional except asking price; missing evidence is left
 * off the axis and named in the legend, never filled in.
 */

import type { CSSProperties } from "react";
import { buildValuationSpectrum } from "../../lib/workspaceAnalytics";
import { COLORS, FONT_FAMILY } from "./theme";
import { formatCompactCurrency, formatCurrency, formatSignedCurrency } from "./ui";
import type { ValuationEvidence } from "./useValuationEvidence";

/** Below this two labels of a band meet on a phone: one says both. */
const MIN_LABELLED_BAND_PCT = 20;

/** Set back by the same share of its own width, a label is over its mark and never outside the chart. */
function anchorStyle(pct: number): CSSProperties {
  return { left: `${pct}%`, transform: `translateX(-${pct}%)`, textAlign: pct < 33 ? "left" : pct > 67 ? "right" : "center" };
}

function BandEdgeLabels({ lowPct, highPct, low, high, top }: { lowPct: number; highPct: number; low: number; high: number; top: number }) {
  const labelStyle: CSSProperties = { position: "absolute", top, fontFamily: FONT_FAMILY.mono, fontSize: 13, lineHeight: 1.3, color: COLORS.inkMuted, whiteSpace: "nowrap", padding: "0 3px", backgroundColor: COLORS.canvas };
  if (highPct - lowPct < MIN_LABELLED_BAND_PCT) {
    return <span style={{ ...labelStyle, ...anchorStyle((lowPct + highPct) / 2) }}>{`${formatCompactCurrency(low)} to ${formatCompactCurrency(high)}`}</span>;
  }
  return (
    <>
      <span style={{ ...labelStyle, ...anchorStyle(lowPct) }}>{formatCompactCurrency(low)}</span>
      <span style={{ ...labelStyle, ...anchorStyle(highPct) }}>{formatCompactCurrency(high)}</span>
    </>
  );
}

function LegendItem({ swatch, label, value }: { swatch: CSSProperties; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5 min-w-0">
      <span aria-hidden="true" className="ws-mark mt-1.5 shrink-0" style={swatch} />
      <div className="min-w-0">
        <span className="block text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{label}</span>
        <span className="mt-0.5 block text-[15px] leading-snug" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{value}</span>
      </div>
    </div>
  );
}

export default function ValuationSpectrum({ evidence }: { evidence: ValuationEvidence }) {
  const { askingPrice, estimatedValue, rangeLow, rangeHigh, compRange, usingRealAvm } = evidence;
  const s = buildValuationSpectrum({
    askingPrice,
    estimatedValue,
    rangeLow,
    rangeHigh,
    compLow: compRange?.low ?? null,
    compHigh: compRange?.high ?? null,
  });

  const isUpside = (s.deltaAmount ?? 0) >= 0;
  const deltaColor = isUpside ? COLORS.moss : COLORS.clay;
  const hasRange = s.rangeLowPct !== null && s.rangeHighPct !== null && rangeLow !== null && rangeHigh !== null;
  const hasComps = s.compLowPct !== null && s.compHighPct !== null && compRange !== null;

  const ariaLabel = [
    `Asking price ${formatCurrency(askingPrice)}`,
    estimatedValue !== null ? `estimated value ${formatCurrency(estimatedValue)}` : "no estimated value",
    hasRange ? `valuation range ${formatCurrency(rangeLow)} to ${formatCurrency(rangeHigh)}` : null,
    hasComps ? `comparables imply ${formatCurrency(compRange.low)} to ${formatCurrency(compRange.high)}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const TRACK_Y = 78;

  return (
    <figure className="m-0">
      <div className="relative w-full select-none" style={{ height: 172 }} role="img" aria-label={ariaLabel}>
        {/* Estimate label + marker (above the axis). */}
        {s.estimatePct !== null && estimatedValue !== null && (
          <>
            <div className="absolute ws-fade" style={{ top: 0, ...anchorStyle(s.estimatePct), whiteSpace: "nowrap" }}>
              <span className="block text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.gold }}>
                {usingRealAvm ? "Estimated value" : "Comparables estimate"}
              </span>
              <span className="block text-lg" style={{ fontFamily: FONT_FAMILY.body, fontWeight: 600, color: COLORS.ink }}>{formatCurrency(estimatedValue)}</span>
            </div>
            <div className="ws-mark absolute" style={{ left: `${s.estimatePct}%`, top: 46, height: TRACK_Y - 46, width: 1, backgroundColor: COLORS.gold }} />
          </>
        )}

        {/* The line down to the asking price, drawn first: the band labels cover it where they meet. */}
        <div className="ws-mark absolute" style={{ left: `${s.askingPct}%`, top: TRACK_Y, height: 62, width: 1, backgroundColor: COLORS.ink, opacity: 0.7 }} />

        {/* AVM range band. */}
        {hasRange && (
          <>
            <BandEdgeLabels lowPct={s.rangeLowPct as number} highPct={s.rangeHighPct as number} low={rangeLow} high={rangeHigh} top={TRACK_Y - 26} />
            <div
              className="ws-mark-soft absolute"
              style={{
                left: `${s.rangeLowPct}%`,
                width: `${(s.rangeHighPct as number) - (s.rangeLowPct as number)}%`,
                top: TRACK_Y - 8,
                height: 16,
                backgroundColor: "rgb(224 189 90 / 0.2)",
                borderLeft: `1px solid ${COLORS.gold}`,
                borderRight: `1px solid ${COLORS.gold}`,
              }}
            />
          </>
        )}

        {/* The axis. */}
        <div className="ws-mark absolute left-0 right-0" style={{ top: TRACK_Y, height: 1, backgroundColor: COLORS.lineStrong }} />

        {/* Upside / downside segment between asking and estimate. */}
        {s.estimatePct !== null && (
          <div
            className="ws-mark absolute"
            style={{
              left: `${Math.min(s.askingPct, s.estimatePct)}%`,
              width: `${Math.abs(s.estimatePct - s.askingPct)}%`,
              top: TRACK_Y - 1,
              height: 3,
              backgroundColor: deltaColor,
            }}
          />
        )}

        {/* Estimate diamond on the axis. */}
        {s.estimatePct !== null && (
          <div
            className="ws-mark absolute"
            style={{ left: `${s.estimatePct}%`, top: TRACK_Y - 5, width: 10, height: 10, transform: "translateX(-50%) rotate(45deg)", backgroundColor: COLORS.gold }}
          />
        )}

        {/* Comparable-implied band (below the axis). */}
        {hasComps && (
          <>
            <div
              className="ws-mark absolute"
              style={{
                left: `${s.compLowPct}%`,
                width: `${Math.max(0.6, (s.compHighPct as number) - (s.compLowPct as number))}%`,
                top: TRACK_Y + 14,
                height: 4,
                backgroundColor: COLORS.forest,
              }}
            />
            <BandEdgeLabels lowPct={s.compLowPct as number} highPct={s.compHighPct as number} low={compRange.low} high={compRange.high} top={TRACK_Y + 22} />
          </>
        )}

        {/* Asking marker + label (below the axis). */}
        <div
          className="absolute"
          style={{ left: `${s.askingPct}%`, top: TRACK_Y - 5, width: 10, height: 10, transform: "translateX(-50%)", borderRadius: "50%", backgroundColor: COLORS.canvas, border: `2px solid ${COLORS.ink}` }}
        />
        <div className="absolute ws-fade" style={{ top: TRACK_Y + 62, ...anchorStyle(s.askingPct), whiteSpace: "nowrap" }}>
          <span className="text-[13px] mr-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
            Asking
          </span>
          <span className="text-base" style={{ fontFamily: FONT_FAMILY.body, fontWeight: 600, color: COLORS.ink }}>{formatCurrency(askingPrice)}</span>
        </div>
      </div>

      <figcaption className="mt-6 pt-5 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        <LegendItem
          swatch={{ width: 9, height: 9, transform: "rotate(45deg)", backgroundColor: COLORS.gold }}
          label={usingRealAvm ? "Estimated market value" : "Comparables estimate"}
          value={estimatedValue !== null ? formatCurrency(estimatedValue) : "Not available"}
        />
        <LegendItem
          swatch={{ width: 14, height: 9, backgroundColor: "rgb(224 189 90 / 0.3)", borderLeft: `1px solid ${COLORS.gold}`, borderRight: `1px solid ${COLORS.gold}` }}
          label="Valuation range (AVM)"
          value={hasRange ? `${formatCompactCurrency(rangeLow)} to ${formatCompactCurrency(rangeHigh)}` : usingRealAvm ? "Not returned" : "Needs a connected property"}
        />
        <LegendItem
          swatch={{ width: 14, height: 4, backgroundColor: COLORS.forest }}
          label={hasComps ? `Comparables imply (${compRange.count} comparables)` : "Comparables imply"}
          value={hasComps ? `${formatCompactCurrency(compRange.low)} to ${formatCompactCurrency(compRange.high)}` : "No comparables included"}
        />
        <LegendItem
          swatch={{ width: 14, height: 3, backgroundColor: deltaColor }}
          label={s.deltaAmount === null ? "Upside or downside" : isUpside ? "Potential upside" : "Potential downside"}
          value={
            s.deltaAmount === null || s.deltaPercent === null
              ? "Needs an estimate"
              : `${formatSignedCurrency(s.deltaAmount)} (${s.deltaPercent >= 0 ? "+" : "−"}${Math.abs(s.deltaPercent).toFixed(1)}%)`
          }
        />
      </figcaption>
    </figure>
  );
}
