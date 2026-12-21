"use client";

/**
 * components/dashboard/InvestmentModel.tsx
 *
 * The Investment section's live model. Four levers (price, rent, rate,
 * down payment) plus every other assumption write straight into the
 * shared AssumptionsContext, so this view, the Overview and every other
 * section move together. Outputs come from useWorkspaceMetrics -- the
 * tested calculateFinancing / calculateInvestmentScenario /
 * calculateYieldMetrics engines -- never computed inline here.
 */

import { formatPercent, formatSignedPercent } from "../../lib/chartScale";
import { useState } from "react";
import { ASSUMPTION_FIELDS, ASSUMPTION_GROUPS, AssumptionFields, useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import AffordabilityCheck from "./AffordabilityCheck";
import InvestmentBreakdown from "./InvestmentBreakdown";
import MonthlyRentSplit from "./MonthlyRentSplit";
import PurchaseCostBreakdown from "./PurchaseCostBreakdown";
import { Eyebrow, Figure, INPUT_STYLE, TextAction, formatCurrency, formatSignedCurrency, useNumberDraft } from "./ui";
import CapitalVsReturn from "./CapitalVsReturn";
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

function Lever({
  leverKey, display, min, max, step,
}: { leverKey: LeverKey; display: string; min: number; max: number; step: number }) {
  const { assumptions, setAssumption } = useAssumptions();
  const value = assumptions[leverKey];
  const field = ASSUMPTION_FIELDS[leverKey];
  const draft = useNumberDraft({ value, min: field.min, max: field.max, onChange: (v) => setAssumption(leverKey, v) });
  return (
    <div className="py-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2">
        <label htmlFor={`lever-${leverKey}`} className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          {field.label.replace(/ \(.*\)$/, "")}
        </label>
        <span className="text-lg" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>{display}</span>
      </div>
      <div className="flex items-center gap-3">
        <input
          id={`lever-${leverKey}`}
          type="range"
          min={min}
          max={max}
          step={step}
          value={Math.min(max, Math.max(min, value))}
          onChange={(e) => setAssumption(leverKey, parseFloat(e.target.value))}
          className="ws-range flex-1 min-w-0"
        />
        <input
          type="number"
          aria-label={`${field.label} exact value`}
          step={field.step}
          min={field.min}
          max={field.max}
          {...draft}
          className="ws-input w-24 sm:w-28 shrink-0 px-2 py-1.5 text-sm border text-right"
          style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
        />
      </div>
    </div>
  );
}

function Output({ label, value, note, color }: { label: string; value: string; note: string; color?: string }) {
  return (
    <div className="py-5 pr-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <Eyebrow className="mb-1">{label}</Eyebrow>
      <Figure size="md" color={color}>{value}</Figure>
      <p className="mt-1.5 text-[11px] leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{note}</p>
    </div>
  );
}

export default function InvestmentModel({ onNavigate }: PanelProps) {
  const { assumptions, resetAssumptions, connectedProperty } = useAssumptions();
  const isSynced = connectedProperty.property?.data_sync_status === "synced";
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
    <div className="flex flex-col gap-12">
      <header className="grid lg:grid-cols-12 gap-8 items-end">
        <div className="lg:col-span-7">
          <Eyebrow>Investment analysis</Eyebrow>
          <h2 style={{ ...TYPE.viewTitle, color: COLORS.ink }}>
            What does this deal return at your numbers?
          </h2>
        </div>
        <p className="lg:col-span-5 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Move a lever and every figure — here, on the Overview and in every scenario — updates immediately. Your
          numbers are saved in this browser.
        </p>
      </header>

      <div className="grid lg:grid-cols-12 gap-10 lg:gap-16">
        <section aria-label="Assumptions" className="lg:col-span-5 min-w-0">
          <Eyebrow className="mb-0">Levers</Eyebrow>
          <Lever leverKey="homeValue" display={formatCurrency(assumptions.homeValue)} min={priceBounds.min} max={priceBounds.max} step={5000} />
          <Lever leverKey="monthlyRent" display={`${formatCurrency(assumptions.monthlyRent)}/mo`} min={rentBounds.min} max={rentBounds.max} step={25} />
          <Lever leverKey="interestRatePercent" display={`${assumptions.interestRatePercent.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}%`} {...RATE_BOUNDS} />
          <Lever leverKey="downPaymentPercent" display={`${assumptions.downPaymentPercent}% · ${formatCurrency(downPayment)}`} {...DOWN_BOUNDS} />
          <Lever leverKey="vacancyPercent" display={`${assumptions.vacancyPercent}%`} {...VACANCY_BOUNDS} />
          <Lever leverKey="managementPercent" display={`${assumptions.managementPercent}%`} {...MANAGEMENT_BOUNDS} />

          <details className="ws-disclosure mt-6">
            <summary className="cursor-pointer list-none flex items-center gap-2 text-sm select-none" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              <span className="ws-disclosure-mark" aria-hidden="true">+</span>
              Every other assumption
            </summary>
            <div className="mt-5 flex flex-col gap-7">
              {ASSUMPTION_GROUPS.map((group) => (
                <div key={group.title}>
                  <Eyebrow className="mb-3">{group.title}</Eyebrow>
                  <AssumptionFields keys={group.keys} className="grid grid-cols-2 gap-3" />
                </div>
              ))}
              <button type="button" onClick={resetAssumptions} className="no-print ws-link self-start text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Reset every assumption to its starting value
              </button>
            </div>
          </details>
        </section>

        <section aria-label="Results" className="lg:col-span-7 min-w-0">
          <div className="pb-6" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <Eyebrow>Monthly cash flow · after the mortgage</Eyebrow>
            <Figure size="xl" color={cashFlowColor}>{formatSignedCurrency(baseCase.monthlyCashFlow)}</Figure>
            <p className="mt-2 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {formatCurrency(assumptions.monthlyRent)} rent − {formatCurrency(assumptions.monthlyRent - baseCase.monthlyCashFlow)} of mortgage,
              running costs, vacancy and management · {formatSignedCurrency(baseCase.annualCashFlow)} a year
            </p>
          </div>

          <MonthlyRentSplit metrics={metrics} />

          <div className="grid grid-cols-2 sm:grid-cols-3">
            <Output label="Gross yield" value={`${yields.grossYieldPercent.toFixed(1)}%`} note="Full-occupancy rent ÷ price. Before any costs." />
            <Output label="Net yield" value={formatPercent(yields.netYieldPercent)} note="Net operating income ÷ total acquisition cost." />
            <Output label="Cap rate" value={formatPercent(yields.capRatePercent)} note="Net operating income ÷ purchase price. Ignores financing." />
            <Output label="Cash-on-cash" value={formatPercent(baseCase.cashOnCashReturnPercent)} note="Annual cash flow ÷ total capital you put in." color={baseCase.annualCashFlow < 0 ? COLORS.clay : undefined} />
            <Output
              label="Debt coverage"
              value={yields.dscr !== null ? `${yields.dscr.toFixed(2)}×` : "No loan"}
              note={`NOI ÷ mortgage. Lenders look for ${LENDER_MIN_DSCR.toFixed(2)}× or more.`}
              color={yields.dscr !== null && yields.dscr < LENDER_MIN_DSCR ? COLORS.clay : undefined}
            />
            <Output
              label="Break-even occupancy"
              value={yields.breakEvenOccupancyPercent === null ? "—" : yields.breakEvenOccupancyPercent > 100 ? "Never" : `${yields.breakEvenOccupancyPercent.toFixed(0)}%`}
              note={yields.breakEvenOccupancyPercent !== null && yields.breakEvenOccupancyPercent > 100 ? "Even fully let, rent doesn't cover costs and the mortgage." : "Share of the year it must be let to cover costs and the mortgage."}
              color={yields.breakEvenOccupancyPercent !== null && yields.breakEvenOccupancyPercent > 100 ? COLORS.clay : undefined}
            />
            <Output
              label={`Projected return · ${assumptions.holdingYears} yrs`}
              value={formatSignedPercent(baseCase.roiPercent, 0)}
              note={`${formatSignedCurrency(baseCase.netProfit)} net profit if sold then. Not guaranteed.`}
              color={baseCase.netProfit < 0 ? COLORS.clay : undefined}
            />
            <Output
              label="Payback"
              value={baseCase.breakevenYears !== null ? `${baseCase.breakevenYears.toFixed(1)} yrs` : "Never"}
              note="Years of cash flow alone to recover the capital invested."
            />
            <Output label="Capital required" value={formatCurrency(acquisition.totalCapitalRequired)} note="Down payment + closing costs + renovation." />
          </div>

          <CapitalVsReturn summary={metrics.capitalReturn} />

          <PurchaseCostBreakdown />

          <div className="mt-10">
            <AffordabilityCheck />
          </div>

          <div className="mt-8">
            <InvestmentBreakdown metrics={metrics} />
          </div>

          <div className="no-print mt-8 flex flex-wrap gap-x-6 gap-y-2">
            {isSynced ? (
              <TextAction onClick={() => onNavigate("metrics")}>Compare with this property&apos;s synced data</TextAction>
            ) : (
              <TextAction onClick={() => onNavigate("properties")}>{connectedProperty.propertyId ? "See this property's sync status" : "Connect a property for real-data metrics"}</TextAction>
            )}
            <TextAction onClick={() => onNavigate("simulator")}>Optimistic & pessimistic cases</TextAction>
          </div>
        </section>
      </div>
    </div>
  );
}
