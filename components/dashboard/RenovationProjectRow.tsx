"use client";

/**
 * components/dashboard/RenovationProjectRow.tsx
 *
 * One project of the renovation comparison: its cost and estimated resale
 * recovery, both of which the reader can replace, the share recovered on
 * the scale all projects are drawn on, and what is left after selling costs.
 */

import { useInView } from "framer-motion";
import { useRef } from "react";
import { NATIONAL_ROI_BY_PROJECT } from "../../lib/premiumTypes";
import { defaultPlanProjects, hasPublishedCost, withCost, withValueAdded, type PlanProject, type ProjectResult } from "../../lib/renovationPlan";
import { recoveredPercent, type RecoveryBar } from "../../lib/renovationRecovery";
import { TONE, signTone } from "./cards";
import styles from "./renovationComparison.module.css";
import { COLORS, FONT_FAMILY, TYPE, alpha, inkFill } from "./theme";
import { INPUT_STYLE, TextAction, formatCurrency, formatSignedCurrency, useNumberDraft } from "./ui";

/** Returned at resale, not recovered, and returned beyond the cost. */
/** Each part of a bar: its color on screen, and a gray on paper that stays apart from its neighbor's. */
export const PART_COLOR = {
  returned: { color: COLORS.accent, ink: "#555" },
  missing: { color: alpha(COLORS.clay, 0.42), ink: "#aaa" },
  beyond: { color: COLORS.moss, ink: "#222" },
} as const;
export type PartColor = (typeof PART_COLOR)[keyof typeof PART_COLOR];
export const partFill = ({ color, ink }: PartColor) => inkFill(color, ink);
const COST_STEP = 500;

function MoneyInput({ label, name, value, onChange }: { label: string; name: string; value: number; onChange: (value: number) => void }) {
  const draft = useNumberDraft({ value, min: 0, onChange });
  return (
    <label className="block min-w-0">
      <span className={`block mb-1.5 ${styles.label}`} style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>
        {label}<span className="sr-only">, {name}</span>
      </span>
      <span className="relative block">
        <span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2" style={{ ...TYPE.caption, color: COLORS.inkFaint }}>$</span>
        <input type="number" step={COST_STEP} min={0} {...draft} className="ws-input w-full h-11 pl-6 pr-2 text-[15px] border tabular-nums" style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }} />
      </span>
    </label>
  );
}

