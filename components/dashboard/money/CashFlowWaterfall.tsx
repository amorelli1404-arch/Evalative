"use client";

/**
 * components/dashboard/money/CashFlowWaterfall.tsx
 *
 * Where the rent goes: income first, each cost taken off it in turn, and
 * what is left, on one scale with the zero line marked. A month that ends
 * short runs past zero in the color for a loss. Amounts are the financing
 * engine's own; the annual view is twelve of the same months.
 */

import { useState } from "react";
import { buildCashFlowSteps, type CashFlowStep, type CashFlowStepKey } from "../../../lib/cashFlowSteps";
import type { FinancingOutput } from "../../../lib/premiumTypes";
import { Card, ChangingFigure } from "../cards";
import SlidingTabs from "../SlidingTabs";
import { COLORS, TYPE } from "../theme";
import { Disclosure, formatCurrency, formatSignedCurrency } from "../ui";

export type Period = "month" | "year";
export const PERIOD_MONTHS: Record<Period, number> = { month: 1, year: 12 };
const PERIOD_TABS = [{ key: "month", label: "Monthly" }, { key: "year", label: "Annual" }] as const;

const STEP_COPY: Record<CashFlowStepKey, { label: string; color: string }> = {
  rent: { label: "Rental income", color: COLORS.accent },
  vacancy: { label: "Allowance for empty months", color: COLORS.slate },
  management: { label: "Management", color: COLORS.slate },
  runningCosts: { label: "Operating expenses", color: COLORS.ochre },
  mortgage: { label: "Mortgage payment", color: COLORS.inkFaint },
  left: { label: "Cash flow left", color: COLORS.moss },
};

function stepColor(step: CashFlowStep): string {
  return step.key === "left" && step.amount < 0 ? COLORS.clay : STEP_COPY[step.key].color;
}

function StepRow({ step, zero, months }: { step: CashFlowStep; zero: number; months: number }) {
  const isResult = step.key === "left";
  const isShort = isResult && step.amount < 0;
  const amount = step.amount * months;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[152px_minmax(0,1fr)_96px] items-center gap-x-4 gap-y-1 py-1.5" style={isResult ? { borderTop: `1px solid ${COLORS.lineStrong}`, marginTop: 6, paddingTop: 12 } : undefined}>
      <span style={{ ...TYPE.body, lineHeight: 1.4, fontWeight: isResult ? 600 : 400, color: COLORS.ink }}>{isShort ? (months === 1 ? "Monthly shortfall" : "Annual shortfall") : STEP_COPY[step.key].label}</span>
      <span aria-hidden="true" className="relative order-3 sm:order-none col-span-2 sm:col-span-1" style={{ height: 22 }}>
        <span className="absolute inset-y-0 ws-print-mark" style={{ left: `${zero * 100}%`, width: 1, backgroundColor: COLORS.lineStrong }} />
        <span className="ws-grow absolute ws-print-mark" style={{ left: `${step.start * 100}%`, width: `${Math.max(step.length * 100, 0.4)}%`, top: 3, height: 16, borderRadius: 4, backgroundColor: stepColor(step) }} />
      </span>
      <span className="text-right tabular-nums" style={{ ...TYPE.body, lineHeight: 1.4, fontWeight: isResult ? 700 : 500, ...(isResult ? TYPE.stat : {}), color: isResult ? stepColor(step) : COLORS.ink }}>
        <ChangingFigure value={amount} format={step.key === "rent" ? formatCurrency : formatSignedCurrency} />
      </span>
    </li>
  );
}

/** The costs the rows above add together or leave out, so none of them is given twice. */
function CostDetail({ financing, months }: { financing: FinancingOutput; months: number }) {
  const unused = ([["Management", financing.monthlyManagement], ["Allowance for empty months", financing.monthlyVacancyLoss]] as const).filter(([, amount]) => amount <= 0);
  const lines = [
    ["Property tax", financing.monthlyPropertyTax],
    ["Insurance", financing.monthlyInsurance],
    ["HOA", financing.monthlyHoa],
    ["Maintenance", financing.monthlyMaintenance],
    ...unused,
  ] as const;
  return (
    <dl className="grid sm:grid-cols-2 gap-x-8">
      {lines.map(([label, amount]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-2" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
          <dt style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</dt>
          <dd className="tabular-nums" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.ink }}>{formatCurrency(amount * months)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function CashFlowWaterfall({ financing, monthlyRent, className = "" }: { financing: FinancingOutput; monthlyRent: number; className?: string }) {
  const [period, setPeriod] = useState<Period>("month");
  const months = PERIOD_MONTHS[period];
  const { steps, zero, left } = buildCashFlowSteps({
    rent: monthlyRent,
    vacancy: financing.monthlyVacancyLoss,
    management: financing.monthlyManagement,
    runningCosts: financing.monthlyHoa + financing.monthlyInsurance + financing.monthlyMaintenance + financing.monthlyPropertyTax,
    mortgage: financing.monthlyMortgagePayment,
  });
  const unit = period === "month" ? "month" : "year";
  return (
    <Card
      title={`Where a ${unit}'s rent goes`}
      titleId="cash-flow-title"
      tag="Estimate"
      description={left < 0 ? `The rent does not cover the costs, so you would add your own money each ${unit}.` : "The rent covers all the costs."}
      action={<SlidingTabs label="Period shown" options={PERIOD_TABS} active={period} onChange={setPeriod} />}
      className={className}
    >
      <ul>{steps.map((step) => <StepRow key={step.key} step={step} zero={zero} months={months} />)}</ul>
      <Disclosure summary="What the operating expenses are" isOpenInPrint><CostDetail financing={financing} months={months} /></Disclosure>
    </Card>
  );
}
