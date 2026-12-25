"use client";

/**
 * components/dashboard/charts/LineChart.tsx
 *
 * One or more series over a shared x axis: round-numbered gridlines, the
 * latest points marked, and a guide with the exact values under the pointer
 * (or the arrow keys, or a tap). It draws only the points it is given -- no
 * smoothing, no invented points, no line past the end. Recorded figures are
 * drawn in along their dates; a projection is labelled as one and simply
 * appears. New figures are reached from the old ones, never from an empty
 * plot. Interaction, tooltip and frame come from ./shared, the drawing from
 * ./linePlot.
 */

import { useState, type PointerEvent } from "react";
import { axisGutter, clearerEdge, dipsBelowZero, plotDomain, plotLines, timeLabelIndexes, type PlotLine } from "../../../lib/chartPlot";
import { linearScale, nearestIndex, niceTicks, toggleHiddenSeries } from "../../../lib/chartScale";
import { COLORS } from "../theme";
import styles from "./charts.module.css";
import ChartTable from "./ChartTable";
import { BelowZero, PlotLines, TimeAxis, ValueGrid, type PlotArea } from "./linePlot";
import { ChartFrame, ChartTooltip, GuideTooltip, SeriesToggle, TooltipValue, useActiveMark, useElementWidth } from "./shared";

export interface LineSeries {
  key: string;
  label: string;
  color: string;
  /** One value per x label. */
  values: number[];
  /** Dashed lines read as alternatives to the solid, primary series. */
  dashed?: boolean;
}

interface LineChartProps {
  /** One label per point along the x axis. */
  labels: string[];
  series: LineSeries[];
  /** What the values are, for screen readers and single-series tooltips. */
  metric: string;
  formatValue: (value: number) => string;
  /** Shorter form for the y axis; defaults to formatValue. */
  formatTick?: (value: number) => string;
  /** Keep zero on the axis and draw it as a reference line (for values that can go negative). */
  hasZeroLine?: boolean;
  /** Soft fill under the first series. Only sensible with a single series. */
  hasAreaFill?: boolean;
  /** What the y axis measures, shown above the plot. Defaults to `metric`; pass "" to show none. */
  axisCaption?: string;
  /** Drawn from demonstration data: the chart carries a "Sample data" label. */
  isDemo?: boolean;
  /** The figures are worked out from assumptions about the years ahead, not recorded: the chart says "Illustrative projection". */
  isProjected?: boolean;
  /** Turns the legend into switches so a series can be hidden and the axis rescales. Needs two or more series. */
  hasSeriesToggle?: boolean;
  /** Series that cannot be switched off (e.g. the base case). */
  lockedSeriesKeys?: string[];
  /** Puts every figure in a table folded away under the chart. Leave off where the page has one already. */
  hasTable?: boolean;
  /** What one point stands for, as the table's first column: "Year". Defaults to "Date". */
  pointName?: string;
}

const MARGIN = { top: 14, right: 14, bottom: 30 };
const DOMAIN_PADDING = 0.12;
/** Plot height by the width it has: taller where it is wide, so a slope looks alike on every screen. */
const PHONE_WIDTH = 480;
const HEIGHT_BY_WIDTH = [
  { below: PHONE_WIDTH, height: 210, ticks: 4 },
  { below: 840, height: 250, ticks: 4 },
  { below: Infinity, height: 290, ticks: 5 },
] as const;
const READING_GAP = 6;

/** Everything the drawing needs to know about where things go. */
function layOut(labels: string[], series: LineSeries[], width: number, hasZeroLine: boolean, formatTick: (value: number) => string) {
  const { height, ticks: tickTarget } = HEIGHT_BY_WIDTH.find((size) => width < size.below) ?? HEIGHT_BY_WIDTH[2];
  const domain = plotDomain(series.flatMap((item) => item.values), DOMAIN_PADDING, hasZeroLine);
  const ticks = niceTicks(domain[0], domain[1], tickTarget);
  const left = axisGutter(ticks.map(formatTick));
  const right = Math.max(left + 1, width - MARGIN.right);
  const bottom = height - MARGIN.bottom;
  const area: PlotArea = { width, height, left, right, top: MARGIN.top, bottom, yFor: linearScale(domain, [bottom, MARGIN.top]) };
  const xFor = linearScale([0, Math.max(1, labels.length - 1)], [left, right]);
  return { area, ticks, xs: labels.map((_, i) => xFor(i)), lines: plotLines(series, domain) };
}

