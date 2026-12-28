"use client";

/**
 * components/dashboard/RenovationPlan.tsx
 *
 * What the projects checked in the comparison add up to (lib/renovationPlan.ts):
 * the totals after selling and carrying costs, what drags the plan down, and
 * the best set for a budget. Kept in this browser per property.
 */

import { useInView } from "framer-motion";
import { useRef } from "react";
import { MAX_MONTHS_OF_WORK, planVerdict } from "../../lib/renovationPlan";
import { Card, ChangingFigure, StatGrid, StatTile, signTone } from "./cards";
import styles from "./renovationComparison.module.css";
import Fold from "./Fold";
import { COLORS, TYPE, alpha, inkFill } from "./theme";
import { NumberField, PrimaryButton, formatCurrency, formatSignedCurrency, formatSignedPercent } from "./ui";
import type { RenovationPlanState } from "./useRenovationPlan";

/**
 * What the checked work takes out (cost plus carrying) against what it adds to
 * the sale price, on one scale. Selling costs come off the added value; the
 * net figure above already counts them.
 */
function MoneyBars({ cost, carrying, valueAdded }: { cost: number; carrying: number; valueAdded: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const isSeen = useInView(ref, { once: true });
  const out = cost + carrying;
  const scale = Math.max(out, valueAdded, 1);
  const rows = [
    { label: "Money out", value: out, parts: [{ key: "cost", value: cost, fill: inkFill(COLORS.clay, "#444") }, { key: "carrying", value: carrying, fill: inkFill(alpha(COLORS.clay, 0.45), "#aaa") }] },
    { label: "Added to sale price", value: valueAdded, parts: [{ key: "value", value: valueAdded, fill: inkFill(COLORS.moss, "#666") }] },
  ];
  return (
    <div ref={ref} className="flex flex-col gap-3">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="flex justify-between gap-4 mb-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            <span>{row.label}</span>
            <span style={{ ...TYPE.figure, color: COLORS.ink }}>{formatCurrency(row.value)}</span>
          </div>
          <div aria-hidden="true" className={`ws-print-band ${styles.plot}`}>
            <div className={styles.track}>
              <div className={`flex ${styles.bars} ${isSeen ? styles.seen : ""}`}>
                {row.parts.map((part) => <span key={part.key} className="ws-grow ws-print-ink h-full shrink-0" style={{ width: `${(part.value / scale) * 100}%`, ...part.fill }} />)}
              </div>
            </div>
          </div>
        </div>
      ))}
      <p style={{ ...TYPE.source, color: COLORS.inkMuted }}>Money out is the work (solid) plus carrying the property while it is done (light).</p>
    </div>
  );
}

function PlanHints({ plan }: { plan: RenovationPlanState }) {
  const { dragIds, missedIds, incompleteIds } = plan.summary;
  const names = (ids: string[]) => ids.map(plan.labelOf).join(", ");
  if (dragIds.length + missedIds.length + incompleteIds.length === 0) return null;
  return (
    <ul className="list-disc pl-5 space-y-1" style={{ ...TYPE.caption, color: COLORS.ink }}>
      {dragIds.length > 0 && <li>Loses money at sale: {names(dragIds)}. Leaving it out improves the result.</li>}
      {missedIds.length > 0 && <li>Not checked, but would add to the gain: {names(missedIds)}.</li>}
      {incompleteIds.length > 0 && <li>Not counted until it has a cost and a value: {names(incompleteIds)}.</li>}
    </ul>
  );
}

function PlanFigures({ plan }: { plan: RenovationPlanState }) {
  const { summary, settings, monthlyCarryingCost } = plan;
  return (
    <StatGrid label="What the plan adds up to" minWidth={190} className={styles.totals}>
      <StatTile label="Left after selling and carrying costs" isMain tone={signTone(summary.netGain)}>
        <span className="whitespace-nowrap"><ChangingFigure value={summary.netGain} format={formatSignedCurrency} /></span>
      </StatTile>
      <StatTile label="Total cost"><ChangingFigure value={summary.totalCost} format={formatCurrency} /></StatTile>
      <StatTile label="Added to sale price"><ChangingFigure value={summary.totalValueAdded} format={formatCurrency} /></StatTile>
      <StatTile label="Carrying costs" detail={`${settings.monthsOfWork} mo × ${formatCurrency(monthlyCarryingCost)}`}><ChangingFigure value={summary.carryingCost} format={formatCurrency} /></StatTile>
      <StatTile label="Return on the money spent">{summary.returnPercent === null ? "–" : formatSignedPercent(summary.returnPercent)}</StatTile>
    </StatGrid>
  );
}

