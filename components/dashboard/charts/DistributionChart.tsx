"use client";

/**
 * components/dashboard/charts/DistributionChart.tsx
 *
 * Where a handful of values sit along one axis: one dot per item (stacked
 * when they would overlap) with reference lines drawn through them, such as
 * this property's own figure and the median. Every dot is a real item and
 * can be hovered or focused for its details -- nothing is binned or smoothed.
 */

import { useState } from "react";
import { linearScale, niceTicks, paddedDomain, stackLevels } from "../../../lib/chartScale";
import { COLORS, FONT_FAMILY } from "../theme";
import { AXIS_TEXT, ChartTooltip, useElementWidth } from "./shared";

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
  dotColor?: string;
}

const DOT_RADIUS = 6;
const DOT_PITCH = DOT_RADIUS * 2 + 2;
const MARKER_LABEL_ROW = 16;
const MARGIN = { right: 16, bottom: 26, left: 16 };
const AXIS_GAP = 12;
const DOMAIN_PADDING = 0.12;
const PX_PER_TICK = 90;
const STAGGER_MS = 45;

export default function DistributionChart({ dots, markers, metric, formatValue, formatTick = formatValue, dotColor = COLORS.moss }: DistributionChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [activeId, setActiveId] = useState<string | null>(null);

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
  const ticks = niceTicks(domain[0], domain[1], Math.max(2, Math.floor((innerRight - MARGIN.left) / PX_PER_TICK)));
  const yFor = (level: number) => baseline - DOT_RADIUS - level * DOT_PITCH;

  const activeIndex = dots.findIndex((d) => d.id === activeId);
  const activeDot = activeIndex >= 0 ? dots[activeIndex] : null;
  const summary = `${metric} for ${dots.length} item${dots.length === 1 ? "" : "s"}. ${markers.map((m) => `${m.label}: ${formatValue(m.value)}`).join(". ")}`;

  return (
    <div ref={ref} className="relative w-full" style={{ height }} role="group" aria-label={summary}>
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
            return (
              <g key={marker.key} className="ws-fade">
                <line x1={x} x2={x} y1={labelY + 5} y2={axisY} stroke={marker.color} strokeWidth="1.25" strokeDasharray={marker.dashed ? "3 3" : undefined} />
                <text x={isRightHalf ? x - 6 : x + 6} y={labelY} textAnchor={isRightHalf ? "end" : "start"} fontSize="10.5" fontFamily={FONT_FAMILY.body} fill={marker.color}>
                  {marker.label} · {formatValue(marker.value)}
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
                style={{ animationDelay: `${i * STAGGER_MS}ms`, cursor: "pointer", outline: "none", transition: "fill-opacity 150ms ease" }}
                tabIndex={0}
                role="img"
                aria-label={`${dot.label}: ${formatValue(dot.value)}${dot.detail ? `, ${dot.detail}` : ""}`}
                onPointerEnter={() => setActiveId(dot.id)}
                onPointerLeave={() => setActiveId(null)}
                onFocus={() => setActiveId(dot.id)}
                onBlur={() => setActiveId(null)}
              />
            );
          })}
        </svg>
      )}
      {width > 0 && activeDot && (
        <ChartTooltip x={xs[activeIndex]} y={yFor(levels[activeIndex]) - DOT_RADIUS} chartWidth={width} title={activeDot.label}>
          <span className="block text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono }}>{formatValue(activeDot.value)}</span>
          {activeDot.detail && <span className="block text-[10.5px]" style={{ color: COLORS.inkMuted }}>{activeDot.detail}</span>}
        </ChartTooltip>
      )}
    </div>
  );
}
