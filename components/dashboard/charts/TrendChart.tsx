"use client";

/**
 * components/dashboard/charts/TrendChart.tsx
 *
 * A single series over time: round-numbered gridlines, a line that draws
 * in, the latest point marked, and a crosshair with the exact value under
 * the pointer (or the arrow keys). It draws only the points it is given --
 * no smoothing, no interpolation between them, no projection past the end.
 */

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { labelIndexes, linearScale, nearestIndex, niceTicks, paddedDomain } from "../../../lib/chartScale";
import { COLORS, FONT_FAMILY } from "../theme";
import { AXIS_TEXT, ChartTooltip, useElementWidth } from "./shared";

export interface TrendPoint {
  label: string;
  value: number;
}

interface TrendChartProps {
  points: TrendPoint[];
  color: string;
  /** What the value is, for the tooltip and screen readers, e.g. "House price index". */
  metric: string;
  formatValue: (value: number) => string;
}

const MARGIN = { top: 14, right: 18, bottom: 28, left: 50 };
const NARROW_CHART_PX = 480;
const PX_PER_X_LABEL = 80;
const MAX_X_LABELS = 7;
const Y_TICK_TARGET = 4;
const DOMAIN_PADDING = 0.12;

export default function TrendChart({ points, color, metric, formatValue }: TrendChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  if (points.length === 0) return null;

  const height = width > 0 && width < NARROW_CHART_PX ? 190 : 240;
  const innerRight = Math.max(MARGIN.left + 1, width - MARGIN.right);
  const innerBottom = height - MARGIN.bottom;

  const values = points.map((p) => p.value);
  const domain = paddedDomain(values, DOMAIN_PADDING);
  const xFor = linearScale([0, Math.max(1, points.length - 1)], [MARGIN.left, innerRight]);
  const yFor = linearScale(domain, [innerBottom, MARGIN.top]);
  const xs = points.map((_, i) => xFor(i));
  const ticks = niceTicks(domain[0], domain[1], Y_TICK_TARGET);
  const xLabels = labelIndexes(points.length, Math.min(MAX_X_LABELS, Math.max(2, Math.floor((innerRight - MARGIN.left) / PX_PER_X_LABEL))));

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${xs[i].toFixed(1)} ${yFor(p.value).toFixed(1)}`).join(" ");
  const area = points.length > 1 ? `${line} L${xs[xs.length - 1].toFixed(1)} ${innerBottom} L${xs[0].toFixed(1)} ${innerBottom} Z` : "";
  const last = points.length - 1;
  const first = points[0];
  const latest = points[last];
  const summary = `${metric}: ${points.length} points from ${first.label} (${formatValue(first.value)}) to ${latest.label} (${formatValue(latest.value)}).`;

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    setActive(nearestIndex(xs, event.clientX - bounds.left));
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    setActive((current) => Math.min(last, Math.max(0, (current ?? (step === 1 ? -1 : last + 1)) + step)));
  };

  const activePoint = active !== null ? points[active] : null;

  return (
    <div
      ref={ref}
      className="relative w-full select-none"
      style={{ height, touchAction: "pan-y" }}
      tabIndex={0}
      role="group"
      aria-label={`${summary} Use the left and right arrow keys to read each point.`}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setActive(null)}
      onBlur={() => setActive(null)}
      onKeyDown={handleKeyDown}
    >
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-hidden="true" className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={innerRight} y1={yFor(tick)} y2={yFor(tick)} stroke={COLORS.hairline} strokeWidth="1" />
              <text x={MARGIN.left - 10} y={yFor(tick) + 3.5} textAnchor="end" {...AXIS_TEXT}>{formatValue(tick)}</text>
            </g>
          ))}
          {xLabels.map((i) => (
            <text key={i} x={xs[i]} y={height - 8} textAnchor={i === last ? "end" : "middle"} {...AXIS_TEXT}>
              {points[i].label}
            </text>
          ))}
          {area && <path d={area} fill={color} fillOpacity="0.07" className="ws-fade" />}
          <path d={line} fill="none" stroke={color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="ws-draw" />
          {active === null && (
            <circle cx={xs[last]} cy={yFor(latest.value)} r="4" fill={color} stroke={COLORS.canvas} strokeWidth="2" className="ws-fade" />
          )}
          {active !== null && activePoint && (
            <g>
              <line x1={xs[active]} x2={xs[active]} y1={MARGIN.top} y2={innerBottom} stroke={COLORS.lineStrong} strokeWidth="1" />
              <circle cx={xs[active]} cy={yFor(activePoint.value)} r="4.5" fill={color} stroke={COLORS.canvas} strokeWidth="2" />
            </g>
          )}
        </svg>
      )}
      {width > 0 && active !== null && activePoint && (
        <ChartTooltip x={xs[active]} y={yFor(activePoint.value)} chartWidth={width} title={activePoint.label}>
          <span className="block text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono }}>{formatValue(activePoint.value)}</span>
          <span className="block text-[10.5px]" style={{ color: COLORS.inkMuted }}>{metric}</span>
        </ChartTooltip>
      )}
      <span className="sr-only" aria-live="polite">
        {activePoint ? `${activePoint.label}: ${formatValue(activePoint.value)}` : ""}
      </span>
    </div>
  );
}
