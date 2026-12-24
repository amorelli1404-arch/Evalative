/**
 * lib/chartPlot.ts
 *
 * The geometry of a line chart: its value range, which points get a time
 * label, where the lines stand part of the way from one set of figures to
 * the next, and which corner the tooltip leaves free. Pure functions; the
 * SVG lives in components/dashboard/charts. Scales, ticks and interaction
 * rules are in lib/chartScale.ts.
 */

import { labelIndexes, linearScale, paddedDomain } from "./chartScale";

/** One line as drawn: how high each point stands in the plot, 0 at the bottom and 1 at the top. */
export interface PlotLine {
  key: string;
  heights: number[];
}

// ---------------------------------------------------------------------------
// Value range
// ---------------------------------------------------------------------------

/**
 * The range the value axis covers. Values that are never negative get no room
 * below zero, where nothing could be. `hasZeroLine` keeps zero on the axis and
 * makes it the edge of the plot when every value is on one side of it.
 */
export function plotDomain(values: number[], padRatio: number, hasZeroLine: boolean): [number, number] {
  const [low, high] = paddedDomain(hasZeroLine ? [...values, 0] : values, padRatio);
  const isNeverNegative = values.every((value) => value >= 0);
  const isNeverPositive = values.every((value) => value <= 0);
  const top = hasZeroLine && isNeverPositive && !isNeverNegative ? 0 : high;
  return [isNeverNegative ? Math.max(0, low) : low, top];
}

/** Whether the figures reach zero and also fall under it, so the part below is worth marking. */
export function dipsBelowZero(values: number[]): boolean {
  return values.some((value) => value < 0) && values.some((value) => value >= 0);
}

// ---------------------------------------------------------------------------
// Axis labels
// ---------------------------------------------------------------------------

const MILLION = 1_000_000;
const THOUSAND = 1_000;
const MAX_AXIS_DECIMALS = 3;

/** The fewest decimals, from `fewest`, that still give this number exactly. */
function decimalsNeeded(value: number, fewest: number): number {
  for (let digits = fewest; digits < MAX_AXIS_DECIMALS; digits += 1) {
    if (Math.abs(Number(value.toFixed(digits)) - value) < 1e-9) return digits;
  }
  return MAX_AXIS_DECIMALS;
}

/**
 * "$392.5k" / "$1.25m" / "−$50k" for an axis tick. Unlike a rounded short form
 * it never prints two different ticks as the same amount.
 */
