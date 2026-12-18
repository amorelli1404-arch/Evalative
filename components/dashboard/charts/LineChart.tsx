"use client";

/**
 * components/dashboard/charts/LineChart.tsx
 *
 * One or more series over a shared x axis: round-numbered gridlines, lines
 * that draw in, the latest points marked, and a crosshair with the exact
 * values under the pointer (or the arrow keys). It draws only the points it
 * is given -- no smoothing, no interpolation, no projection past the end.
 */

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { labelIndexes, linearScale, nearestIndex, niceTicks, paddedDomain } from "../../../lib/chartScale";
import { COLORS, FONT_FAMILY } from "../theme";
import { AXIS_TEXT, ChartTooltip, useElementWidth } from "./shared";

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
}

const MARGIN = { top: 14, right: 18, bottom: 28, left: 54 };
const NARROW_CHART_PX = 480;
const PX_PER_X_LABEL = 80;
const MAX_X_LABELS = 7;
const Y_TICK_TARGET = 4;
const DOMAIN_PADDING = 0.12;

export default function LineChart({ labels, series, metric, formatValue, formatTick = formatValue, hasZeroLine = false, hasAreaFill = false }: LineChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const count = labels.length;
  if (count === 0 || series.length === 0) return null;

  const height = width > 0 && width < NARROW_CHART_PX ? 200 : 250;
  const innerRight = Math.max(MARGIN.left + 1, width - MARGIN.right);
  const innerBottom = height - MARGIN.bottom;
  const last = count - 1;

  const allValues = series.flatMap((s) => s.values);
  const domain = paddedDomain(hasZeroLine ? [...allValues, 0] : allValues, DOMAIN_PADDING);
  const xFor = linearScale([0, Math.max(1, last)], [MARGIN.left, innerRight]);
  const yFor = linearScale(domain, [innerBottom, MARGIN.top]);
  const xs = labels.map((_, i) => xFor(i));
  const ticks = niceTicks(domain[0], domain[1], Y_TICK_TARGET);
  const xLabels = labelIndexes(count, Math.min(MAX_X_LABELS, Math.max(2, Math.floor((innerRight - MARGIN.left) / PX_PER_X_LABEL))));
  const pathFor = (values: number[]) => values.map((v, i) => `${i === 0 ? "M" : "L"}${xs[i].toFixed(1)} ${yFor(v).toFixed(1)}`).join(" ");

  const primary = series[0];
  const area = hasAreaFill && count > 1 ? `${pathFor(primary.values)} L${xs[last].toFixed(1)} ${innerBottom} L${xs[0].toFixed(1)} ${innerBottom} Z` : "";
  const isSingle = series.length === 1;
  const seriesSummary = series
    .map((s) => `${s.label}: ${formatValue(s.values[0])} at ${labels[0]}, ${formatValue(s.values[last])} at ${labels[last]}`)
    .join(". ");
  // A single series is already named after the metric; saying it twice helps nobody.
  const summary = `${isSingle ? "" : `${metric}. `}${seriesSummary}, over ${count} points.`;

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

  const marked = active ?? last;
  const tooltipY = active !== null ? Math.min(...series.map((s) => yFor(s.values[active]))) : 0;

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
        <svg width={width} height={height} aria-hidden="true" className="block">
          {ticks.map((tick) => {
            const isZero = hasZeroLine && tick === 0;
            return (
              <g key={tick}>
                <line x1={MARGIN.left} x2={innerRight} y1={yFor(tick)} y2={yFor(tick)} stroke={isZero ? COLORS.inkFaint : COLORS.hairline} strokeWidth="1" />
                <text x={MARGIN.left - 10} y={yFor(tick) + 3.5} textAnchor="end" {...AXIS_TEXT} fill={isZero ? COLORS.ink : AXIS_TEXT.fill}>
                  {formatTick(tick)}
                </text>
              </g>
            );
          })}
          {xLabels.map((i) => (
            <text key={i} x={xs[i]} y={height - 8} textAnchor={i === last ? "end" : i === 0 ? "start" : "middle"} {...AXIS_TEXT}>
              {labels[i]}
            </text>
          ))}
          {area && <path d={area} fill={primary.color} fillOpacity="0.07" className="ws-fade" />}
          {active !== null && <line x1={xs[active]} x2={xs[active]} y1={MARGIN.top} y2={innerBottom} stroke={COLORS.lineStrong} strokeWidth="1" />}
          {series.map((s) => (
            <path
              key={s.key}
              d={pathFor(s.values)}
              fill="none"
              stroke={s.color}
              strokeWidth={s.dashed ? 1.5 : 2}
              strokeDasharray={s.dashed ? "0.012 0.012" : undefined}
              strokeLinejoin="round"
              strokeLinecap={s.dashed ? "butt" : "round"}
              pathLength={1}
              className={s.dashed ? "ws-fade" : "ws-draw"}
            />
          ))}
          {series.map((s) => (
            <circle key={s.key} cx={xs[marked]} cy={yFor(s.values[marked])} r={active === null ? 4 : 4.5} fill={s.color} stroke={COLORS.canvas} strokeWidth="2" className={active === null ? "ws-fade" : undefined} />
          ))}
        </svg>
      )}
      {width > 0 && active !== null && (
        <ChartTooltip x={xs[active]} y={tooltipY} chartWidth={width} title={labels[active]} isWide={!isSingle}>
          {isSingle ? (
            <>
              <span className="block text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono }}>{formatValue(primary.values[active])}</span>
              <span className="block text-[10.5px]" style={{ color: COLORS.inkMuted }}>{metric}</span>
            </>
          ) : (
            series.map((s) => (
              <span key={s.key} className="flex items-baseline justify-between gap-4 whitespace-nowrap">
                <span className="flex items-center gap-1.5 text-[10.5px]" style={{ color: COLORS.inkMuted }}>
                  <span aria-hidden="true" className="inline-block" style={{ width: 8, height: 2, backgroundColor: s.color }} />
                  {s.label}
                </span>
                <span className="tabular-nums" style={{ fontFamily: FONT_FAMILY.mono }}>{formatValue(s.values[active])}</span>
              </span>
            ))
          )}
        </ChartTooltip>
      )}
      <span className="sr-only" aria-live="polite">
        {active !== null ? `${labels[active]}: ${series.map((s) => `${s.label} ${formatValue(s.values[active])}`).join(", ")}` : ""}
      </span>
    </div>
  );
}