/** The chart in words: where each line starts and ends, and how far a single one ranged in between. */
function describeSeries({ labels, series, metric, formatValue }: Pick<LineChartProps, "labels" | "series" | "metric" | "formatValue">): string {
  const last = labels.length - 1;
  const ends = series.map((item) => `${item.label}: ${formatValue(item.values[0])} at ${labels[0]}, ${formatValue(item.values[last])} at ${labels[last]}`).join(". ");
  if (series.length > 1) return `${metric}. ${ends}, over ${labels.length} points.`;
  const { values } = series[0];
  const low = Math.min(...values);
  const high = Math.max(...values);
  // A single series is already named after the metric; saying it twice helps nobody.
  return `${ends}, over ${labels.length} points. Lowest ${formatValue(low)} at ${labels[values.indexOf(low)]}, highest ${formatValue(high)} at ${labels[values.indexOf(high)]}.`;
}

interface ReadingProps extends Pick<LineChartProps, "series" | "metric" | "formatValue" | "isProjected"> {
  /** The time label of the point being read. */
  title: string;
  index: number;
  x: number;
  area: PlotArea;
  lines: PlotLine[];
}

/**
 * Which edge a reading of several lines hangs from, and how far in. A phone has
 * no room beside the guide without covering the lines, so there it stands over
 * the plot, clear of the finger too.
 */
function readingPlace(area: PlotArea, lines: PlotLine[], side: "left" | "right"): { edge: "top" | "bottom"; inset: number } {
  if (area.width < PHONE_WIDTH) return { edge: "bottom", inset: area.height - area.top + READING_GAP };
  const edge = clearerEdge(lines, side);
  return { edge, inset: edge === "top" ? area.top : area.height - area.bottom + READING_GAP };
}

/** The exact figures at the guide: over the point for one line, beside the guide for several. */
function Reading({ series, metric, formatValue, isProjected = false, title, index, x, area, lines }: ReadingProps) {
  const note = isProjected ? "Illustrative" : undefined;
  if (series.length === 1) {
    return (
      <ChartTooltip x={x} y={area.yFor(series[0].values[index])} chartWidth={area.width} title={title} note={note}>
        <TooltipValue value={formatValue(series[0].values[index])} />
        <span className="block" style={{ color: COLORS.inkMuted }}>{metric}</span>
      </ChartTooltip>
    );
  }
  const side = x < (area.left + area.right) / 2 ? "right" : "left";
  return (
    <GuideTooltip
      x={x}
      chartWidth={area.width}
      side={side}
      {...readingPlace(area, lines, side)}
      title={title}
      note={note}
      rows={series.map((item) => ({ key: item.key, label: item.label, color: item.color, isDashed: item.dashed, value: formatValue(item.values[index]) }))}
    />
  );
}

const KEYBOARD_HELP = "Use the left and right arrow keys to read each point, Home and End for the first and last, Escape to close.";

interface PlotProps extends Pick<LineChartProps, "labels" | "series" | "metric" | "formatValue"> {
  formatTick: (value: number) => string;
  hasZeroLine: boolean;
  hasAreaFill: boolean;
  isProjected: boolean;
  /** The chart in words, for a reader who cannot see it. */
  description: string;
}

