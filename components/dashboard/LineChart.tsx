"use client";

/**
 * components/dashboard/LineChart.tsx
 *
 * One measure over time, for the few real (or labelled sample) histories the
 * workspace has. The line is drawn in SVG; everything one reads is HTML, so
 * the labels keep their size on a phone. The value of the last point stands
 * at the right of the line, clear of it; a pointer over the chart shows the
 * nearest point above the plot. The same figures are a table for screen readers.
 */

import { useState, type PointerEvent } from "react";
import { COLORS, FONT_FAMILY } from "./theme";

export interface ChartPoint {
  label: string;
  value: number;
}

const EDGE_PCT = 22;
const MAX_DOTS = 12;

function anchor(pct: number): string {
  if (pct < EDGE_PCT) return "translateX(-6px)";
  if (pct > 100 - EDGE_PCT) return "translateX(calc(-100% + 6px))";
  return "translateX(-50%)";
}

export default function LineChart({
  name, points, formatValue, surface = COLORS.paper,
}: { name: string; points: ChartPoint[]; formatValue: (v: number) => string; surface?: string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  if (points.length === 0) return null;

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const last = points.length - 1;
  const x = (i: number) => (last === 0 ? 50 : (i / last) * 100);
  const y = (v: number) => (max === min ? 50 : 100 - ((v - min) / (max - min)) * 100);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(2)} ${y(p.value).toFixed(2)}`).join("");
  const at = Math.min(hovered ?? last, last);
  const ticks = Array.from(new Set([0, Math.round(last / 2), last]));

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setHovered(Math.max(0, Math.min(last, Math.round(((e.clientX - box.left) / box.width) * last))));
  };

  return (
    <figure className="m-0" style={{ fontFamily: FONT_FAMILY.body }}>
      <div aria-hidden="true" className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 text-[13px] leading-none" style={{ color: COLORS.inkMuted }}>
        <div className="relative mt-12 h-32 text-right">
          {/* Gives the column its width; the two marks are placed on their lines. */}
          <span className="invisible">{formatValue(max)}</span>
          <span className="absolute right-0 top-0 -translate-y-1/2">{max === min ? null : formatValue(max)}</span>
          <span className="absolute bottom-0 right-0 translate-y-1/2">{max === min ? null : formatValue(min)}</span>
        </div>
        <div className="pr-1.5">
          <div className="relative mt-12 h-32" style={{ touchAction: "pan-y" }} onPointerMove={follow} onPointerLeave={() => setHovered(null)}>
            <div className="absolute inset-0" style={{ borderTop: `1px solid ${COLORS.hairline}`, borderBottom: `1px solid ${COLORS.hairline}` }} />
            <div className="absolute inset-y-0 w-px" style={{ left: `${x(at)}%`, backgroundColor: COLORS.lineStrong, opacity: hovered === null ? 0 : 1 }} />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
              <path d={path} fill="none" stroke={COLORS.gold} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {points.map((p, i) =>
              i === at || points.length <= MAX_DOTS ? (
                <span
                  key={`${p.label}-${i}`}
                  className="absolute rounded-full"
                  style={{
                    left: `${x(i)}%`,
                    top: `${y(p.value)}%`,
                    width: i === at ? 12 : 8,
                    height: i === at ? 12 : 8,
                    transform: "translate(-50%, -50%)",
                    backgroundColor: COLORS.gold,
                    boxShadow: `0 0 0 2px ${surface}`,
                  }}
                />
              ) : null,
            )}
            {hovered !== null && (
              <span className="absolute -top-9 whitespace-nowrap" style={{ left: `${x(at)}%`, transform: anchor(x(at)) }}>
                <strong className="text-[15px] font-semibold" style={{ color: COLORS.ink }}>{formatValue(points[at].value)}</strong>
                <span className="ml-1.5">{points[at].label}</span>
              </span>
            )}
          </div>
          <div className="relative mt-3 h-4">
            {ticks.map((i) => (
              <span key={i} className={`absolute whitespace-nowrap ${i === 0 || i === last ? "" : "max-sm:hidden"}`} style={{ left: `${x(i)}%`, transform: anchor(x(i)) }}>{points[i].label}</span>
            ))}
          </div>
        </div>
        <div className="relative mt-12 h-32 text-[15px] font-semibold" style={{ color: COLORS.ink }}>
          <span className="invisible">{formatValue(points[last].value)}</span>
          <span className="absolute left-0 -translate-y-1/2" style={{ top: `${y(points[last].value)}%` }}>{formatValue(points[last].value)}</span>
        </div>
      </div>
      <table className="sr-only">
        <caption>{name}</caption>
        <tbody>
          {points.map((p, i) => (
            <tr key={`${p.label}-${i}`}>
              <th scope="row">{p.label}</th>
              <td>{formatValue(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