export function formatAxisCurrency(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= MILLION) return `${sign}$${(abs / MILLION).toFixed(decimalsNeeded(abs / MILLION, 2))}m`;
  if (abs >= THOUSAND) return `${sign}$${(abs / THOUSAND).toFixed(decimalsNeeded(abs / THOUSAND, 0))}k`;
  return `${sign}$${abs.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

const CHAR_PX = 8.2;
const GUTTER_GAP_PX = 14;
const GUTTER_STEP_PX = 16;

/** Room for the value labels beside the plot, in steps so it does not twitch while the figures change. */
export function axisGutter(tickLabels: string[]): number {
  const longest = Math.max(0, ...tickLabels.map((label) => label.length));
  return Math.ceil((longest * CHAR_PX + GUTTER_GAP_PX) / GUTTER_STEP_PX) * GUTTER_STEP_PX;
}

/** Time labels are mostly narrow letters, so they run a little tighter than figures. */
const TIME_CHAR_PX = 7.6;
const TIME_LABEL_GAP_PX = 10;
const MAX_TIME_LABELS = 11;

/** Where a time label starts and ends: centred on its point, or set inside the plot at either end. */
function timeLabelSpan(index: number, labels: string[], xs: number[]): [number, number] {
  const width = labels[index].length * TIME_CHAR_PX;
  if (index === 0) return [xs[0], xs[0] + width];
  if (index === labels.length - 1) return [xs[index] - width, xs[index]];
  return [xs[index] - width / 2, xs[index] + width / 2];
}

/**
 * The points that get a time label: the first and the last, so the period is
 * always plain, and as many between them as fit without touching, evenly
 * apart and counted back from the last. Where not even two fit, the last.
 */
export function timeLabelIndexes(labels: string[], xs: number[]): number[] {
  const last = labels.length - 1;
  if (last < 1) return last === 0 ? [0] : [];
  const spans = labels.map((_, i) => timeLabelSpan(i, labels, xs));
  const isClear = (picked: number[]) => picked.every((index, i) => i === 0 || spans[index][0] - spans[picked[i - 1]][1] >= TIME_LABEL_GAP_PX);

  for (let count = Math.min(MAX_TIME_LABELS, labels.length); count >= 2; count -= 1) {
    const picked = labelIndexes(labels.length, count);
    const withFirst = picked[0] === 0 ? picked : [0, ...picked];
    if (isClear(withFirst)) return withFirst;
  }
  return [last];
}

const MARKER_LABEL_OFFSET_PX = 6;
/** Closer than this, a label reads as crossed out by the line. */
const MARKER_LINE_CLEARANCE_PX = 3;

export interface MarkerLabel {
  /** The side of its line the label is on. */
  side: "left" | "right";
  /** Where the end of the label nearest the line sits. */
  x: number;
}

/**
 * Where the label of each reference line goes. Labels are stacked in rows from
 * the top and every line runs down from its own, so a label can only meet the
 * lines of the rows above it. It reads towards the middle of the chart unless
 * that would run into one of those and the other side is free.
 */
export function markerLabels(markers: { x: number; width: number }[], chartWidth: number): MarkerLabel[] {
  return markers.map(({ x, width }, row) => {
    const labelWidth = Math.min(chartWidth, width);
    const left: MarkerLabel = { side: "left", x: x - MARKER_LABEL_OFFSET_PX };
    const right: MarkerLabel = { side: "right", x: x + MARKER_LABEL_OFFSET_PX };
    const isFree = (label: MarkerLabel) => {
      const start = label.side === "left" ? label.x - labelWidth : label.x;
      const end = start + labelWidth;
      const isCrossed = markers.slice(0, row).some((above) => above.x > start - MARKER_LINE_CLEARANCE_PX && above.x < end + MARKER_LINE_CLEARANCE_PX);
      return start >= 0 && end <= chartWidth && !isCrossed;
    };
    const [preferred, other] = x > chartWidth / 2 ? [left, right] : [right, left];
    const label = !isFree(preferred) && isFree(other) ? other : preferred;
    // Pulled inward where the chart is too narrow for the label beside its line.
    return { ...label, x: label.side === "left" ? Math.max(label.x, labelWidth) : Math.min(label.x, chartWidth - labelWidth) };
  });
}

// ---------------------------------------------------------------------------
// Lines
// ---------------------------------------------------------------------------

export function linePath(xs: number[], ys: number[]): string {
  return ys.map((y, i) => `${i === 0 ? "M" : "L"}${xs[i].toFixed(1)} ${y.toFixed(1)}`).join(" ");
}

/** The same line read at `count` even steps, for figures that gain or lose points. */
export function resampleLine(heights: number[], count: number): number[] {
  if (heights.length === count || heights.length === 0) return heights;
  const last = heights.length - 1;
  return Array.from({ length: count }, (_, i) => {
    const at = count === 1 ? last : (i / (count - 1)) * last;
    const before = Math.floor(at);
    const after = Math.min(last, before + 1);
    return heights[before] + (heights[after] - heights[before]) * (at - before);
  });
}

/**
 * Where each new line sets off from: its own old position when it was already
 * drawn, otherwise that of the line it takes the place of. A line with nothing
 * before it starts where it ends.
 */
export function startingLines(shown: PlotLine[], target: PlotLine[]): PlotLine[] {
  const isKept = (key: string) => target.some((line) => line.key === key);
  const leaving = shown.filter((line) => !isKept(line.key));
  const arriving = target.filter((line) => !shown.some((old) => old.key === line.key));
  return target.map((line) => {
    const source = shown.find((old) => old.key === line.key) ?? leaving[arriving.indexOf(line)] ?? leaving[0];
    return source ? { key: line.key, heights: resampleLine(source.heights, line.heights.length) } : line;
  });
}

/** The lines `progress` (0 to 1) of the way from `from` to `to`, which hold the same keys and point counts. */
export function linesBetween(from: PlotLine[], to: PlotLine[], progress: number): PlotLine[] {
  if (progress >= 1) return to;
  return to.map((line, i) => ({
    key: line.key,
    heights: line.heights.map((height, point) => from[i].heights[point] + (height - from[i].heights[point]) * progress),
  }));
}

/** Tells two sets of lines apart by what they draw, not by identity. */
export function linesSignature(lines: PlotLine[]): string {
  return lines.map((line) => `${line.key}:${line.heights.map((height) => height.toFixed(4)).join(",")}`).join("|");
}

/** Values as heights in the plot. */
export function plotLines(series: readonly { key: string; values: number[] }[], domain: [number, number]): PlotLine[] {
  const heightOf = linearScale(domain, [0, 1]);
  return series.map((item) => ({ key: item.key, heights: item.values.map(heightOf) }));
}

/** The share of the plot, from the guide, that a tooltip beside it can cover. */
const TOOLTIP_REACH = { left: [0.1, 0.75], right: [0.25, 0.9] } as const;

/**
 * The edge of the plot with more room between `side` of the guide and the
 * lines. It depends on the side only, so the tooltip does not jump up and down
 * while the pointer moves along.
 */
export function clearerEdge(lines: PlotLine[], side: "left" | "right"): "top" | "bottom" {
  const [from, to] = TOOLTIP_REACH[side];
  const covered = lines.flatMap((line) => {
    const last = Math.max(1, line.heights.length - 1);
    return line.heights.filter((_, i) => i / last >= from && i / last <= to);
  });
  if (covered.length === 0) return "top";
  return covered.reduce((sum, height) => sum + height, 0) / covered.length > 0.5 ? "bottom" : "top";
}

/** How much of each end of the plot a short label in its corner takes up. */
const CORNER_REACH = 0.25;

/** The bottom corner the lines stay further above, for a label that must not sit on them. */
export function clearerBottomCorner(lines: PlotLine[]): "left" | "right" {
  const lowest = (isNear: (share: number) => boolean) =>
    Math.min(...lines.flatMap((line) => line.heights.filter((_, i) => isNear(i / Math.max(1, line.heights.length - 1)))));
  return lowest((share) => share <= CORNER_REACH) > lowest((share) => share >= 1 - CORNER_REACH) ? "left" : "right";
}
