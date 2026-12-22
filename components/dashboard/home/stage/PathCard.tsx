"use client";

/**
 * components/dashboard/home/stage/PathCard.tsx
 *
 * Where the home has been and ten years ahead, in one chart: automated
 * valuations seen in this browser as a solid line, then a dotted one worked
 * out from today's figures (lib/valuePath.ts) at a growth rate the reader
 * can move. Dotted always means it has not happened.
 */

import { useEffect, useState } from "react";
import { niceTicks } from "../../../../lib/chartScale";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "../../../../lib/premiumTypes";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import type { SeriesPoint } from "../../../../lib/marketHistory";
import { formatAsOf } from "../../../../lib/sourceMeta";
import { buildStagePath } from "../../../../lib/stagePath";
import { PATH_YEARS, projectValuePath } from "../../../../lib/valuePath";
import { readValuationHistory, valuationSeries } from "../../../../lib/valuationHistory";
import { useElementWidth } from "../../charts/shared";
import { handleRadioKeys, radioTabIndex } from "../../radioKeys";
import { COLORS, TYPE } from "../../theme";
import { TextAction, formatCompactCurrency, formatEstimate, formatSignedCurrency } from "../../ui";
import { factStore } from "../../usePropertyFacts";
import { Icon, type IconName } from "../../workspace/icons";
import { StageLabel } from "./StageLabel";

type PathTab = "value" | "equity" | "cash";
const TABS: readonly { key: PathTab; label: string; icon: IconName }[] = [
  { key: "value", label: "Value", icon: "home" },
  { key: "equity", label: "Equity", icon: "key" },
  { key: "cash", label: "Cash flow", icon: "cash" },
];
/** The slider's usual reach; a saved rate outside it stretches the end it passes. */
const GROWTH = { min: -5, max: 10, step: 0.1 } as const;
const HEIGHT = 148;
const INSET = { left: 46, right: 12, top: 10, bottom: 22 } as const;
const WAYPOINT_EVERY = 5;
/** The recorded part needs this much room for a date beside "Today". */
const DATE_LABEL_ROOM = 130;
const Y_TICKS = 3;

const NO_PAST: SeriesPoint[] = [];
const yearLabel = (year: number) => (year === 0 ? "today" : year === 1 ? "in 1 year" : `in ${year} years`);
const totalLabel = (year: number) => (year === 0 ? "nothing added up yet" : year === 1 ? "added up over 1 year" : `added up over ${year} years`);
const compact = (value: number) => `${value < 0 ? "\u2212" : ""}${formatCompactCurrency(Math.abs(value))}`;

interface ChartProps {
  past: SeriesPoint[];
  ahead: number[];
  year: number;
  onYear: (year: number) => void;
  valueText: string;
}

function PathChart({ past, ahead, year, onYear, valueText }: ChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [today] = useState(() => new Date());
  const box = { left: INSET.left, right: Math.max(INSET.left + 1, width - INSET.right), top: INSET.top, bottom: HEIGHT - INSET.bottom };
  const path = buildStagePath(past, ahead, today, box);
  const start = path.points[0];
  const mark = path.points[year];
  const last = path.points[path.points.length - 1];
  const text = { ...TYPE.source, fill: COLORS.inkMuted, letterSpacing: 0 };
  return (
    <div ref={ref} className="ws-scrub-frame relative mt-2" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg aria-hidden="true" width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} className="block">
          {niceTicks(path.domain[0], path.domain[1], Y_TICKS).map((tick) => (
            <g key={tick}>
              <line x1={box.left} x2={box.right} y1={path.yOf(tick)} y2={path.yOf(tick)} stroke={COLORS.lineStrong} strokeOpacity={0.55} />
              <text x={box.left - 8} y={path.yOf(tick) + 4} textAnchor="end" style={text}>{compact(tick)}</text>
            </g>
          ))}
          <path d={`${path.ahead} L${last.x.toFixed(1)} ${box.bottom} L${start.x.toFixed(1)} ${box.bottom} Z`} fill={COLORS.gold} fillOpacity={0.09} />
          <path d={path.ahead} fill="none" stroke={COLORS.goldLight} strokeWidth={2} strokeLinecap="round" strokeDasharray="0.5 6" className="ws-path-ahead ws-in-fade" />
          {path.recorded && <path d={path.recorded} fill="none" stroke={COLORS.ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="ws-path-recorded ws-draw" />}
          {path.points.map((point, index) => (index % WAYPOINT_EVERY === 0 ? <circle key={index} cx={point.x} cy={point.y} r={4} fill={COLORS.gold} /> : null))}
          <line x1={mark.x} x2={mark.x} y1={box.top} y2={box.bottom} stroke={COLORS.ink} strokeOpacity={0.35} />
          <circle cx={mark.x} cy={mark.y} r={6} fill={COLORS.ink} stroke={COLORS.gold} strokeWidth={3} />
          {path.recordedFrom && start.x - box.left >= DATE_LABEL_ROOM && <text x={box.left} y={HEIGHT - 5} style={text}>{formatAsOf(path.recordedFrom)}</text>}
          <text x={start.x} y={HEIGHT - 5} textAnchor={path.recorded ? "middle" : "start"} style={text}>Today</text>
          {path.points.map((point, index) => (index > 0 && index % WAYPOINT_EVERY === 0 ? <text key={index} x={point.x} y={HEIGHT - 5} textAnchor={index === path.points.length - 1 ? "end" : "middle"} style={text}>Year {index}</text> : null))}
        </svg>
      )}
      {/* The chart is read with a slider laid over the years ahead, so touch, mouse and keyboard all work. */}
      <input type="range" min={0} max={ahead.length - 1} step={1} value={year} onChange={(event) => onYear(Number(event.target.value))} aria-label="Year on the chart" aria-valuetext={valueText} className="ws-scrub no-print" style={{ left: start.x, width: Math.max(0, last.x - start.x) }} />
    </div>
  );
}

