/**
 * lib/chartScale.ts
 *
 * The arithmetic the workspace charts share: scales, round axis ticks,
 * which points get a label, the change across a series and how to stack
 * dots that would overlap. Pure functions so they can be tested without a
 * browser; the SVG lives in components/dashboard/charts.
 */

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Share of the value used as padding when every value is identical. */
const FLAT_SERIES_PADDING = 0.05;

/** The values' range widened by `padRatio` of itself at each end, so marks never sit on the frame. */
export function paddedDomain(values: number[], padRatio: number): [number, number] {
  if (values.length === 0) return [0, 1];
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = high === low ? Math.abs(low) * FLAT_SERIES_PADDING || 1 : (high - low) * padRatio;
  return [low - pad, high + pad];
}

export function linearScale(domain: [number, number], range: [number, number]): (value: number) => number {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  if (d1 === d0) return () => (r0 + r1) / 2;
  return (value) => r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);
}

const NICE_STEPS = [1, 2, 2.5, 5, 10];

/** Round-numbered ticks inside [min, max], aiming for about `target` intervals. */
export function niceTicks(min: number, max: number, target: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (max <= min) return [min];
  const rough = (max - min) / Math.max(1, target);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  // The round step closest to the ideal one, so the tick count stays near the target.
  const step = NICE_STEPS.reduce((best, s) => (Math.abs(s * magnitude - rough) < Math.abs(best * magnitude - rough) ? s : best)) * magnitude;
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1);
  const first = Math.ceil(min / step - 1e-9);
  const last = Math.floor(max / step + 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(decimals)));
}

export interface SeriesChange {
  absolute: number;
  /** null when the series starts at zero, where a percentage has no meaning. */
  percent: number | null;
}

/** Change from the first value to the last, or null when there are fewer than two. */
export function seriesChange(values: number[]): SeriesChange | null {
  if (values.length < 2) return null;
  const first = values[0];
  const absolute = values[values.length - 1] - first;
  return { absolute, percent: first === 0 ? null : (absolute / Math.abs(first)) * 100 };
}

/**
 * Which of `count` points get an axis label: at most `maxLabels`, a constant
 * number of points apart and counted back from the last one, so the latest
 * point is always labelled and the gaps between labels are equal.
 */
export function labelIndexes(count: number, maxLabels: number): number[] {
  if (count <= 0) return [];
  if (maxLabels <= 1) return [count - 1];
  const stride = Math.max(1, Math.ceil((count - 1) / (maxLabels - 1)));
  const picked: number[] = [];
  for (let index = count - 1; index >= 0; index -= stride) picked.unshift(index);
  return picked;
}