function PlanCard({ plan }: { plan: RenovationPlanState }) {
  const { summary, settings, monthlyCarryingCost } = plan;
  const hasResult = summary.selectedCount > 0;
  return (
    <Card titleId="renovation-plan-title" title="The work you checked">
      <p role="status" className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.ink }}>{planVerdict(summary)}</p>
      <div className="mt-4 flex flex-col gap-5">
        {hasResult && <PlanFigures plan={plan} />}
        <div className="grid lg:grid-cols-12 gap-x-8 gap-y-5">
          {hasResult && <div className="lg:col-span-8"><MoneyBars cost={summary.totalCost} carrying={summary.carryingCost} valueAdded={summary.totalValueAdded} /></div>}
          <div className={hasResult ? "lg:col-span-4" : "lg:col-span-12 flex flex-wrap items-end gap-x-5 gap-y-2"}>
            <div className="w-36"><NumberField label="Months of work" value={settings.monthsOfWork} step={1} min={0} max={MAX_MONTHS_OF_WORK} onChange={(value) => plan.updateSettings({ monthsOfWork: value })} /></div>
            <p className={hasResult ? "mt-2" : "pb-3"} style={{ ...TYPE.source, color: COLORS.inkMuted }}>The property costs {formatCurrency(monthlyCarryingCost)} a month to carry while the work is done.</p>
          </div>
        </div>
        <PlanHints plan={plan} />
      </div>
    </Card>
  );
}

function BudgetResult({ plan }: { plan: RenovationPlanState }) {
  const { settings: { budget }, budgetChoice: choice, projects } = plan;
  const resultRef = useRef<HTMLParagraphElement>(null);
  const text = { ...TYPE.body, color: COLORS.ink };
  if (budget <= 0) return <p style={{ ...text, color: COLORS.inkMuted }}>Enter your client&apos;s budget to see which projects gain the most within it.</p>;
  if (choice.ids.length === 0) return <p style={text}>No project that gains money at sale fits within {formatCurrency(budget)} at these figures.</p>;
  const isChecked = projects.every((project) => project.isSelected === choice.ids.includes(project.id));
  // The button goes with the press, so the keyboard moves to the sentence it acted on.
  const checkThese = () => {
    plan.checkExactly(choice.ids);
    resultRef.current?.focus();
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
      <p ref={resultRef} tabIndex={-1} className="max-w-2xl" style={text}>
        {choice.ids.map(plan.labelOf).join(" + ")}: {formatCurrency(choice.totalCost)} spent, {formatCurrency(choice.netGain)} ahead after selling costs, {formatCurrency(choice.left)} of the budget left.
      </p>
      <p role="status" style={{ ...TYPE.caption, color: COLORS.moss }}>{isChecked ? "These are the projects you have checked." : ""}</p>
      {!isChecked && <span className="no-print"><PrimaryButton onClick={checkThese}>Check exactly these</PrimaryButton></span>}
    </div>
  );
}

function BudgetCard({ plan }: { plan: RenovationPlanState }) {
  return (
    <Card titleId="renovation-budget-title" title="Best use of a budget" description="Every combination is checked. Carrying costs are not included here because they depend on how long the chosen work takes.">
      <div className="grid sm:grid-cols-[13rem_minmax(0,1fr)] gap-x-8 gap-y-3 sm:items-end">
        <NumberField label="Budget ($)" value={plan.settings.budget} step={1000} min={0} onChange={(budget) => plan.updateSettings({ budget })} />
        <div className="sm:min-h-[44px] sm:flex sm:items-center sm:[&>*]:w-full"><BudgetResult plan={plan} /></div>
      </div>
    </Card>
  );
}

export default function RenovationPlan({ plan }: { plan: RenovationPlanState }) {
  return (
    <>
      <PlanCard plan={plan} />
      <Fold title="Best use of a budget" detail="Which projects gain the most within the amount your client wants to spend">
        <BudgetCard plan={plan} />
      </Fold>
    </>
  );
}