/** The plot itself, with the guide that follows the pointer, a finger or the arrow keys. */
function Plot({ labels, series, metric, formatValue, formatTick, hasZeroLine, hasAreaFill, isProjected, description }: PlotProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const mark = useActiveMark<number>(ref, labels.map((_, i) => i));
  const last = labels.length - 1;
  // The active point can outlive its data for a render when the series shrink.
  const active = mark.active !== null && mark.active <= last ? mark.active : null;
  const { area, ticks, xs, lines } = layOut(labels, series, width, hasZeroLine, formatTick);
  const indexUnder = (event: PointerEvent<HTMLDivElement>) => nearestIndex(xs, event.clientX - event.currentTarget.getBoundingClientRect().left);

  return (
    <div
      ref={ref}
      className={styles.plot}
      style={{ height: area.height }}
      tabIndex={0}
      role="group"
      aria-label={description}
      {...mark.containerProps}
      onPointerMove={(event) => mark.scrub(indexUnder(event), event.pointerType)}
      onPointerDown={(event) => mark.press(indexUnder(event), event.pointerType)}
      // Arriving by keyboard shows a reading at once, so it is plain that the chart can be read this way.
      onFocus={(event) => { if (active === null && event.currentTarget.matches(":focus-visible")) mark.scrub(last, "keyboard"); }}
      onBlur={mark.clear}
    >
      {width > 0 && (
        <>
          <svg width={area.width} height={area.height} viewBox={`0 0 ${area.width} ${area.height}`} aria-hidden="true" className={styles.layer}>
            {hasZeroLine && dipsBelowZero(series.flatMap((item) => item.values)) && <BelowZero area={area} lines={lines} />}
            <ValueGrid area={area} ticks={ticks} hasZeroLine={hasZeroLine} formatTick={formatTick} />
            <TimeAxis area={area} labels={labels} xs={xs} shown={timeLabelIndexes(labels, xs)} />
            {active !== null && <line x1={xs[active]} x2={xs[active]} y1={area.top} y2={area.bottom} stroke={COLORS.inkFaint} strokeWidth="1" />}
          </svg>
          <PlotLines area={area} series={series} lines={lines} xs={xs} active={active} hasAreaFill={hasAreaFill} isProjected={isProjected} />
          {active !== null && <Reading series={series} metric={metric} formatValue={formatValue} isProjected={isProjected} title={labels[active]} index={active} x={xs[active]} area={area} lines={lines} />}
        </>
      )}
      <span className="sr-only" aria-live="polite">
        {active !== null ? `${labels[active]}: ${series.map((item) => `${item.label} ${formatValue(item.values[active])}`).join(", ")}` : ""}
      </span>
    </div>
  );
}

export default function LineChart(props: LineChartProps) {
  const {
    labels, series: allSeries, metric, formatValue, formatTick = formatValue, hasZeroLine = false, hasAreaFill = false,
    axisCaption = metric, isDemo = false, isProjected = false, hasSeriesToggle = false, lockedSeriesKeys = [], hasTable = false, pointName = "Date",
  } = props;
  const [hidden, setHidden] = useState<string[]>([]);
  if (labels.length === 0 || allSeries.length === 0) return null;

  const canToggle = hasSeriesToggle && allSeries.length > 1;
  const visible = canToggle ? allSeries.filter((item) => !hidden.includes(item.key)) : allSeries;
  // If the caller swaps its series so that every remaining one was hidden, show them all rather than nothing.
  const series = visible.length > 0 ? visible : allSeries;
  const summary = `${isDemo ? "Sample data. " : ""}${isProjected ? "Illustrative projection, not recorded. " : ""}${describeSeries({ labels, series, metric, formatValue })}`;

  return (
    <ChartFrame
      caption={axisCaption}
      isDemo={isDemo}
      isProjected={isProjected}
      legend={canToggle && (
        <SeriesToggle
          items={allSeries.map((item) => ({ key: item.key, label: item.label, color: item.color, isDashed: item.dashed, isLocked: lockedSeriesKeys.includes(item.key) }))}
          hidden={hidden}
          onToggle={(key) => setHidden((current) => toggleHiddenSeries(current, key, allSeries.map((item) => item.key), lockedSeriesKeys))}
        />
      )}
    >
      <Plot
        labels={labels}
        series={series}
        metric={metric}
        formatValue={formatValue}
        formatTick={formatTick}
        hasZeroLine={hasZeroLine}
        hasAreaFill={hasAreaFill}
        isProjected={isProjected}
        description={`${summary} ${KEYBOARD_HELP}${hasTable ? " The same figures are in a table below." : ""}`}
      />
      {hasTable && <ChartTable caption={`${isProjected ? "Illustrative projection: " : ""}${metric}`} labels={labels} series={allSeries} pointName={pointName} formatValue={formatValue} />}
    </ChartFrame>
  );
}