/** Whose figures the row shows, always beside the published rate and where it was published. */
function SourceText({ project }: { project: PlanProject }) {
  if (!project.type) return <>Your figures</>;
  const { recoupRate, source } = NATIONAL_ROI_BY_PROJECT[project.type];
  const rate = `${Math.round(recoupRate * 1000) / 10}%`;
  const own = [...(hasPublishedCost(project) ? [] : ["cost"]), ...(project.basis === "own" ? ["recovery"] : [])].join(" and ");
  return (
    <>
      {own && <span style={{ color: COLORS.accent }}>Your {own}. </span>}
      National average {rate} ·{" "}
      <a href={source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-[3px]" style={{ color: COLORS.inkMuted, textDecorationColor: COLORS.lineStrong }}>{source.name}</a>
    </>
  );
}

function gapText(cost: number, valueAdded: number, bar: RecoveryBar): string {
  if (cost <= 0) return "Enter a cost to compare it";
  const gap = Math.round(valueAdded - cost);
  const text = gap === 0 ? "Cost recovered in full" : gap > 0 ? `${formatCurrency(gap)} more than the cost` : `${formatCurrency(-gap)} not recovered`;
  return bar.isCut ? `${text}, past the end of the scale` : text;
}

function RecoveryPlot({ bar, fullAt }: { bar: RecoveryBar; fullAt: number | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const isSeen = useInView(ref, { once: true });
  const returnedEnd = Math.min(bar.costEnd, bar.recoveredEnd);
  const parts = [
    { key: "returned", left: 0, right: returnedEnd, part: PART_COLOR.returned },
    { key: "missing", left: returnedEnd, right: bar.costEnd, part: PART_COLOR.missing },
    { key: "beyond", left: bar.costEnd, right: Math.max(bar.costEnd, bar.recoveredEnd), part: PART_COLOR.beyond },
  ];
  return (
    <div aria-hidden="true">
      {fullAt !== null && (
        <div className={`${styles.scale} ${styles.rowScale}`} style={{ ...TYPE.source, color: COLORS.inkMuted }}>
          <span className={styles.fullLabel} style={{ right: `${100 - fullAt}%`, paddingRight: 0 }}>100%</span>
        </div>
      )}
      <div ref={ref} className={`ws-print-band ${styles.plot}`}>
        <div className={styles.track}>
          <div className={`${styles.bars} ${isSeen ? styles.seen : ""}`}>
            {parts.map(({ key, left, right, part }) => <span key={key} className={`ws-grow ws-print-ink ${styles.part}`} style={{ left: `${left}%`, width: `${right - left}%`, ...partFill(part) }} />)}
          </div>
        </div>
        {fullAt !== null && <span className={`ws-grow ws-print-mark ${styles.full}`} style={{ left: `${fullAt}%` }} />}
      </div>
    </div>
  );
}

interface RenovationProjectRowProps {
  project: PlanProject;
  result: ProjectResult | undefined;
  bar: RecoveryBar;
  /** Where a cost recovered in full sits, in percent of the plot; null on the dollar scale. */
  fullAt: number | null;
  onPatch: (change: (project: PlanProject) => PlanProject) => void;
  onRemove: () => void;
}

export default function RenovationProjectRow({ project, result, bar, fullAt, onPatch, onRemove }: RenovationProjectRowProps) {
  const { label, cost, valueAdded, type, isSelected } = project;
  const percent = recoveredPercent(cost, valueAdded);
  const published = type ? defaultPlanProjects().find((entry) => entry.type === type) : undefined;
  const checkRef = useRef<HTMLInputElement>(null);
  const isChanged = published !== undefined && (project.basis === "own" || !hasPublishedCost(project));
  // The button goes once the figures are the national ones, so the keyboard moves to the row's checkbox.
  const restoreNational = (national: PlanProject) => {
    onPatch((current) => ({ ...national, isSelected: current.isSelected }));
    checkRef.current?.focus();
  };
  return (
    <li className={styles.row}>
      <div className={`flex items-start gap-3 min-w-0 ${styles.name}`}>
        <input ref={checkRef} type="checkbox" id={`plan-${project.id}`} className="mt-1 h-[18px] w-[18px] shrink-0" style={{ accentColor: COLORS.accent }} checked={isSelected} onChange={(event) => onPatch((current) => ({ ...current, isSelected: event.target.checked }))} />
        <div className="min-w-0">
          <label htmlFor={`plan-${project.id}`} className="block cursor-pointer break-words" style={{ ...TYPE.body, lineHeight: 1.4, fontWeight: 600, color: COLORS.ink }}>
            {label}<span className="sr-only">, count in the plan</span>
          </label>
          <p className="mt-0.5 break-words" style={{ ...TYPE.source, color: COLORS.inkMuted }}><SourceText project={project} /></p>
          {isChanged && published && <TextAction onClick={() => restoreNational(published)}>Use the national figures<span className="sr-only"> for {label}</span></TextAction>}
          {!type && <TextAction onClick={onRemove}>Remove<span className="sr-only"> {label}</span></TextAction>}
        </div>
      </div>
      <MoneyInput label="Estimated cost" name={label} value={cost} onChange={(value) => onPatch((current) => withCost(current, value))} />
      <MoneyInput label="Resale recovery" name={label} value={valueAdded} onChange={(value) => onPatch((current) => withValueAdded(current, value))} />
      <div className={styles.share}>
        <span className={`block ${styles.label}`} style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>Recovered</span>
        <span className="block tabular-nums" style={{ ...TYPE.stat, fontSize: "1.25rem", color: percent !== null && percent >= 100 ? COLORS.moss : COLORS.ink }}>{percent === null ? "–" : `${percent}%`}</span>
      </div>
      <div className={styles.chart}>
        <RecoveryPlot bar={bar} fullAt={fullAt} />
        <p className="mt-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{gapText(cost, valueAdded, bar)}</p>
      </div>
      <div className={styles.net}>
        <span className={`block ${styles.label}`} style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>After selling costs</span>
        <span className="block tabular-nums" style={{ ...TYPE.figure, fontSize: "15px", fontWeight: 600, color: result?.isComplete ? TONE[signTone(result.netGain)].fg : COLORS.inkMuted }}>
          {result?.isComplete ? formatSignedCurrency(result.netGain) : "Enter both"}
        </span>
      </div>
    </li>
  );
}
