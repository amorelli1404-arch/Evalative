"use client";

/**
 * components/dashboard/charts/LineChart.tsx
 *
 * One or more series over a shared x axis: round-numbered gridlines, lines
 * that draw in, the latest points marked, and a crosshair with the exact
 * values under the pointer (or the arrow keys, or a tap). It draws only the
 * points it is given -- no smoothing, no interpolation, no projection past
 * the end. Interaction, tooltip and frame come from ./shared.
 */

import { useState, type PointerEvent } from "react";
import { labelIndexes, linearScale, nearestIndex, niceTicks, paddedDomain, toggleHiddenSeries } from "../../../lib/chartScale";
import { COLORS, TINT } from "../theme";
import { AXIS_TEXT, ChartFrame, ChartTooltip, SeriesToggle, TooltipValue, useActiveMark, useElementWidth } from "./shared";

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
  /** Drawn from demonstration data: the chart carries a "Demo data" label. */
  isDemo?: boolean;
  /** Turns the legend into switches so a series can be hidden and the axis rescales. Needs two or more series. */
  hasSeriesToggle?: boolean;
  /** Series that cannot be switched off (e.g. the base case). */
  lockedSeriesKeys?: string[];
}

const MARGIN = { top: 14, right: 18, bottom: 32, left: 64 };
const NARROW_CHART_PX = 480;
const PX_PER_X_LABEL = 96;
const MAX_X_LABELS = 7;
const Y_TICK_TARGET = 4;
const DOMAIN_PADDING = 0.12;

export default function LineChart({
  labels, series: allSeries, metric, formatValue, formatTick = formatValue, hasZeroLine = false, hasAreaFill = false,
  axisCaption = metric, isDemo = false, hasSeriesToggle = false, lockedSeriesKeys = [],
}: LineChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hidden, setHidden] = useState<string[]>([]);
  const count = labels.length;
  const mark = useActiveMark<number>(ref, labels.map((_, i) => i));

  const allKeys = allSeries.map((s) => s.key);
  const canToggle = hasSeriesToggle && allSeries.length > 1;
  const shown = canToggle ? allSeries.filter((s) => hidden.indexOf(s.key) === -1) : allSeries;
  // If the caller swaps its series so that every remaining one was hidden, show them all rather than nothing.
  const series = shown.length > 0 ? shown : allSeries;
  if (count === 0 || series.length === 0) return null;
  // The active point can outlive its data for a render when the series shrink.
  const active = mark.active !== null && mark.active < count ? mark.active : null;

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

  const indexUnder = (event: PointerEvent<HTMLDivElement>) => nearestIndex(xs, event.clientX - event.currentTarget.getBoundingClientRect().left);

  const marked = active ?? last;
  const tooltipY = active !== null ? Math.min(...series.map((s) => yFor(s.values[active]))) : 0;
  const legend = canToggle ? (
    <SeriesToggle
      items={allSeries.map((s) => ({ key: s.key, label: s.label, color: s.color, isDashed: s.dashed, isLocked: lockedSeriesKeys.indexOf(s.key) !== -1 }))}
      hidden={hidden}
      onToggle={(key) => setHidden((current) => toggleHiddenSeries(current, key, allKeys, lockedSeriesKeys))}
    />
  ) : undefined;

  return (
    <ChartFrame caption={axisCaption} isDemo={isDemo} legend={legend}>
    <div
      ref={ref}
      className="relative w-full select-none"
      style={{ height, touchAction: "pan-y" }}
      tabIndex={0}
      role="group"
      aria-label={`${isDemo ? "Demo data. " : ""}${summary} Use the left and right arrow keys to read each point, Home and End for the first and last, Escape to close.`}
      {...mark.containerProps}
      onPointerMove={(event) => mark.scrub(indexUnder(event), event.pointerType)}
      onPointerDown={(event) => mark.press(indexUnder(event), event.pointerType)}
      onBlur={mark.clear}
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
          {area && <path d={area} fill={primary.color} fillOpacity={TINT.areaFill} className="ws-fade" />}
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
            <circle key={s.key} cx={xs[marked]} cy={yFor(s.values[marked])} r={active === null ? 4 : 4.5} fill={s.color} stroke={COLORS.canvas} strokeWidth="2" className={active === null ? "ws-in-fade" : undefined} style={active === null ? { animationDelay: "var(--ws-draw)" } : undefined} />
          ))}
        </svg>
      )}
      {width > 0 && active !== null && (
        <ChartTooltip
          x={xs[active]}
          y={tooltipY}
          chartWidth={width}
          title={labels[active]}
          isWide={!isSingle}
          rows={isSingle ? undefined : series.map((s) => ({ key: s.key, label: s.label, color: s.color, value: formatValue(s.values[active]) }))}
        >
          {isSingle && (
            <>
              <TooltipValue value={formatValue(primary.values[active])} />
              <span className="block text-[13px]" style={{ color: COLORS.inkMuted }}>{metric}</span>
            </>
          )}
        </ChartTooltip>
      )}
      <span className="sr-only" aria-live="polite">
        {active !== null ? `${labels[active]}: ${series.map((s) => `${s.label} ${formatValue(s.values[active])}`).join(", ")}` : ""}
      </span>
    </div>
    </ChartFrame>
  );
}