interface PathCardProps {
  record: PropertyRecord;
  /** The home's own assumptions; null when they are not loaded, and the model's starting ones stand in. */
  assumptions: PropertyAssumptions | null;
  onAddFigures: () => void;
}

export default function PathCard({ record, assumptions, onAddFigures }: PathCardProps) {
  const basis = assumptions ?? DEFAULT_ASSUMPTIONS;
  const [chosen, setChosen] = useState<PathTab>("value");
  const [year, setYear] = useState(PATH_YEARS);
  const [growth, setGrowth] = useState(basis.annualAppreciationPercent);
  const [past, setPast] = useState<SeriesPoint[]>(NO_PAST);
  useEffect(() => setGrowth(basis.annualAppreciationPercent), [basis.annualAppreciationPercent]);
  useEffect(() => setPast(valuationSeries(readValuationHistory(factStore), record.id)), [record.id, record.value]);

  const { value } = record;
  const cardProps = { "aria-labelledby": "path-title", className: "ws-glass ws-stage-card ws-stage-path ws-in-up", style: { animationDelay: "var(--ws-base)" } } as const;
  if (value === null) {
    return (
      <section {...cardProps}>
        <StageLabel id="path-title">Ten years ahead</StageLabel>
        <p className="mt-3 max-w-md" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{record.status === "own" ? "Add a price for this home and its value, equity and cash flow are drawn here." : "Drawn here once this home has a value."}</p>
        {record.status === "own" && <p className="no-print mt-2"><TextAction onClick={onAddFigures}>Add your figures</TextAction></p>}
      </section>
    );
  }

  const path = projectValuePath({ value, equity: record.equity, monthlyCashFlow: record.monthlyCashFlow, growthPercent: growth, interestRatePercent: basis.interestRatePercent, loanTermYears: basis.loanTermYears });
  const series: Record<PathTab, number[] | null> = { value: path.value, equity: path.equity, cash: path.cashFlow };
  const active = series[chosen] === null ? "value" : chosen;
  const ahead = series[active] ?? path.value;
  const shown = ahead[year];
  const shownText = active !== "cash" ? formatEstimate(shown) : shown === 0 ? "$0" : formatSignedCurrency(shown);
  const when = active === "cash" ? totalLabel(year) : yearLabel(year);
  const hasPast = active === "value" && past.length > 1;
  const terms = `${basis.loanTermYears} years from today at ${basis.interestRatePercent.toFixed(2)}%${assumptions === null ? " (the model\u2019s starting terms, not your loan)" : ""}`;
  const note = {
    value: `Dotted: today's value growing ${growth.toFixed(1)}% a year. An illustration, not a forecast.${hasPast ? ` Solid: automated valuations seen in this browser since ${formatAsOf(past[0].date)}, on a wider time scale.` : ""}`,
    equity: `Dotted: the value growing ${growth.toFixed(1)}% a year, less what is owed, assuming it is paid off over ${terms}. An illustration, not a forecast.`,
    cash: "Dotted: this month's cash flow added up, with rent and costs held where they are today. An illustration, not a forecast.",
  }[active];

  return (
    <section {...cardProps}>
      <StageLabel
        id="path-title"
        action={(
          <p className="flex items-center gap-4" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
            {hasPast && <span className="flex items-center gap-1.5"><span aria-hidden="true" className="ws-print-mark w-4 h-[3px]" style={{ backgroundColor: COLORS.ink, borderRadius: 2 }} />Recorded</span>}
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="ws-print-dotted w-4" style={{ borderTop: `2px dotted ${COLORS.goldLight}` }} />Projected</span>
          </p>
        )}
      >
        Ten years ahead
      </StageLabel>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <p className="flex items-baseline gap-2">
          <span style={{ ...TYPE.figureLarge, color: active === "cash" && shown !== 0 ? (shown < 0 ? COLORS.clay : COLORS.moss) : COLORS.ink }}>{shownText}</span>
          <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{when}</span>
        </p>
        {active !== "cash" && (
          <label className="no-print flex items-center gap-2.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            Growth
            <input type="range" min={Math.min(GROWTH.min, basis.annualAppreciationPercent)} max={Math.max(GROWTH.max, basis.annualAppreciationPercent)} step={GROWTH.step} value={growth} onChange={(event) => setGrowth(Number(event.target.value))} aria-valuetext={`${growth.toFixed(1)}% a year`} className="ws-range w-[110px]" />
            <span className="w-10 text-right" style={{ ...TYPE.figure, fontWeight: 600, color: COLORS.ink }}>{growth.toFixed(1)}%</span>
          </label>
        )}
      </div>
      <PathChart key={active} past={active === "value" ? past : NO_PAST} ahead={ahead} year={year} onYear={setYear} valueText={`${shownText} ${when}`} />
      <div role="radiogroup" aria-label="What the chart shows" onKeyDown={handleRadioKeys} className="ws-stage-well no-print mt-3 grid grid-cols-3 gap-1 p-1">
        {TABS.map(({ key, label, icon }, index) => {
          const isOn = key === active;
          return (
            <button key={key} type="button" role="radio" aria-checked={isOn} disabled={series[key] === null} title={series[key] === null ? "Needs figures this home does not have yet" : undefined} tabIndex={radioTabIndex(isOn, index, true)} onClick={() => setChosen(key)} className="ws-stage-tab" style={{ ...TYPE.caption, fontWeight: isOn ? 650 : 500 }}>
              <Icon name={icon} size={14} />{label}
            </button>
          );
        })}
      </div>
      <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{note}</p>
    </section>
  );
}
