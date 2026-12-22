/**
 * lib/valuationAxis.ts
 *
 * Extra geometry for the valuation chart (lib/workspaceAnalytics.ts places
 * the marks). When the asking price is far from every estimate, one true
 * scale squeezes the estimate and its ranges into a sliver. The scale is
 * never bent to hide that; the evidence is drawn a second time on a scale of
 * its own, and the chart says so.
 */

import { niceTicks } from "./chartScale";
import type { ValuationSpectrum, ValuationSpectrumInput } from "./workspaceAnalytics";

/** Narrower than this share of the axis, in percent, the ranges cannot be told apart. */
export const CROWDED_EVIDENCE_PCT = 18;
/** How far apart, in percent of the asking price, counts as a very large difference. */
export const LARGE_DIFFERENCE_PCT = 40;

const CLOSE_UP_PADDING = 0.08;
const TICK_TARGET = 4;

export interface AxisTick {
  value: number;
  pct: number;
  /** Short, with only the decimals the step needs: "$5m", "$2.5m", "$391.5k". */
  label: string;
}

const MAX_TICK_DECIMALS = 3;

function decimalsFor(step: number): number {
  for (let places = 0; places < MAX_TICK_DECIMALS; places += 1) {
    if (Math.abs(step - Number(step.toFixed(places))) < 1e-6) return places;
  }
  return MAX_TICK_DECIMALS;
}

/** Every label on one axis has the same number of decimals, enough to tell neighbors apart. */
export function tickLabel(value: number, step: number): string {
  if (value >= 1_000_000 && step >= 10_000) return `$${(value / 1_000_000).toFixed(decimalsFor(step / 1_000_000))}m`;
  if (value >= 1_000 && step >= 10) return `$${(value / 1_000).toFixed(decimalsFor(step / 1_000))}k`;
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

/** Round dollar values along the axis, kept clear of its two ends. */
export function axisTicks(domainMin: number, domainMax: number): AxisTick[] {
  const width = domainMax - domainMin;
  if (!(width > 0)) return [];
  const values = niceTicks(domainMin, domainMax, TICK_TARGET);
  const step = values.length > 1 ? values[1] - values[0] : width;
  return values
    .map((value) => ({ value, pct: ((value - domainMin) / width) * 100, label: tickLabel(value, step) }))
    .filter((tick) => tick.pct >= 4 && tick.pct <= 96);
}

type Evidence = Omit<ValuationSpectrumInput, "askingPrice">;

function evidenceValues(evidence: Evidence): number[] {
  return [evidence.estimatedValue, evidence.rangeLow, evidence.rangeHigh, evidence.compLow, evidence.compHigh].filter(
    (value): value is number => value !== null && Number.isFinite(value),
  );
}

export interface EvidenceCloseUp {
  domainMin: number;
  domainMax: number;
  estimatePct: number | null;
  rangeLowPct: number | null;
  rangeHighPct: number | null;
  compLowPct: number | null;
  compHighPct: number | null;
}

/**
 * The estimate and its ranges on a scale of their own, or null when the
 * shared axis already shows them clearly or there is no range to look at.
 */
export function evidenceCloseUp(evidence: Evidence, spectrum: ValuationSpectrum): EvidenceCloseUp | null {
  if (spectrum.deltaPercent === null || Math.abs(spectrum.deltaPercent) < LARGE_DIFFERENCE_PCT) return null;
  const values = evidenceValues(evidence);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low;
  if (!(span > 0)) return null;
  if ((span / (spectrum.domainMax - spectrum.domainMin)) * 100 >= CROWDED_EVIDENCE_PCT) return null;

  const domainMin = low - span * CLOSE_UP_PADDING;
  const domainMax = high + span * CLOSE_UP_PADDING;
  const pct = (value: number | null) => (value === null ? null : ((value - domainMin) / (domainMax - domainMin)) * 100);
  return {
    domainMin,
    domainMax,
    estimatePct: pct(evidence.estimatedValue),
    rangeLowPct: pct(evidence.rangeLow),
    rangeHighPct: pct(evidence.rangeHigh),
    compLowPct: pct(evidence.compLow),
    compHighPct: pct(evidence.compHigh),
  };
}
