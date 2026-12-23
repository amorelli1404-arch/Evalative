"use client";

/**
 * components/dashboard/charts/linePlot.tsx
 *
 * The drawn parts of LineChart, back to front: the part below zero, the grid
 * and its labels, the guide, then the lines with their points. Everything here
 * is decoration for the eye; LineChart says the same in words.
 */

import { useRef } from "react";
import { clearerBottomCorner, linePath, type PlotLine } from "../../../lib/chartPlot";
import { COLORS, TINT, alpha } from "../theme";
import styles from "./charts.module.css";
import type { LineSeries } from "./LineChart";
import { AXIS_TEXT } from "./shared";
import { useGlidingLines } from "./useGlidingLines";

/** Where the plot sits inside the chart, in pixels, and how a value maps onto it. */
export interface PlotArea {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  yFor: (value: number) => number;
}

const LAST_POINT_RADIUS = 4;
const RECORDED_POINT_RADIUS = 2.5;
const PRIMARY_STROKE = 2;
const OTHER_STROKE = 1.5;
const DASH = "5 4";
const TIME_TICK_PX = 4;
const BELOW_ZERO_OPACITY = 0.08;
/** Shorter than this, the band is told apart by the zero line and the minus signs alone. */
const MIN_LABELLED_BAND_PX = 26;
/** Up to this many recorded values, each one is marked, so the straight lines between them are not read as data. */
const MAX_MARKED_POINTS = 14;

/** The part of the plot where the figures are below zero, tinted and named. */
export function BelowZero({ area, lines }: { area: PlotArea; lines: PlotLine[] }) {
  const zeroY = area.yFor(0);
  const bandHeight = area.bottom - zeroY;
  if (bandHeight <= 0) return null;
  const isRight = clearerBottomCorner(lines) === "right";
  return (
    <g>
      <rect x={area.left} y={zeroY} width={area.right - area.left} height={bandHeight} fill={alpha(COLORS.clay, BELOW_ZERO_OPACITY)} />
      {bandHeight >= MIN_LABELLED_BAND_PX && (
        <text x={isRight ? area.right - 8 : area.left + 8} y={area.bottom - 8} textAnchor={isRight ? "end" : "start"} {...AXIS_TEXT} fill={COLORS.clay}>
          Below zero
        </text>
      )}
    </g>
  );
}

export function ValueGrid({ area, ticks, hasZeroLine, formatTick }: { area: PlotArea; ticks: number[]; hasZeroLine: boolean; formatTick: (value: number) => string }) {
  return (
    <>
      {ticks.map((tick) => {
        const isZero = hasZeroLine && tick === 0;
        return (
          <g key={tick} className={styles.tick} style={{ transform: `translateY(${area.yFor(tick).toFixed(1)}px)` }}>
            <line className={isZero ? styles.zero : styles.grid} x1={area.left} x2={area.right} y1={0} y2={0} stroke={isZero ? COLORS.inkMuted : COLORS.hairline} strokeWidth={isZero ? 1.5 : 1} />
            <text x={area.left - 10} y={4.5} textAnchor="end" {...AXIS_TEXT} fill={isZero ? COLORS.ink : AXIS_TEXT.fill} fontWeight={isZero ? 600 : 400}>
              {formatTick(tick)}
            </text>
          </g>
        );
      })}
    </>
  );
}

export function TimeAxis({ area, labels, xs, shown }: { area: PlotArea; labels: string[]; xs: number[]; shown: number[] }) {
  const last = labels.length - 1;
  return (
    <>
      {shown.map((i) => (
        <g key={i}>
          <line x1={xs[i]} x2={xs[i]} y1={area.bottom} y2={area.bottom + TIME_TICK_PX} stroke={COLORS.lineStrong} strokeWidth="1" />
          <text x={i === last ? area.right : i === 0 ? area.left : xs[i]} y={area.height - 6} textAnchor={i === last ? "end" : i === 0 ? "start" : "middle"} {...AXIS_TEXT}>
            {labels[i]}
          </text>
        </g>
      ))}
    </>
  );
}

interface PlotLinesProps {
  area: PlotArea;
  series: LineSeries[];
  lines: PlotLine[];
  xs: number[];
  /** The point being read, or null when none is. */
  active: number | null;
  hasAreaFill: boolean;
  isProjected: boolean;
}

/** The lines themselves. They travel to new figures; the points they carry travel with them. */
export function PlotLines({ area, series, lines, xs, active, hasAreaFill, isProjected }: PlotLinesProps) {
  const areaRef = useRef<SVGPathElement>(null);
  const lineRefs = useRef<(SVGPathElement | null)[]>([]);
  const pointRefs = useRef<(SVGCircleElement | null)[]>([]);
  const markRefs = useRef<(SVGCircleElement | null)[]>([]);
  const span = area.bottom - area.top;
  const last = xs.length - 1;
  const marked = active ?? last;
  const place = (drawn: PlotLine[]) => drawn.map((line) => line.heights.map((height) => area.bottom - height * span));
  const areaPath = (line: number[]) => `${linePath(xs, line)} L${xs[last].toFixed(1)} ${area.bottom} L${xs[0].toFixed(1)} ${area.bottom} Z`;
  const draw = (drawn: PlotLine[]) => {
    const moved = place(drawn);
    areaRef.current?.setAttribute("d", areaPath(moved[0]));
    pointRefs.current.forEach((point, i) => point?.setAttribute("cy", String(moved[0][i])));
    moved.forEach((line, i) => {
      lineRefs.current[i]?.setAttribute("d", linePath(xs, line));
      markRefs.current[i]?.setAttribute("cy", String(line[marked]));
    });
  };
  const ys = place(useGlidingLines(lines, draw));
  const hasRecordedPoints = !isProjected && series.length === 1 && xs.length <= MAX_MARKED_POINTS;
  return (
    <svg width={area.width} height={area.height} viewBox={`0 0 ${area.width} ${area.height}`} aria-hidden="true" className={`${styles.layer} ${isProjected ? styles.appear : styles.trace}`}>
      {hasAreaFill && last > 0 && (
        <path ref={areaRef} d={areaPath(ys[0])} fill={series[0].color} fillOpacity={TINT.areaFill} />
      )}
      {series.map((item, i) => (
        <path
          key={item.key}
          ref={(node) => { lineRefs.current[i] = node; }}
          d={linePath(xs, ys[i])}
          fill="none"
          stroke={item.color}
          strokeWidth={item.dashed ? OTHER_STROKE : PRIMARY_STROKE}
          strokeDasharray={item.dashed ? DASH : undefined}
          strokeLinejoin="round"
          strokeLinecap={item.dashed ? "butt" : "round"}
        />
      ))}
      {hasRecordedPoints && ys[0].map((y, i) => <circle key={i} ref={(node) => { pointRefs.current[i] = node; }} cx={xs[i]} cy={y} r={RECORDED_POINT_RADIUS} fill={series[0].color} />)}
      {series.map((item, i) => (
        <circle key={item.key} ref={(node) => { markRefs.current[i] = node; }} cx={xs[marked]} cy={ys[i][marked]} r={active === null ? LAST_POINT_RADIUS : LAST_POINT_RADIUS + 0.5} fill={item.color} stroke={COLORS.paper} strokeWidth="2" />
      ))}
    </svg>
  );
}
