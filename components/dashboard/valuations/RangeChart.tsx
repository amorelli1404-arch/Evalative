"use client";

/**
 * components/dashboard/valuations/RangeChart.tsx
 *
 * Prices on one scale beside the value range: a row for each home or list
 * price, the band from the lowest to the highest adjusted sale behind them,
 * and a line at the midpoint. Every figure is also written out in its row,
 * so the picture is never the only place to read it.
 */

import { linearScale, niceTicks, paddedDomain } from "../../../lib/chartScale";
import type { ValueRange } from "../../../lib/valuationRange";
import { COLORS, TYPE, alpha } from "../theme";
import { formatCompactCurrency, formatCurrency } from "../ui";

export interface ChartRow {
  id: string;
  label: string;
  value: number;
  /** The price before adjustments, where it was another one. */
  before?: number;
  /** A few words after the figure. */
  detail?: string;
}

const PAD = 0.12;
const TICKS = 4;
const TRACK_HEIGHT = 28;
const DOT = 12;
const BAND = alpha(COLORS.ink, 0.2);
const GRID = "grid gap-x-5 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]";

const at = (percent: number) => `${percent.toFixed(2)}%`;

function Dot({ percent, isBefore = false }: { percent: number; isBefore?: boolean }) {
  return (
    <span
      className="absolute top-1/2 rounded-full"
      style={{ left: at(percent), width: DOT, height: DOT, transform: "translate(-50%, -50%)", backgroundColor: isBefore ? COLORS.paper : COLORS.accent, border: `2px solid ${isBefore ? COLORS.inkMuted : COLORS.accent}`, boxShadow: `0 0 0 2px ${COLORS.paper}` }}
    />
  );
}

function Key({ hasBefore, dotLabel }: { hasBefore: boolean; dotLabel: string }) {
  const item = "inline-flex items-center gap-2";
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
      <li className={item}><span aria-hidden="true" className="rounded-full" style={{ width: DOT, height: DOT, backgroundColor: COLORS.accent }} />{dotLabel}</li>
      {hasBefore && <li className={item}><span aria-hidden="true" className="rounded-full" style={{ width: DOT, height: DOT, border: `2px solid ${COLORS.inkMuted}` }} />Sold for</li>}
      <li className={item}><span aria-hidden="true" style={{ width: 20, height: DOT, backgroundColor: BAND }} />Value range</li>
      <li className={item}><span aria-hidden="true" style={{ width: 2, height: 16, backgroundColor: COLORS.ink }} />Midpoint</li>
    </ul>
  );
}

export default function RangeChart({ range, rows, label, dotLabel }: { range: ValueRange; rows: readonly ChartRow[]; label: string; dotLabel: string }) {
  const domain = paddedDomain([range.low, range.high, ...rows.flatMap(({ value, before }) => (before === undefined ? [value] : [value, before]))], PAD);
  const scale = linearScale(domain, [0, 100]);
  const ticks = niceTicks(domain[0], domain[1], TICKS);
  const hasBefore = rows.some(({ before }) => before !== undefined);
  return (
    <figure className="flex flex-col gap-3" aria-label={label}>
      <Key hasBefore={hasBefore} dotLabel={dotLabel} />
      <ul>
        {rows.map(({ id, label: name, value, before, detail }) => (
          <li key={id} className={`${GRID} gap-y-1 items-center py-2`} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <div className="min-w-0 flex sm:block items-baseline justify-between gap-3">
              <span className="block min-w-0 break-words" style={{ ...TYPE.body, lineHeight: 1.35, color: COLORS.ink }}>{name}</span>
              <span className="block shrink-0 tabular-nums" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
                <span style={{ fontWeight: 600, color: COLORS.ink }}>{formatCurrency(value)}</span>{detail && `, ${detail}`}
              </span>
            </div>
            <div aria-hidden="true" className="relative" style={{ height: TRACK_HEIGHT }}>
              <span className="absolute inset-y-0" style={{ left: at(scale(range.low)), width: at(scale(range.high) - scale(range.low)), backgroundColor: BAND }} />
              <span className="absolute inset-y-0" style={{ left: at(scale(range.midpoint)), width: 2, marginLeft: -1, backgroundColor: COLORS.ink }} />
              {before !== undefined && (
                <>
                  <span className="absolute top-1/2" style={{ left: at(Math.min(scale(before), scale(value))), width: at(Math.abs(scale(value) - scale(before))), height: 2, marginTop: -1, backgroundColor: COLORS.inkMuted }} />
                  <Dot percent={scale(before)} isBefore />
                </>
              )}
              <Dot percent={scale(value)} />
            </div>
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className={GRID} style={{ borderTop: `1px solid ${COLORS.lineStrong}` }}>
        <span className="hidden sm:block" />
        <div className="relative" style={{ height: 28 }}>
          {ticks.map((tick) => (
            <span key={tick} className="absolute top-1 whitespace-nowrap tabular-nums" style={{ ...TYPE.caption, left: at(scale(tick)), transform: `translateX(${scale(tick) < 8 ? "0" : scale(tick) > 92 ? "-100%" : "-50%"})`, color: COLORS.inkMuted }}>{formatCompactCurrency(tick)}</span>
          ))}
        </div>
      </div>
    </figure>
  );
}
