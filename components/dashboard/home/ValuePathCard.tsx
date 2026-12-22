"use client";

/**
 * components/dashboard/home/ValuePathCard.tsx
 *
 * Ten years ahead for the home shown first, in tabs: its value, the owner's
 * equity and the cash flow added up (lib/valuePath.ts). The growth rate is
 * the reader's to move. Dashed, because nothing on it has happened; values
 * that were really recorded are on a tab of their own, once there are enough.
 */

import { useEffect, useState } from "react";
import { hasEnoughPoints } from "../../../lib/marketHistory";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "../../../lib/premiumTypes";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { formatAsOf } from "../../../lib/sourceMeta";
import { PATH_YEARS, projectValuePath } from "../../../lib/valuePath";
import { readValuationHistory, valuationSeries } from "../../../lib/valuationHistory";
import LineChart from "../charts/LineChart";
import { handleRadioKeys, radioTabIndex } from "../radioKeys";
import { COLORS, TYPE } from "../theme";
import { SectionHeader, SourceNote, TextAction, formatCompactCurrency, formatCurrency, formatEstimate, formatSignedCurrency } from "../ui";
import { factStore } from "../usePropertyFacts";

type PathTab = "value" | "equity" | "cash" | "past";
const TAB_LABEL: Record<PathTab, string> = { value: "Value", equity: "Equity", cash: "Cash flow", past: "Recorded" };
/** The slider's usual reach; a saved rate outside it stretches the end it passes. */
const GROWTH = { min: -5, max: 10, step: 0.1 } as const;

function Tabs({ tabs, active, onChange }: { tabs: PathTab[]; active: PathTab; onChange: (tab: PathTab) => void }) {
  return (
    <div role="radiogroup" aria-label="What the chart shows" onKeyDown={handleRadioKeys} className="no-print flex p-1" style={{ backgroundColor: COLORS.canvas, borderRadius: "var(--ws-radius)" }}>
      {tabs.map((tab, index) => {
        const isOn = tab === active;
        return <button key={tab} type="button" role="radio" aria-checked={isOn} tabIndex={radioTabIndex(isOn, index, true)} onClick={() => onChange(tab)} className="ws-quick px-3 h-8" style={{ ...TYPE.caption, fontWeight: isOn ? 600 : 450, color: isOn ? COLORS.ink : COLORS.inkMuted, backgroundColor: isOn ? COLORS.raised : undefined, borderRadius: "calc(var(--ws-radius) - 3px)" }}>{TAB_LABEL[tab]}</button>;
      })}
    </div>
  );
}

interface ValuePathCardProps {
  record: PropertyRecord;
  /** The home's own assumptions; the model's starting ones when it has none loaded. */
  assumptions: PropertyAssumptions | null;
  onAddFigures: () => void;
}

