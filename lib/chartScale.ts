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
