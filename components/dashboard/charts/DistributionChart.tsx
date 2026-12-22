"use client";

/**
 * components/dashboard/charts/DistributionChart.tsx
 *
 * Where a handful of values sit along one axis: one dot per item (stacked
 * when they would overlap) with reference lines drawn through them, such as
 * this property's own figure and the median. Every dot is a real item and
 * can be hovered, focused or tapped for its details -- nothing is binned or
 * smoothed. Interaction, tooltip and frame come from ./shared.
 */

import { linearScale, niceTicks, paddedDomain, snapTicks, stackLevels } from "../../../lib/chartScale";
import { COLORS, FONT_FAMILY } from "../theme";
import { AXIS_TEXT, ChartFrame, ChartTooltip, MARK_TRANSITION, TooltipValue, useActiveMark, useElementWidth } from "./shared";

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
  /** Drawn from demonstration data: the chart carries a "Demo data" label. */
  isDemo?: boolean;
}

const DOT_RADIUS = 6;
const DOT_PITCH = DOT_RADIUS * 2 + 2;
const MARKER_LABEL_ROW = 16;
const MARGIN = { right: 16, bottom: 26, left: 16 };
const AXIS_GAP = 12;
const DOMAIN_PADDING = 0.12;
const PX_PER_TICK = 90;
/** Average width of a character in a marker label, on the wide side. */
const LABEL_CHAR_PX = 7;
const STAGGER_MS = 45;

export default function DistributionChart({
  dots, markers, metric, formatValue, formatTick = formatValue, dotColor = COLORS.moss, axisCaption = metric, isDemo = false, tickStep,
}: DistributionChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  // Each dot is its own tab stop, so no arrow-key order is passed: Tab moves between dots.
  const mark = useActiveMark<string>(ref);
  const activeId = mark.active;

  const innerRight = Math.max(MARGIN.left + 1, width - MARGIN.right);
  const domain = paddedDomain([...dots.map((d) => d.value), ...markers.map((m) => m.value)], DOMAIN_PADDING);
  const xFor = linearScale(domain, [MARGIN.left, innerRight]);
  const xs = dots.map((d) => xFor(d.value));
  const levels = stackLevels(xs, DOT_PITCH);
  const rows = Math.max(1, ...levels.map((level) => level + 1));

  const top = markers.length * MARKER_LABEL_ROW + 8;
  const baseline = top + rows * DOT_PITCH;
  const axisY = baseline + AXIS_GAP;
  const height = axisY + MARGIN.bottom;
  // The padding can reach below zero, where a price or a number of days means nothing.
  const isNonNegative = [...dots, ...markers].every((item) => item.value >= 0);
  const rawTicks = niceTicks(domain[0], domain[1], Math.max(2, Math.floor((innerRight - MARGIN.left) / PX_PER_TICK))).filter((tick) => tick >= 0 || !isNonNegative);
  // With a tickStep (e.g. whole dollars) a narrow domain cannot print the same rounded label twice.
  const ticks = tickStep ? snapTicks(rawTicks, tickStep, domain[0], domain[1]) : rawTicks;
  const yFor = (level: number) => baseline - DOT_RADIUS - level * DOT_PITCH;

  const activeIndex = dots.findIndex((d) => d.id === activeId);
  const activeDot = activeIndex >= 0 ? dots[activeIndex] : null;
  const summary = `${isDemo ? "Demo data. " : ""}${metric} for ${dots.length} item${dots.length === 1 ? "" : "s"}. ${markers.map((m) => `${m.label}: ${formatValue(m.value)}`).join(". ")}`;

  return (
    <ChartFrame caption={axisCaption} isDemo={isDemo}>
    <div ref={ref} className="relative w-full" style={{ height }} role="group" aria-label={summary} {...mark.containerProps}>
      {width > 0 && (
        <svg width={width} height={height} className="block" aria-hidden={dots.length === 0}>
          <line x1={MARGIN.left} x2={innerRight} y1={axisY} y2={axisY} stroke={COLORS.lineStrong} strokeWidth="1" />
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={xFor(tick)} x2={xFor(tick)} y1={axisY} y2={axisY + 4} stroke={COLORS.lineStrong} strokeWidth="1" />
              <text x={xFor(tick)} y={axisY + 17} textAnchor="middle" {...AXIS_TEXT}>{formatTick(tick)}</text>
            </g>
          ))}

          {markers.map((marker, i) => {
            const x = xFor(marker.value);
            const isRightHalf = x > (MARGIN.left + innerRight) / 2;
            const labelY = i * MARKER_LABEL_ROW + 11;
            const label = `${marker.label} \u00b7 ${formatValue(marker.value)}`;
            // Pulled inward where the chart is too narrow for the label beside its line.
            const labelWidth = Math.min(width, label.length * LABEL_CHAR_PX);
            const labelX = isRightHalf ? Math.max(x - 6, labelWidth) : Math.min(x + 6, width - labelWidth);
            return (
              <g key={marker.key} className="ws-fade">
                <line x1={x} x2={x} y1={labelY + 5} y2={axisY} stroke={marker.color} strokeWidth="1.25" strokeDasharray={marker.dashed ? "3 3" : undefined} />
                <text x={labelX} y={labelY} textAnchor={isRightHalf ? "end" : "start"} fontSize="13" fontFamily={FONT_FAMILY.body} fill={marker.color}>
                  {label}
                </text>
              </g>
            );
          })}

          {dots.map((dot, i) => {
            const isActive = dot.id === activeId;
            return (
              <circle
                key={dot.id}
                cx={xs[i]}
                cy={yFor(levels[i])}
                r={isActive ? DOT_RADIUS + 1.5 : DOT_RADIUS}
                fill={dotColor}
                fillOpacity={activeId === null || isActive ? 0.9 : 0.4}
                stroke={isActive ? COLORS.ink : COLORS.canvas}
                strokeWidth={isActive ? 1.5 : 1}
                className="ws-fade"
                style={{ animationDelay: `${i * STAGGER_MS}ms`, cursor: "pointer", outline: "none", transition: MARK_TRANSITION }}
                role="img"
                aria-label={`${dot.label}: ${formatValue(dot.value)}${dot.detail ? `, ${dot.detail}` : ""}`}
                {...mark.markProps(dot.id)}
              />
            );
          })}
        </svg>
      )}
      {width > 0 && activeDot && (
        <ChartTooltip x={xs[activeIndex]} y={yFor(levels[activeIndex]) - DOT_RADIUS} chartWidth={width} title={activeDot.label}>
          <TooltipValue value={formatValue(activeDot.value)} />
          {activeDot.detail && <span className="block text-[13px]" style={{ color: COLORS.inkMuted }}>{activeDot.detail}</span>}
        </ChartTooltip>
      )}
    </div>
    </ChartFrame>
  );
}
