"use client";

/**
 * components/dashboard/charts/DistributionChart.tsx
 *
 * Where a handful of values sit along one axis: one dot per item (stacked
 * when they would overlap) with reference lines drawn through them, such as
 * this property's own figure and the median. Every dot is a real item and
 * can be hovered, focused or tapped for its details -- nothing is binned or
 * smoothed. A line or dot whose value changes slides to its new place.
 * Interaction, tooltip and frame come from ./shared.
 */

import { useId } from "react";
import { markerLabels, type MarkerLabel } from "../../../lib/chartPlot";
import { linearScale, niceTicks, paddedDomain, snapTicks, stackLevels } from "../../../lib/chartScale";
import { ENTRANCE_TOTAL_MS, SLIDE_MS, STAGGER_STEP_MS, staggerDelayMs } from "../../../lib/motion";
import { COLORS, FONT_FAMILY } from "../theme";
import styles from "./charts.module.css";
import { AXIS_TEXT, ChartFrame, ChartTooltip, TooltipValue, useActiveMark, useElementWidth, type ActiveMark } from "./shared";

export interface DistributionDot {
  id: string;
  label: string;
  /** Second tooltip line, e.g. the price and size behind the value. */
  detail?: string;
  value: number;
}

export interface DistributionMarker {
  key: string;
  label: string;
  value: number;
  color: string;
  /** Dashed lines read as a derived statistic; solid as this property's own figure. */
  dashed?: boolean;
}

interface DistributionChartProps {
  dots: DistributionDot[];
  markers: DistributionMarker[];
  /** What the axis measures, for the tooltip and screen readers. */
  metric: string;
  formatValue: (value: number) => string;
  /** Shorter form for the axis ticks; defaults to formatValue. */
  formatTick?: (value: number) => string;
  /** Snap axis ticks to multiples of this (1 for whole dollars) when the label rounds. */
  tickStep?: number;
  dotColor?: string;
  /** What the axis measures, shown above the plot. Defaults to `metric`; pass "" to show none. */
  axisCaption?: string;
  /** Drawn from demonstration data: the chart carries a "Sample data" label. */
  isDemo?: boolean;
}

const DOT_RADIUS = 6;
const DOT_PITCH = DOT_RADIUS * 2 + 2;
const MARKER_LABEL_ROW = 18;
const MARGIN = { right: 16, bottom: 26, left: 16 };
const AXIS_GAP = 12;
const DOMAIN_PADDING = 0.12;
const PX_PER_TICK = 90;
/** Average width of a character in a marker label, on the wide side. */
const LABEL_CHAR_PX = 7.5;
/** The most any dot waits to appear, so a long list has settled when an entrance should be over. */
const STAGGER_MAX_MS = ENTRANCE_TOTAL_MS - SLIDE_MS;

