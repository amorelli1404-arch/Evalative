"use client";

/**
 * components/dashboard/home/stage/PathCard.tsx
 *
 * Where the home has been and ten years ahead, in one chart: automated
 * values seen in this browser as a solid line, then a dotted one worked
 * out from today's figures (lib/valuePath.ts) at a growth rate the reader
 * can move. Dotted always means it has not happened.
 */

import { useEffect, useState } from "react";
import { homeStatement } from "../../../../lib/homeStatement";
import { niceTicks } from "../../../../lib/chartScale";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "../../../../lib/premiumTypes";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import type { SeriesPoint } from "../../../../lib/marketHistory";
import { formatAsOf } from "../../../../lib/sourceMeta";
import { buildStagePath } from "../../../../lib/stagePath";
import { PATH_YEARS, projectValuePath } from "../../../../lib/valuePath";
import { readEnteredPrices, valueHistory } from "../../../../lib/monitoring";
import { readValuationHistory } from "../../../../lib/valuationHistory";
import { useElementWidth } from "../../charts/shared";
import FigureMark from "../../FigureMark";
import SlidingTabs from "../../SlidingTabs";
import { COLORS, TYPE } from "../../theme";
import { TextAction, formatCompactCurrency, formatCurrency, formatEstimate, formatSignedCurrency, rangeFill } from "../../ui";
import { factStore } from "../../usePropertyFacts";
import PathTable from "./PathTable";
import { StageLabel } from "./StageLabel";

type PathView = "chart" | "table";
const VIEWS = [{ key: "chart", label: "Chart" }, { key: "table", label: "Table" }] as const;
type PathTab = "value" | "equity" | "cash";
const TABS: readonly { key: PathTab; label: string }[] = [
  { key: "value", label: "Value" },
  { key: "equity", label: "Equity" },
  { key: "cash", label: "Money left" },
];
/** The slider's usual reach; a saved rate outside it stretches the end it passes. */
const GROWTH = { min: -5, max: 10, step: 0.1 } as const;
/** Above the plot is the name of what the axis measures, under it the years. */
const HEIGHT = 270;
const INSET = { left: 66, right: 12, top: 38, bottom: 34 } as const;
const AXIS_TITLE_Y = 14;
const WAYPOINT_EVERY = 5;
/** The recorded part needs this much room for a date beside "Today". */
const DATE_LABEL_ROOM = 170;
/** Less than this between two year labels and only the last is written. */
const YEAR_LABEL_ROOM = 105;
const Y_TICKS = 4;
/** What the figures up the side are. */
const AXIS_TITLE: Record<PathTab, string> = { value: "Home value", equity: "Your equity", cash: "Money left, added up" };

const NO_PAST: SeriesPoint[] = [];
const yearLabel = (year: number) => (year === 0 ? "today" : year === 1 ? "in 1 year" : `in ${year} years`);
const totalLabel = (year: number) => (year === 0 ? "nothing added up yet" : year === 1 ? "added up over 1 year" : `added up over ${year} years`);
const signedShare = (percent: number) => `${percent < 0 ? "\u2212" : ""}${Math.abs(percent)}%`;
const compact = (value: number) => `${value < 0 ? "\u2212" : ""}${formatCompactCurrency(Math.abs(value))}`;

interface ChartProps {
  title: string;
  past: SeriesPoint[];
  ahead: number[];
  year: number;
  onYear: (year: number) => void;
  valueText: string;
}