/** Index of the position closest to `target` (the earlier one on a tie), or -1 for none. */
export function nearestIndex(positions: number[], target: number): number {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  positions.forEach((position, index) => {
    const distance = Math.abs(position - target);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

/**
 * For dots drawn along one axis: the row (0 = baseline) each must sit on so
 * that no two closer than `minGap` share a row. Returned in the caller's order.
 */
export function stackLevels(positions: number[], minGap: number): number[] {
  const order = positions.map((position, index) => ({ position, index })).sort((a, b) => a.position - b.position);
  const lastOnLevel: number[] = [];
  const levels = new Array<number>(positions.length).fill(0);
  for (const { position, index } of order) {
    const free = lastOnLevel.findIndex((last) => position - last >= minGap);
    const level = free === -1 ? lastOnLevel.length : free;
    lastOnLevel[level] = position;
    levels[index] = level;
  }
  return levels;
}

/* ---------------------------------------------------------------------
 * Interaction: which mark of a chart is "active" (its tooltip is open).
 * The React side lives in components/dashboard/charts/shared.tsx; the
 * rules are here so they can be tested without a browser.
 * ------------------------------------------------------------------ */

export interface MarkState<K> {
  /** The mark whose details are showing, or null for none. */
  active: K | null;
  /** Pinned marks stay open when the pointer leaves -- how a tap keeps a tooltip readable. */
  isPinned: boolean;
}

export function clearedMark<K>(): MarkState<K> {
  return { active: null, isPinned: false };
}

/** Touch and pen have no hover, so they open details by tapping instead. */
export function isTouchPointer(pointerType: string): boolean {
  return pointerType === "touch" || pointerType === "pen";
}

/** Pointer or focus arrives on a mark: show it. The mark already showing keeps its pin. */
export function hoverMark<K>(state: MarkState<K>, key: K): MarkState<K> {
  return state.active === key ? state : { active: key, isPinned: false };
}

/** A tap: opens and pins the mark, or closes it when it is the one already pinned. */
export function tapMark<K>(state: MarkState<K>, key: K): MarkState<K> {
  return state.isPinned && state.active === key ? clearedMark<K>() : { active: key, isPinned: true };
}

/** Pointer moves along a chart to another mark; a finger's position stays pinned after it lifts. */
export function scrubMark<K>(key: K, isTouch: boolean): MarkState<K> {
  return { active: key, isPinned: isTouch };
}

/** Pointer leaves: close, unless the mark was pinned by a tap. */
export function leaveMark<K>(state: MarkState<K>): MarkState<K> {
  return state.isPinned ? state : clearedMark<K>();
}

/** Focus leaves a mark: close it only if it is the one showing. */
export function blurMark<K>(state: MarkState<K>, key: K): MarkState<K> {
  return state.active === key ? clearedMark<K>() : state;
}

const STEP_KEYS = ["ArrowLeft", "ArrowRight", "Home", "End"];

/** Whether a keyboard key moves between marks (and so should not also scroll the page). */
export function isMarkStepKey(keyName: string): boolean {
  return STEP_KEYS.indexOf(keyName) !== -1;
}

/**
 * The mark a key press moves to, through `keys` in their drawn order.
 * Arrows stop at the ends; from nothing, Right starts at the first mark and
 * Left at the last. Any other key, or an empty chart, changes nothing.
 */
export function stepActiveKey<K>(keys: K[], current: K | null, keyName: string): K | null {
  if (keys.length === 0 || !isMarkStepKey(keyName)) return current;
  const last = keys.length - 1;
  if (keyName === "Home") return keys[0];
  if (keyName === "End") return keys[last];
  const index = current === null ? -1 : keys.indexOf(current);
  if (index === -1) return keyName === "ArrowRight" ? keys[0] : keys[last];
  return keys[Math.min(last, Math.max(0, index + (keyName === "ArrowRight" ? 1 : -1)))];
}

/**
 * The hidden-series list after toggling `key`. Showing is always allowed;
 * hiding is refused for a locked series and for the last one still visible,
 * so a chart can never be emptied. Returns a new array.
 */
export function toggleHiddenSeries(hidden: string[], key: string, allKeys: string[], lockedKeys: string[] = []): string[] {
  if (allKeys.indexOf(key) === -1) return hidden;
  if (hidden.indexOf(key) !== -1) return hidden.filter((k) => k !== key);
  const visibleCount = allKeys.filter((k) => hidden.indexOf(k) === -1).length;
  if (lockedKeys.indexOf(key) !== -1 || visibleCount <= 1) return hidden;
  return [...hidden, key];
}

/* ---------------------------------------------------------------------
 * Tooltip figures. One place decides how a currency or percentage reads
 * in a chart: whole dollars, a true minus sign, a dash for no value.
 * ------------------------------------------------------------------ */

export type ChartValueFormat = "currency" | "signedCurrency" | "percent" | "signedPercent" | "number";

const MINUS = "\u2212";
export const NO_VALUE = "\u2014";
const DEFAULT_PERCENT_DIGITS = 1;

/** Made once: making a format takes far longer than using it. */
const WHOLE_DOLLARS = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function wholeDollars(value: number): string {
  return WHOLE_DOLLARS.format(Math.abs(value));
}

function signFor(value: number, hasPlus: boolean): string {
  if (value < 0) return MINUS;
  return hasPlus && value > 0 ? "+" : "";
}

/** "6.8%" / "−0.4%"; `digits` decimal places. Values are already in percent, not fractions. */
export function formatPercent(value: number | null, digits: number = DEFAULT_PERCENT_DIGITS): string {
  if (value === null || !Number.isFinite(value)) return NO_VALUE;
  const rounded = Number(Math.abs(value).toFixed(digits));
  // A value that rounds to zero carries no sign: "0.0%", never "−0.0%".
  return `${rounded === 0 ? "" : signFor(value, false)}${rounded.toFixed(digits)}%`;
}

/** "+2.5%" / "−0.4%" / "0.0%" for changes. */
export function formatSignedPercent(value: number | null, digits: number = DEFAULT_PERCENT_DIGITS): string {
  if (value === null || !Number.isFinite(value)) return NO_VALUE;
  const rounded = Number(Math.abs(value).toFixed(digits));
  return `${rounded === 0 ? "" : signFor(value, true)}${rounded.toFixed(digits)}%`;
}

/** A tooltip figure in the workspace's house format; a dash when there is no number to show. */
export function formatChartValue(value: number, format: ChartValueFormat): string {
  if (!Number.isFinite(value)) return NO_VALUE;
  switch (format) {
    case "currency":
      return `${Math.round(value) === 0 ? "" : signFor(value, false)}${wholeDollars(value)}`;
    case "signedCurrency":
      return `${Math.round(value) === 0 ? "" : signFor(value, true)}${wholeDollars(value)}`;
    case "percent":
      return formatPercent(value);
    case "signedPercent":
      return formatSignedPercent(value);
    default:
      return `${signFor(value, false)}${Math.abs(value).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  }
}

/**
 * Ticks moved onto multiples of `step` (e.g. whole dollars), duplicates
 * dropped, kept inside [min, max]. A narrow domain makes niceTicks pick
 * fractional ticks ($244.2, $244.4) that a whole-dollar label would print
 * as "$244" twice; snapping moves the tick itself, so each label still sits
 * at its own value on the axis.
 */
export function snapTicks(ticks: number[], step: number, min: number, max: number): number[] {
  if (!(step > 0)) return ticks;
  const snapped = ticks.map((tick) => Math.round(tick / step) * step).filter((tick) => tick >= min && tick <= max);
  return snapped.filter((tick, index) => snapped.indexOf(tick) === index);
}
