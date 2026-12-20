"use client";

/**
 * components/dashboard/ValuationSpectrum.tsx
 *
 * The workspace's signature graphic: one horizontal price axis carrying
 * every piece of valuation evidence at once --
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
import { COLORS, FONT_FAMILY, TINT } from "./theme";
import { roundEstimate } from "../../lib/workspaceAnalytics";
import { formatCompactCurrency, formatCurrency, formatEstimate, formatSignedCurrency } from "./ui";
import type { ValuationEvidence } from "./useValuationEvidence";

const EDGE_ALIGN_PCT = 12;
const MIN_LABELLED_BAND_PCT = 14;

function anchorStyle(pct: number): CSSProperties {
  if (pct < EDGE_ALIGN_PCT) return { left: `${pct}%`, transform: "translateX(-6px)", textAlign: "left" };
  if (pct > 100 - EDGE_ALIGN_PCT) return { left: `${pct}%`, transform: "translateX(calc(-100% + 6px))", textAlign: "right" };
  return { left: `${pct}%`, transform: "translateX(-50%)", textAlign: "center" };
}

function BandEdgeLabels({ lowPct, highPct, low, high, top }: { lowPct: number; highPct: number; low: number; high: number; top: number }) {
  const labelStyle: CSSProperties = { position: "absolute", top, fontFamily: FONT_FAMILY.mono, fontSize: 11, color: COLORS.inkMuted, whiteSpace: "nowrap" };
  if (highPct - lowPct < MIN_LABELLED_BAND_PCT) {
    return <span style={{ ...labelStyle, ...anchorStyle((lowPct + highPct) / 2) }}>{`${formatCompactCurrency(low)}–${formatCompactCurrency(high)}`}</span>;
  }
  return (
    <>
      <span style={{ ...labelStyle, ...anchorStyle(lowPct) }}>{formatCompactCurrency(low)}</span>
      <span style={{ ...labelStyle, ...anchorStyle(highPct) }}>{formatCompactCurrency(high)}</span>
    </>
  );
}

function LegendItem({ swatch, label, value, isBand = false }: { swatch: CSSProperties; label: string; value: string; isBand?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 min-w-0">
      <span aria-hidden="true" className={`mt-1.5 shrink-0 ${isBand ? "ws-print-band" : "ws-print-mark"}`} style={swatch} />
      <div className="min-w-0">
        <span className="block text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{label}</span>
        <span className="block text-sm" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>{value}</span>
      </div>
    </div>
  );
}

/** Below this the difference would print as 0.0%. */
const LEVEL_WITHIN_PERCENT = 0.05;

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
  const isLevel = s.deltaPercent !== null && Math.abs(s.deltaPercent) < LEVEL_WITHIN_PERCENT;
  const deltaColor = isLevel ? COLORS.inkMuted : isUpside ? COLORS.moss : COLORS.clay;
  const hasRange = s.rangeLowPct !== null && s.rangeHighPct !== null && rangeLow !== null && rangeHigh !== null;
  const hasComps = s.compLowPct !== null && s.compHighPct !== null && compRange !== null;

  const ariaLabel = [
    `Asking price ${formatCurrency(askingPrice)}`,
    estimatedValue !== null ? `estimated value ${formatEstimate(estimatedValue)}` : "no estimated value",
    hasRange ? `valuation range ${formatCurrency(rangeLow)} to ${formatCurrency(rangeHigh)}` : null,
    hasComps ? `comparables imply ${formatCurrency(compRange.low)} to ${formatCurrency(compRange.high)}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const TRACK_Y = 78;

  return (
    <figure className="m-0">
      <div className="relative w-full select-none" style={{ height: 168 }} role="img" aria-label={ariaLabel}>
        {/* Estimate label + marker (above the axis). */}
        {s.estimatePct !== null && estimatedValue !== null && (
          <>
            <div className="absolute ws-fade" style={{ top: 0, ...anchorStyle(s.estimatePct), whiteSpace: "nowrap" }}>
              <span className="block text-[11px] uppercase" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.accent, letterSpacing: "0.08em" }}>
                {usingRealAvm ? "Estimated value" : "Comps estimate"}
              </span>
              <span className="block text-lg" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>{formatEstimate(estimatedValue)}</span>
            </div>
            <div className="absolute ws-print-mark" style={{ left: `${s.estimatePct}%`, top: 46, height: TRACK_Y - 46, width: 1, backgroundColor: COLORS.accent }} />
          </>
        )}

        {/* AVM range band. */}
        {hasRange && (
          <>
            <BandEdgeLabels lowPct={s.rangeLowPct as number} highPct={s.rangeHighPct as number} low={rangeLow} high={rangeHigh} top={TRACK_Y - 26} />
            <div
              className="absolute ws-print-band"
              style={{
                left: `${s.rangeLowPct}%`,
                width: `${(s.rangeHighPct as number) - (s.rangeLowPct as number)}%`,
                top: TRACK_Y - 8,
                height: 16,
                backgroundColor: TINT.accentBand,
                borderLeft: `1px solid ${COLORS.accent}`,
                borderRight: `1px solid ${COLORS.accent}`,
              }}
            />
          </>
        )}

        {/* The axis. */}
        <div className="absolute left-0 right-0 ws-print-mark" style={{ top: TRACK_Y, height: 1, backgroundColor: COLORS.lineStrong }} />

        {/* Upside / downside segment between asking and estimate. */}
        {s.estimatePct !== null && (
          <div
            className="absolute ws-print-mark"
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
            className="absolute ws-print-mark"
            style={{ left: `${s.estimatePct}%`, top: TRACK_Y - 5, width: 10, height: 10, transform: "translateX(-50%) rotate(45deg)", backgroundColor: COLORS.accent }}
          />
        )}

        {/* Comparable-implied band (below the axis). */}
        {hasComps && (
          <>
            <div
              className="absolute ws-print-mark"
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
        <div className="absolute ws-print-mark" style={{ left: `${s.askingPct}%`, top: TRACK_Y, height: 62, width: 1, backgroundColor: COLORS.ink, opacity: 0.7 }} />
        <div
          className="absolute ws-print-mark"
          style={{ left: `${s.askingPct}%`, top: TRACK_Y - 5, width: 10, height: 10, transform: "translateX(-50%)", borderRadius: "50%", backgroundColor: COLORS.canvas, border: `2px solid ${COLORS.ink}` }}
        />
        <div className="absolute ws-fade" style={{ top: TRACK_Y + 62, ...anchorStyle(s.askingPct), whiteSpace: "nowrap" }}>
          <span className="text-[11px] uppercase mr-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.08em" }}>
            Asking
          </span>
          <span className="text-base" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>{formatCurrency(askingPrice)}</span>
        </div>
      </div>

      <figcaption className="mt-6 pt-5 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        <LegendItem
          swatch={{ width: 9, height: 9, transform: "rotate(45deg)", backgroundColor: COLORS.accent }}
          label={usingRealAvm ? "Estimated market value" : "Comparables estimate"}
          value={estimatedValue !== null ? formatEstimate(estimatedValue) : "Not available"}
        />
        <LegendItem
          swatch={{ width: 14, height: 9, backgroundColor: TINT.accentBandStrong, borderLeft: `1px solid ${COLORS.accent}`, borderRight: `1px solid ${COLORS.accent}` }}
          isBand
          label="Valuation range (AVM)"
          value={hasRange ? `${formatCompactCurrency(rangeLow)} – ${formatCompactCurrency(rangeHigh)}` : usingRealAvm ? "Not returned" : "Needs a connected property"}
        />
        <LegendItem
          swatch={{ width: 14, height: 4, backgroundColor: COLORS.forest }}
          label={hasComps ? `Comparables imply (${compRange.count} comparables)` : "Comparables imply"}
          value={hasComps ? `${formatCompactCurrency(compRange.low)} – ${formatCompactCurrency(compRange.high)}` : "No comparables included"}
        />
        <LegendItem
          swatch={{ width: 14, height: 3, backgroundColor: deltaColor }}
          label={s.deltaAmount === null || isLevel ? "Upside / downside" : isUpside ? "Potential upside" : "Potential downside"}
          value={
            s.deltaAmount === null || s.deltaPercent === null
              ? "Needs an estimate"
              : isLevel ? "Level with asking" : `${formatSignedCurrency(roundEstimate(s.deltaAmount))} (${s.deltaPercent >= 0 ? "+" : "−"}${Math.abs(s.deltaPercent).toFixed(1)}%)`
          }
        />
      </figcaption>
    </figure>
  );
}
