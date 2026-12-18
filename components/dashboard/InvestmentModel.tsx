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

import { useState, type ReactNode } from "react";
import { ASSUMPTION_FIELDS, ASSUMPTION_GROUPS, AssumptionFields, useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { Eyebrow, Figure, INPUT_STYLE, SourceNote, StatRow, TextAction, formatCurrency, formatSignedCurrency } from "./ui";
import { useWorkspaceMetrics } from "./useWorkspaceMetrics";
import type { PanelProps } from "./PremiumDashboard";

type LeverKey = "homeValue" | "monthlyRent" | "interestRatePercent" | "downPaymentPercent";

const RATE_BOUNDS = { min: 2, max: 10, step: 0.125 };
const DOWN_BOUNDS = { min: 0, max: 100, step: 5 };
const PRICE_SLIDER_SPREAD = 0.4;
const RENT_SLIDER_SPREAD = 0.6;
const LENDER_MIN_DSCR = 1.2;

function Lever({
  leverKey, display, min, max, step,
}: { leverKey: LeverKey; display: string; min: number; max: number; step: number }) {
  const { assumptions, setAssumption } = useAssumptions();
  const value = assumptions[leverKey];
  const field = ASSUMPTION_FIELDS[leverKey];
  return (
    <div className="py-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="flex items-baseline justify-between gap-4 mb-2">
        <label htmlFor={`lever-${leverKey}`} className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          {field.label.replace(/ \(.*\)$/, "")}
        </label>
        <span className="text-lg" style={{ fontFamily: FONT_FAMILY.display, color: COLORS.ink }}>{display}</span>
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
          className="ws-range flex-1"
        />
        <input
          type="number"
          aria-label={`${field.label} exact value`}
          value={value}
          step={field.step}
          min={field.min}
          onChange={(e) => setAssumption(leverKey, Math.max(field.min, parseFloat(e.target.value) || 0))}
          className="ws-input w-28 px-2 py-1.5 text-sm border text-right"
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

function Breakdown({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="ws-disclosure" open={defaultOpen} style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <summary className="cursor-pointer list-none flex items-center justify-between py-4 select-none">
        <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, fontWeight: 500 }}>{title}</span>
        <span className="ws-disclosure-mark text-base" aria-hidden="true" style={{ color: COLORS.inkMuted }}>+</span>
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}

export default function InvestmentModel({ onNavigate }: PanelProps) {
  const { assumptions, resetAssumptions } = useAssumptions();
  const { financing, yields, baseCase } = useWorkspaceMetrics();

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
          <Eyebrow>Investment model</Eyebrow>
          <h2 style={{ fontFamily: FONT_FAMILY.display, fontWeight: 500, fontSize: "clamp(1.9rem, 1.4rem + 1.4vw, 2.6rem)", lineHeight: 1.08, color: COLORS.ink }}>
            What does this deal return at your numbers?
          </h2>
        </div>
        <p className="lg:col-span-5 text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Move a lever and every figure — here, on the Overview and in every scenario — updates immediately. Your
          numbers are saved in this browser.
        </p>
      </header>

      <div className="grid lg:grid-cols-12 gap-10 lg:gap-16">
        <section aria-label="Assumptions" className="lg:col-span-5">
          <Eyebrow className="mb-0">Levers</Eyebrow>
          <Lever leverKey="homeValue" display={formatCurrency(assumptions.homeValue)} min={priceBounds.min} max={priceBounds.max} step={5000} />
          <Lever leverKey="monthlyRent" display={`${formatCurrency(assumptions.monthlyRent)}/mo`} min={rentBounds.min} max={rentBounds.max} step={25} />
          <Lever leverKey="interestRatePercent" display={`${assumptions.interestRatePercent.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}%`} {...RATE_BOUNDS} />
          <Lever leverKey="downPaymentPercent" display={`${assumptions.downPaymentPercent}% · ${formatCurrency(downPayment)}`} {...DOWN_BOUNDS} />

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
                Reset every assumption to the sample numbers
              </button>
            </div>
          </details>
        </section>

        <section aria-label="Results" className="lg:col-span-7">
          <div className="pb-6" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
            <Eyebrow>Monthly cash flow</Eyebrow>
            <Figure size="xl" color={cashFlowColor}>{formatSignedCurrency(baseCase.monthlyCashFlow)}</Figure>
            <p className="mt-2 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
              {formatCurrency(assumptions.monthlyRent)} rent − {formatCurrency(financing.totalMonthlyCost)} total monthly cost ·{" "}
              {formatSignedCurrency(baseCase.annualCashFlow)} a year
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3">
            <Output label="Cash-on-cash" value={`${baseCase.cashOnCashReturnPercent.toFixed(1)}%`} note="Annual cash flow ÷ cash invested." />
            <Output label="Gross yield" value={`${yields.grossYieldPercent.toFixed(1)}%`} note="Annual rent ÷ price." />
            <Output label="Net yield" value={`${yields.netYieldPercent.toFixed(1)}%`} note="After tax, insurance, HOA, upkeep." />
            <Output
              label="Debt coverage"
              value={yields.dscr !== null ? `${yields.dscr.toFixed(2)}×` : "No loan"}
              note={`NOI ÷ mortgage. Lenders look for ${LENDER_MIN_DSCR.toFixed(2)}× or more.`}
              color={yields.dscr !== null && yields.dscr < LENDER_MIN_DSCR ? COLORS.clay : undefined}
            />
            <Output
              label={`Return over ${assumptions.holdingYears} yrs`}
              value={`${baseCase.roiPercent >= 0 ? "+" : "−"}${Math.abs(baseCase.roiPercent).toFixed(0)}%`}
              note={`${formatSignedCurrency(baseCase.netProfit)} net profit after a sale.`}
              color={baseCase.roiPercent < 0 ? COLORS.clay : undefined}
            />
            <Output
              label="Break-even"
              value={baseCase.breakevenYears !== null ? `${baseCase.breakevenYears.toFixed(1)} yrs` : "Never"}
              note="Years of cash flow alone to recover the cash invested."
            />
          </div>

          <div className="mt-8">
            <Breakdown title="Acquisition & financing" defaultOpen>
              <StatRow label="Purchase price" value={formatCurrency(assumptions.homeValue)} />
              <StatRow label={`Down payment (${assumptions.downPaymentPercent}%)`} value={formatCurrency(downPayment)} />
              <StatRow label="Renovation budget" value={formatCurrency(assumptions.renovationBudget)} />
              <StatRow label="Total cash invested" value={formatCurrency(baseCase.totalCashInvested)} strong />
              <StatRow label="Loan amount" value={formatCurrency(financing.loanAmount)} />
              <StatRow label={`Monthly mortgage (${assumptions.loanTermYears} yrs)`} value={formatCurrency(financing.monthlyMortgagePayment)} />
              <div className="mt-3">
                <SourceNote>Closing costs are not included in this model; the real-data metrics view includes an estimate of them.</SourceNote>
              </div>
            </Breakdown>
            <Breakdown title="Income & operating costs">
              <StatRow label="Rent" value={`${formatCurrency(assumptions.monthlyRent)}/mo`} />
              <StatRow label="Property tax" value={`${formatCurrency(financing.monthlyPropertyTax)}/mo`} />
              <StatRow label="Insurance" value={`${formatCurrency(financing.monthlyInsurance)}/mo`} />
              <StatRow label="HOA" value={`${formatCurrency(financing.monthlyHoa)}/mo`} />
              <StatRow label="Maintenance" value={`${formatCurrency(financing.monthlyMaintenance)}/mo`} />
              <StatRow label="Net operating income" value={`${formatCurrency(yields.noiAnnual)}/yr`} strong />
              <StatRow label="Annual debt service" value={`${formatCurrency(yields.annualDebtService)}/yr`} />
            </Breakdown>
            <Breakdown title={`At exit, after ${assumptions.holdingYears} years`}>
              <StatRow label={`Projected value (${assumptions.annualAppreciationPercent}%/yr)`} value={formatCurrency(baseCase.projectedValueAtExit)} />
              <StatRow label="Remaining loan" value={formatCurrency(baseCase.remainingLoanBalanceAtExit)} />
              <StatRow label="Equity" value={formatCurrency(baseCase.totalEquityAtExit)} />
              <StatRow label={`Net sale proceeds (after ${assumptions.sellingCostPercent}% selling costs)`} value={formatCurrency(baseCase.netSaleProceedsAtExit)} />
              <StatRow label="Cumulative cash flow" value={formatSignedCurrency(baseCase.annualCashFlow * assumptions.holdingYears)} />
              <StatRow label="Net profit" value={formatSignedCurrency(baseCase.netProfit)} strong color={baseCase.netProfit >= 0 ? COLORS.moss : COLORS.clay} />
            </Breakdown>
          </div>

          <div className="no-print mt-8 flex flex-wrap gap-x-6 gap-y-2">
            <TextAction onClick={() => onNavigate("metrics")}>Compare with real-data metrics</TextAction>
            <TextAction onClick={() => onNavigate("simulator")}>Optimistic & pessimistic cases</TextAction>
          </div>
        </section>
      </div>
    </div>
  );
}