export default function ValuePathCard({ record, assumptions, onAddFigures }: ValuePathCardProps) {
  const basis = assumptions ?? DEFAULT_ASSUMPTIONS;
  const [chosen, setChosen] = useState<PathTab>("value");
  const [growth, setGrowth] = useState(basis.annualAppreciationPercent);
  const [past, setPast] = useState<{ date: string; value: number }[]>([]);
  useEffect(() => setGrowth(basis.annualAppreciationPercent), [basis.annualAppreciationPercent]);
  useEffect(() => setPast(valuationSeries(readValuationHistory(factStore), record.id)), [record.id, record.value]);

  const { value } = record;
  const header = <SectionHeader id="path-title" title="Ten years ahead" className="" />;
  if (value === null) {
    return (
      <section aria-labelledby="path-title" className="ws-panel h-full p-5 md:p-6">
        {header}
        <p className="mt-3 max-w-md" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{record.status === "own" ? "Add a price for this home and its value, equity and cash flow are drawn here." : "Drawn here once this property has a value."}</p>
        {record.status === "own" && <p className="no-print mt-3"><TextAction onClick={onAddFigures}>Add your figures</TextAction></p>}
      </section>
    );
  }

  const path = projectValuePath({ value, equity: record.equity, monthlyCashFlow: record.monthlyCashFlow, growthPercent: growth, interestRatePercent: basis.interestRatePercent, loanTermYears: basis.loanTermYears });
  const tabs = (["value", "equity", "cash", "past"] as const).filter((tab) => (tab === "equity" ? path.equity !== null : tab === "cash" ? path.cashFlow !== null : tab === "past" ? hasEnoughPoints(past) : true));
  const active = tabs.includes(chosen) ? chosen : "value";
  const values = active === "past" ? past.map((point) => point.value) : active === "equity" ? path.equity ?? [] : active === "cash" ? path.cashFlow ?? [] : path.value;
  const labels = active === "past" ? past.map((point) => formatAsOf(point.date) ?? point.date) : path.years.map((year) => (year === 0 ? "Today" : `Year ${year}`));
  const usesGrowth = active === "value" || active === "equity";
  const end = values[values.length - 1];
  const format = active === "cash" ? formatSignedCurrency : formatCurrency;
  const note = {
    value: `Today's value growing ${growth.toFixed(1)}% every year. An illustration, not a forecast.`,
    equity: `The value growing ${growth.toFixed(1)}% a year, less what is owed, assuming it is paid off over ${basis.loanTermYears} years from today at ${basis.interestRatePercent.toFixed(2)}%${assumptions === null ? " (the model\u2019s starting terms, not your loan)" : ""}. An illustration, not a forecast.`,
    cash: "This month's cash flow added up, with rent and costs held where they are today.",
    past: "Automated valuations seen in this browser, evenly spaced. Read the dates for the time between them.",
  }[active];

  return (
    <section aria-labelledby="path-title" className="ws-panel h-full p-5 md:p-6 flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {header}
          <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{record.title}</p>
        </div>
        {tabs.length > 1 && <Tabs tabs={tabs} active={active} onChange={setChosen} />}
      </div>
      <p className="mt-5 flex flex-wrap items-baseline gap-x-3">
        <span style={{ ...TYPE.figureLarge, color: active === "cash" ? (end < 0 ? COLORS.clay : COLORS.moss) : COLORS.ink }}>{active === "cash" ? formatSignedCurrency(end) : formatEstimate(end)}</span>
        <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{active === "past" ? "at the latest valuation" : `in ${PATH_YEARS} years`}</span>
      </p>
      <div className="mt-3">
        <LineChart
          key={active}
          labels={labels}
          series={[{ key: active, label: TAB_LABEL[active], color: active === "cash" ? (end < 0 ? COLORS.clay : COLORS.moss) : COLORS.accent, values, dashed: active !== "past" }]}
          metric={active === "past" ? "Automated valuation" : `${TAB_LABEL[active]}, projected`}
          axisCaption=""
          formatValue={format}
          formatTick={(tick) => `${tick < 0 ? "\u2212" : ""}${formatCompactCurrency(Math.abs(tick))}`}
          hasZeroLine={active === "cash"}
          hasAreaFill
        />
      </div>
      {usesGrowth && (
        <label className="no-print mt-2 flex flex-wrap items-center gap-x-4 gap-y-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          Growth a year
          <input type="range" min={Math.min(GROWTH.min, basis.annualAppreciationPercent)} max={Math.max(GROWTH.max, basis.annualAppreciationPercent)} step={GROWTH.step} value={growth} onChange={(event) => setGrowth(Number(event.target.value))} aria-valuetext={`${growth.toFixed(1)}% a year`} className="ws-range flex-1 min-w-[140px]" />
          <span className="w-12 text-right" style={{ ...TYPE.figure, fontWeight: 600, color: COLORS.ink }}>{growth.toFixed(1)}%</span>
        </label>
      )}
      <div className="mt-3"><SourceNote>{note}</SourceNote></div>
    </section>
  );
}