const slideTo = (x: number, y = 0) => ({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` });

interface MarkerLineProps {
  marker: DistributionMarker;
  text: string;
  label: MarkerLabel;
  /** Its row among the labels, counted from the top. */
  row: number;
  x: number;
  axisY: number;
}

/** A labelled line through the dots. */
function MarkerLine({ marker, text, label, row, x, axisY }: MarkerLineProps) {
  const labelY = row * MARKER_LABEL_ROW + 11;
  return (
    <g className={styles.mark} style={slideTo(x)}>
      <line x1={0} x2={0} y1={labelY + 5} y2={axisY} stroke={marker.color} strokeWidth="1.5" strokeDasharray={marker.dashed ? "3 3" : undefined} />
      <text x={label.x - x} y={labelY} textAnchor={label.side === "left" ? "end" : "start"} fontSize="14" fontFamily={FONT_FAMILY.body} fill={marker.color}>
        {text}
      </text>
    </g>
  );
}

interface DotsProps {
  dots: DistributionDot[];
  xs: number[];
  ys: number[];
  mark: ActiveMark<string>;
  color: string;
  formatValue: (value: number) => string;
}

function Dots({ dots, xs, ys, mark, color, formatValue }: DotsProps) {
  return (
    <>
      {dots.map((dot, i) => {
        const isActive = dot.id === mark.active;
        return (
          <circle
            key={dot.id}
            r={isActive ? DOT_RADIUS + 1.5 : DOT_RADIUS}
            fill={color}
            fillOpacity={mark.active === null || isActive ? 0.9 : 0.4}
            stroke={isActive ? COLORS.ink : COLORS.paper}
            strokeWidth={isActive ? 2 : 1}
            className={`ws-in-fade ${styles.mark}`}
            style={{ ...slideTo(xs[i], ys[i]), animationDelay: `${staggerDelayMs(i, STAGGER_STEP_MS, STAGGER_MAX_MS)}ms`, cursor: "pointer", outline: "none" }}
            role="img"
            aria-label={`${dot.label}: ${formatValue(dot.value)}${dot.detail ? `, ${dot.detail}` : ""}`}
            {...mark.markProps(dot.id)}
          />
        );
      })}
    </>
  );
}

/** Round ticks that mean something for these values. */
function axisTicks(values: number[], domain: [number, number], plotWidth: number, tickStep?: number): number[] {
  // The padding can reach below zero, where a price or a number of days means nothing.
  const isNonNegative = values.every((value) => value >= 0);
  const ticks = niceTicks(domain[0], domain[1], Math.max(2, Math.floor(plotWidth / PX_PER_TICK))).filter((tick) => tick >= 0 || !isNonNegative);
  // With a tickStep (e.g. whole dollars) a narrow domain cannot print the same rounded label twice.
  return tickStep ? snapTicks(ticks, tickStep, domain[0], domain[1]) : ticks;
}

export default function DistributionChart({
  dots, markers, metric, formatValue, formatTick = formatValue, dotColor = COLORS.moss, axisCaption = metric, isDemo = false, tickStep,
}: DistributionChartProps) {
  const helpId = useId();
  const [ref, width] = useElementWidth<HTMLDivElement>();
  // Each dot is its own tab stop, so no arrow-key order is passed: Tab moves between dots.
  const mark = useActiveMark<string>(ref);

  const innerRight = Math.max(MARGIN.left + 1, width - MARGIN.right);
  const values = [...dots, ...markers].map((item) => item.value);
  const domain = paddedDomain(values, DOMAIN_PADDING);
  const xFor = linearScale(domain, [MARGIN.left, innerRight]);
  const xs = dots.map((dot) => xFor(dot.value));
  const levels = stackLevels(xs, DOT_PITCH);
  const rows = Math.max(1, ...levels.map((level) => level + 1));

  const baseline = markers.length * MARKER_LABEL_ROW + 8 + rows * DOT_PITCH;
  const axisY = baseline + AXIS_GAP;
  const height = axisY + MARGIN.bottom;
  const ticks = axisTicks(values, domain, innerRight - MARGIN.left, tickStep);
  const ys = levels.map((level) => baseline - DOT_RADIUS - level * DOT_PITCH);

  const markerTexts = markers.map((marker) => `${marker.label} \u00b7 ${formatValue(marker.value)}`);
  const labels = markerLabels(markers.map((marker, i) => ({ x: xFor(marker.value), width: markerTexts[i].length * LABEL_CHAR_PX })), width);

  const activeIndex = dots.findIndex((dot) => dot.id === mark.active);
  const activeDot = activeIndex >= 0 ? dots[activeIndex] : null;
  const summary = `${isDemo ? "Sample data. " : ""}${metric} for ${dots.length} item${dots.length === 1 ? "" : "s"}. ${markers.map((marker) => `${marker.label}: ${formatValue(marker.value)}`).join(". ")}`;

  return (
    <ChartFrame caption={axisCaption} isDemo={isDemo}>
      <div ref={ref} className="relative w-full" style={{ height }} role="group" aria-label={summary} aria-describedby={helpId} {...mark.containerProps}>
        {width > 0 && (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={styles.layer} aria-hidden={dots.length === 0}>
            <line x1={MARGIN.left} x2={innerRight} y1={axisY} y2={axisY} stroke={COLORS.lineStrong} strokeWidth="1" />
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={xFor(tick)} x2={xFor(tick)} y1={axisY} y2={axisY + 4} stroke={COLORS.lineStrong} strokeWidth="1" />
                <text x={xFor(tick)} y={axisY + 18} textAnchor="middle" {...AXIS_TEXT}>{formatTick(tick)}</text>
              </g>
            ))}
            {markers.map((marker, i) => (
              <MarkerLine key={marker.key} marker={marker} text={markerTexts[i]} label={labels[i]} row={i} x={xFor(marker.value)} axisY={axisY} />
            ))}
            <Dots dots={dots} xs={xs} ys={ys} mark={mark} color={dotColor} formatValue={formatValue} />
          </svg>
        )}
        {width > 0 && activeDot && (
          <ChartTooltip x={xs[activeIndex]} y={ys[activeIndex] - DOT_RADIUS} chartWidth={width} title={activeDot.label}>
            <TooltipValue value={formatValue(activeDot.value)} />
            {activeDot.detail && <span className="block" style={{ color: COLORS.inkMuted }}>{activeDot.detail}</span>}
          </ChartTooltip>
        )}
        <span id={helpId} className="sr-only">Press Tab to move from one to the next, Escape to close its details.</span>
      </div>
    </ChartFrame>
  );
}
