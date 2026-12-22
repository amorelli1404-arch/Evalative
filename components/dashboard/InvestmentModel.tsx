"use client";

/**
 * components/dashboard/InvestmentModel.tsx
 *
 * The Investment section's live model. Four levers (price, rent, rate,
 * down payment) plus every other assumption write straight into the
 * shared AssumptionsContext, so this view, the Overview and every other
 * section move together. Outputs come from useWorkspaceMetrics, the
 * tested calculateFinancing / calculateInvestmentScenario /
 * calculateYieldMetrics engines, never computed inline here.
 *
 * On a phone the monthly cash flow comes first and stays under the bar while
 * the levers are moved (.ws-model in workspace.css): cause and effect in one view.
 */

import { useState } from "react";
import { ASSUMPTION_FIELDS, ASSUMPTION_GROUPS, AssumptionFields, useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import InvestmentBreakdown from "./InvestmentBreakdown";
import { Eyebrow, Figure, INPUT_STYLE, SectionTitle, Stat, Stats, TextAction, ViewHeader, formatCurrency, formatSignedCurrency, planned, rangeFill } from "./ui";
import { useWorkspaceMetrics } from "./useWorkspaceMetrics";
import type { PanelProps } from "./PremiumDashboard";

type LeverKey = "homeValue" | "monthlyRent" | "interestRatePercent" | "downPaymentPercent" | "vacancyPercent" | "managementPercent";

const RATE_BOUNDS = { min: 2, max: 10, step: 0.125 };
const DOWN_BOUNDS = { min: 0, max: 100, step: 5 };
const VACANCY_BOUNDS = { min: 0, max: 25, step: 0.5 };
const MANAGEMENT_BOUNDS = { min: 0, max: 20, step: 0.5 };
const PRICE_SLIDER_SPREAD = 0.4;
const RENT_SLIDER_SPREAD = 0.6;
const LENDER_MIN_DSCR = 1.2;

/** A share with a true minus sign, as in every other figure. */
function signed(value: number, digits: number): string {
  return `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}%`;
}

function Lever({
  leverKey, display, min, max, step,
}: { leverKey: LeverKey; display: string; min: number; max: number; step: number }) {
  const { assumptions, setAssumption } = useAssumptions();
  const value = assumptions[leverKey];
  const field = ASSUMPTION_FIELDS[leverKey];
  const position = Math.min(max, Math.max(min, value));
  return (
    <div className="py-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2">
        <label htmlFor={`lever-${leverKey}`} className="text-[15px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          {field.label.replace(/ \(.*\)$/, "")}
        </label>
        <span className="text-lg leading-snug" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>{display}</span>
      </div>
      <div className="flex items-center gap-3">
        <input
          id={`lever-${leverKey}`}
          type="range"
          min={min}
          max={max}
          step={step}
          value={position}
          onChange={(e) => setAssumption(leverKey, parseFloat(e.target.value))}
          aria-valuetext={display}
          className="ws-range flex-1 min-w-0"
          style={rangeFill(position, min, max)}
        />
        <input
          type="number"
          aria-label={`${field.label} exact value`}
          value={value}
          step={field.step}
          min={field.min}
          onChange={(e) => setAssumption(leverKey, Math.max(field.min, parseFloat(e.target.value) || 0))}
          className="ws-input w-24 shrink-0 border px-2 text-right sm:w-28"
          style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
        />
      </div>
    </div>
  );
}

export default function InvestmentModel({ onNavigate }: PanelProps) {
  const { assumptions, resetAssumptions } = useAssumptions();
  const metrics = useWorkspaceMetrics();
  const { acquisition, yields, baseCase } = metrics;

  // Slider ranges are fixed around the values present when the model opens,
  // so the thumb doesn't jump as the range would otherwise rescale mid-drag.
  // The number box beside each slider accepts any value.
  const [priceBounds] = useState(() => ({
    min: Math.round((assumptions.homeValue * (1 - PRICE_SLIDER_SPREAD)) / 5000) * 5000,
    max: Math.round((assumptions.homeValue * (1 + PRICE_SLIDER_SPREAD)) / 5000) * 5000,
  }));
  const [rentBounds] = useState(() => ({
    min: Math.round((assumptions.monthlyRent * (1 - RENT_SLIDER_SPREAD)) / 50) * 50,
    max: Math.round((assumptions.monthlyRent * (1 + RENT_SLIDER_SPREAD)) / 50) * 50,
  }));

  const downPayment = assumptions.homeValue * (assumptions.downPaymentPercent / 100);
  const cashFlowColor = baseCase.monthlyCashFlow >= 0 ? COLORS.moss : COLORS.clay;

  return (
    <div className="flex flex-col gap-10 lg:gap-14">
      <ViewHeader title="What does this deal return at your numbers?">
        Move a lever and every figure updates immediately: here, on the Overview and in every scenario. Your
        numbers are saved in this browser.
      </ViewHeader>

      <div className="ws-model">
        <div className="ws-model__live">
          <div className="ws-model__headline">
            <Eyebrow className="mb-1">Monthly cash flow, after the mortgage</Eyebrow>
            <Figure size="xl" color={cashFlowColor}>{formatSignedCurrency(baseCase.monthlyCashFlow)}</Figure>
          </div>

          <section aria-label="Assumptions" className="ws-model__levers min-w-0">
            <SectionTitle className="mb-1">Levers</SectionTitle>
            <Lever leverKey="homeValue" display={formatCurrency(assumptions.homeValue)} min={priceBounds.min} max={priceBounds.max} step={5000} />
            <Lever leverKey="monthlyRent" display={`${formatCurrency(assumptions.monthlyRent)}/mo`} min={rentBounds.min} max={rentBounds.max} step={25} />
            <Lever leverKey="interestRatePercent" display={`${assumptions.interestRatePercent.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}%`} {...RATE_BOUNDS} />
            <Lever leverKey="downPaymentPercent" display={`${assumptions.downPaymentPercent}%, ${formatCurrency(downPayment)}`} {...DOWN_BOUNDS} />
            <Lever leverKey="vacancyPercent" display={`${assumptions.vacancyPercent}%`} {...VACANCY_BOUNDS} />
            <Lever leverKey="managementPercent" display={`${assumptions.managementPercent}%`} {...MANAGEMENT_BOUNDS} />

            <details className="ws-disclosure mt-5">
              <summary className="flex cursor-pointer select-none list-none items-center gap-2 py-1 text-[15px] font-semibold" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                <span className="ws-disclosure-mark" aria-hidden="true">+</span>
                Every other assumption
              </summary>
              <div className="mt-5 flex flex-col gap-8">
                {ASSUMPTION_GROUPS.map((group) => (
                  <div key={group.title}>
                    <Eyebrow className="mb-3">{group.title}</Eyebrow>
                    <AssumptionFields keys={group.keys} className="grid grid-cols-2 gap-3" />
                  </div>
                ))}
                <TextAction onClick={resetAssumptions} muted className="no-print self-start">Reset every assumption to the sample numbers</TextAction>
              </div>
            </details>
          </section>
        </div>

        <section aria-label="Results" className="ws-model__results min-w-0">
          <p className="pb-6 text-[15px] leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, borderBottom: `1px solid ${COLORS.hairline}` }}>
            {formatCurrency(assumptions.monthlyRent)} rent, less {formatCurrency(assumptions.monthlyRent - baseCase.monthlyCashFlow)} of mortgage,
            running costs, vacancy and management. That is {formatSignedCurrency(baseCase.annualCashFlow)} a year.
          </p>

          <Stats>
            <Stat label="Gross yield" value={`${yields.grossYieldPercent.toFixed(1)}%`} note="Full-occupancy rent ÷ price. Before any costs." />
            <Stat label="Net yield" value={`${yields.netYieldPercent.toFixed(1)}%`} note="Net operating income ÷ total acquisition cost." />
            <Stat label="Cap rate" value={`${yields.capRatePercent.toFixed(1)}%`} note="Net operating income ÷ purchase price. Ignores financing." />
            <Stat label="Cash-on-cash" value={signed(baseCase.cashOnCashReturnPercent, 1)} note="Annual cash flow ÷ total capital you put in." color={baseCase.cashOnCashReturnPercent < 0 ? COLORS.clay : undefined} />
            <Stat
              label="Debt coverage"
              value={yields.dscr !== null ? `${yields.dscr.toFixed(2)}×` : "No loan"}
              note={`NOI ÷ mortgage. Lenders look for ${LENDER_MIN_DSCR.toFixed(2)}× or more.`}
              color={yields.dscr !== null && yields.dscr < LENDER_MIN_DSCR ? COLORS.clay : undefined}
            />
            <Stat
              label="Break-even occupancy"
              value={yields.breakEvenOccupancyPercent === null ? "Not available" : yields.breakEvenOccupancyPercent > 100 ? "Never" : `${yields.breakEvenOccupancyPercent.toFixed(0)}%`}
              note={yields.breakEvenOccupancyPercent !== null && yields.breakEvenOccupancyPercent > 100 ? "Even fully rented, the rent doesn't cover costs and the mortgage." : "Share of the year it must be rented to cover costs and the mortgage."}
              color={yields.breakEvenOccupancyPercent !== null && yields.breakEvenOccupancyPercent > 100 ? COLORS.clay : undefined}
            />
            <Stat
              label={`Projected return, ${assumptions.holdingYears} yrs`}
              value={`${baseCase.roiPercent >= 0 ? "+" : "−"}${Math.abs(baseCase.roiPercent).toFixed(0)}%`}
              note={`${formatSignedCurrency(baseCase.netProfit)} net profit if sold then. Not guaranteed.`}
              color={baseCase.roiPercent < 0 ? COLORS.clay : undefined}
            />
            <Stat
              label="Payback"
              value={baseCase.breakevenYears !== null ? `${baseCase.breakevenYears.toFixed(1)} yrs` : "Never"}
              note="Years of cash flow alone to recover the capital invested."
            />
            <Stat label="Capital required" value={formatCurrency(acquisition.totalCapitalRequired)} note="Down payment + closing costs + renovation." />
          </Stats>

          <div className="mt-8">
            <InvestmentBreakdown metrics={metrics} />
          </div>

          <div className="no-print mt-8 flex flex-wrap gap-x-6 gap-y-1">
            <TextAction onClick={() => onNavigate("metrics")}>{planned("Property metrics")}</TextAction>
            <TextAction onClick={() => onNavigate("simulator")}>Optimistic and pessimistic cases</TextAction>
          </div>
        </section>
      </div>
    </div>
  );
}