function PathChart({ title, past, ahead, year, onYear, valueText }: ChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [today] = useState(() => new Date());
  const box = { left: INSET.left, right: Math.max(INSET.left + 1, width - INSET.right), top: INSET.top, bottom: HEIGHT - INSET.bottom };
  const path = buildStagePath(past, ahead, today, box);
  const start = path.points[0];
  const mark = path.points[year];
  const last = path.points[path.points.length - 1];
  const text = { ...TYPE.body, fill: COLORS.ink, letterSpacing: 0 };
  return (
    <div ref={ref} className="ws-scrub-frame relative mt-4" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg aria-hidden="true" width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} className="block">
          <text x={0} y={AXIS_TITLE_Y} style={{ ...text, fill: COLORS.inkMuted }}>{title}</text>
          {niceTicks(path.domain[0], path.domain[1], Y_TICKS).map((tick) => (
            <g key={tick}>
              <line x1={box.left} x2={box.right} y1={path.yOf(tick)} y2={path.yOf(tick)} stroke={COLORS.lineStrong} />
              <text x={box.left - 8} y={path.yOf(tick) + 5} textAnchor="end" style={text}>{compact(tick)}</text>
            </g>
          ))}
          <path d={`${path.ahead} L${last.x.toFixed(1)} ${box.bottom} L${start.x.toFixed(1)} ${box.bottom} Z`} fill={COLORS.gold} fillOpacity={0.09} />
          <path d={path.ahead} fill="none" stroke={COLORS.goldLight} strokeWidth={3} strokeLinecap="round" strokeDasharray="0.5 7" className="ws-path-ahead ws-in-fade" />
          {path.recorded && <path d={path.recorded} fill="none" stroke={COLORS.ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="ws-path-recorded ws-draw" />}
          {path.points.map((point, index) => (index % WAYPOINT_EVERY === 0 ? <circle key={index} cx={point.x} cy={point.y} r={5} fill={COLORS.gold} /> : null))}
          <line x1={mark.x} x2={mark.x} y1={box.top} y2={box.bottom} stroke={COLORS.ink} strokeOpacity={0.6} />
          <circle cx={mark.x} cy={mark.y} r={7} fill={COLORS.ink} stroke={COLORS.gold} strokeWidth={3} />
          {path.recordedFrom && start.x - box.left >= DATE_LABEL_ROOM && <text x={box.left} y={HEIGHT - 5} style={text}>{formatAsOf(path.recordedFrom)}</text>}
          <text x={start.x} y={HEIGHT - 5} textAnchor={path.recorded ? "middle" : "start"} style={text}>Today</text>
          {path.points.map((point, index) => (index > 0 && index % WAYPOINT_EVERY === 0 && (index === path.points.length - 1 || last.x - point.x >= YEAR_LABEL_ROOM) ? <text key={index} x={point.x} y={HEIGHT - 5} textAnchor={index === path.points.length - 1 ? "end" : "middle"} style={text}>Year {index}</text> : null))}
        </svg>
      )}
      {/* The chart is read with a slider laid over the years ahead, so touch, mouse and keyboard all work. */}
      <input type="range" min={0} max={ahead.length - 1} step={1} value={year} onChange={(event) => onYear(Number(event.target.value))} aria-label="Year on the chart" aria-valuetext={valueText} className="ws-scrub no-print" style={{ left: start.x, width: Math.max(0, last.x - start.x) }} />
    </div>
  );
}

/** What to add for the tabs that cannot be drawn. An account home's costs are modeled, so its cash flow waits on the rent or the mortgage. */
function missingFigures(record: PropertyRecord, path: { equity: number[] | null; cashFlow: number[] | null }): string[] {
  const needsMortgage = path.equity === null;
  if (path.cashFlow !== null) return needsMortgage ? ["Equity needs what you owe on this home."] : [];
  if (record.monthlyRent === null) return [...(needsMortgage ? ["Equity needs what you owe on this home."] : []), "Cash flow needs a rent."];
  return [needsMortgage ? "Equity and cash flow need what you owe on this home." : "Cash flow is not known for this home yet."];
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
  const [view, setView] = useState<PathView>("chart");
  const [year, setYear] = useState(PATH_YEARS);
  const [growth, setGrowth] = useState(basis.annualAppreciationPercent);
  const [past, setPast] = useState<SeriesPoint[]>(NO_PAST);
  useEffect(() => setGrowth(basis.annualAppreciationPercent), [basis.annualAppreciationPercent]);
  useEffect(() => setPast(valueHistory(record.id, readValuationHistory(factStore), readEnteredPrices(factStore, record.id)).map((point) => ({ date: point.at, value: point.value }))), [record.id, record.value]);

  // The same rounded value and equity as the statement and the dial.
  const { value, yours } = homeStatement(record);
  const cardProps = { "aria-labelledby": "path-title", className: "ws-glass ws-stage-card ws-stage-path ws-in-up ws-home-part", style: { animationDelay: "calc(var(--ws-step) * 2)" } } as const;
  if (value === null) {
    return (
      <section {...cardProps}>
        <StageLabel id="path-title">Ten years ahead</StageLabel>
        <p className="mt-3 max-w-md" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{record.status === "own" ? "Add a price for this home and its value, equity and cash flow are drawn here." : "Drawn here once this home has a value."}</p>
        {record.status === "own" && <p className="no-print mt-2"><TextAction onClick={onAddFigures}>Add your figures</TextAction></p>}
      </section>
    );
  }

  const savedRate = record.loanRatePercent ?? null;
  const interestRatePercent = savedRate !== null && savedRate > 0 ? savedRate : basis.interestRatePercent;
  const isSavedRate = interestRatePercent === savedRate;
  const path = projectValuePath({ value, equity: yours, monthlyCashFlow: record.monthlyCashFlow, growthPercent: growth, interestRatePercent, loanTermYears: basis.loanTermYears });
  const series: Record<PathTab, number[] | null> = { value: path.value, equity: path.equity, cash: path.cashFlow };
  const active = series[chosen] === null ? "value" : chosen;
  const ahead = series[active] ?? path.value;
  const shown = ahead[year];
  const shownText = active !== "cash" ? (active === "equity" && year === 0 ? formatCurrency(shown) : formatEstimate(shown)) : shown === 0 ? "$0" : formatSignedCurrency(shown);
  const when = active === "cash" ? totalLabel(year) : yearLabel(year);
  const hasPast = active === "value" && past.length > 1;
  const rateBasis = isSavedRate ? ", the rate you saved" : "";
  const termBasis = assumptions !== null ? "" : isSavedRate ? " The length is the model\u2019s starting one, not your loan\u2019s." : " These are the model\u2019s starting terms, not your loan.";
  const owedNote = `less what is owed, assuming it is paid off over ${basis.loanTermYears} years from today at ${interestRatePercent.toFixed(2)}%${rateBasis}.${termBasis}`;
  const pastBasis = record.status === "own" ? "prices you saved" : "computer estimates seen in this browser";
  const missing = missingFigures(record, path);
  const note = {
    value: `Dotted line: today\u2019s value growing ${growth.toFixed(1)}% a year.${hasPast ? ` Solid line: ${pastBasis} since ${formatAsOf(past[0].date)}, on a wider time scale.` : ""}`,
    equity: `Dotted line: the value growing ${growth.toFixed(1)}% a year, ${owedNote}`,
    cash: "Dotted line: this month\u2019s cash flow added up, with rent and costs held where they are today.",
  }[active];
  const tableNote = `Today\u2019s value growing ${growth.toFixed(1)}% a year.${path.equity === null ? "" : ` Equity is that value, ${owedNote}`}${path.cashFlow === null ? "" : " Money left is today\u2019s cash flow, added up."}`;

  const isOwnGrowth = growth !== DEFAULT_ASSUMPTIONS.annualAppreciationPercent;
  const [slowest, fastest] = [Math.min(GROWTH.min, basis.annualAppreciationPercent), Math.max(GROWTH.max, basis.annualAppreciationPercent)];

  return (
    <section {...cardProps}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h3 id="path-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Ten years ahead</h3>
        <SlidingTabs label="Ten years ahead as" options={VIEWS} active={view} onChange={setView} />
      </div>
      <p className="mt-2" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.gold }}>Illustrative projection, not a forecast</p>

      {view === "chart" && <SlidingTabs label="What the chart shows" options={TABS.map((tab) => ({ ...tab, isDisabled: series[tab.key] === null }))} active={active} onChange={setChosen} className="mt-3" />}
      {view === "chart" && (
        <p className="mt-4 flex flex-wrap items-baseline gap-x-2.5">
          <span style={{ ...TYPE.figureLarge, color: active === "cash" && shown !== 0 ? (shown < 0 ? COLORS.clay : COLORS.moss) : COLORS.ink }}>{shownText}</span>
          <span style={{ ...TYPE.body, color: COLORS.inkMuted }}>{when}</span>
        </p>
      )}
      {view === "table" ? <PathTable path={path} /> : (
        <>
          <PathChart key={active} title={AXIS_TITLE[active]} past={active === "value" ? past : NO_PAST} ahead={ahead} year={year} onYear={setYear} valueText={`${shownText} ${when}`} />
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
            {hasPast && <span className="flex items-center gap-1.5"><span aria-hidden="true" className="ws-print-mark w-5 h-[3px]" style={{ backgroundColor: COLORS.ink, borderRadius: 2 }} />Recorded</span>}
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="ws-print-dotted w-5" style={{ borderTop: `3px dotted ${COLORS.goldLight}` }} />Projected</span>
            <span className="no-print">Slide along the chart to see another year.</span>
          </p>
        </>
      )}

      {(view === "table" || active !== "cash") && (
        <label className="no-print mt-4 block pt-4" style={{ ...TYPE.body, color: COLORS.ink, borderTop: `1px solid ${COLORS.hairline}` }}>
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span style={{ fontWeight: 600 }}>Home price growth</span>
            <span className="flex items-center gap-2.5">
              <span className="tabular-nums" style={{ fontWeight: 600 }}>{growth.toFixed(1)}% a year</span>
              <FigureMark kind={isOwnGrowth ? "yours" : "estimate"} />
            </span>
          </span>
          <input type="range" min={slowest} max={fastest} step={GROWTH.step} value={growth} onChange={(event) => setGrowth(Number(event.target.value))} aria-valuetext={`${growth.toFixed(1)}% a year`} className="ws-range w-full" style={rangeFill(growth, slowest, fastest)} />
          <span aria-hidden="true" className="flex justify-between tabular-nums" style={{ color: COLORS.inkMuted }}>
            <span>{signedShare(slowest)}</span>
            <span>{signedShare(fastest)}</span>
          </span>
        </label>
      )}
      {missing.length > 0 && <p className="mt-3" style={{ ...TYPE.body, color: COLORS.ink }}>{missing.join(" ")}</p>}
      <p className="mt-3" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{view === "table" ? tableNote : note}</p>
    </section>
  );
}
