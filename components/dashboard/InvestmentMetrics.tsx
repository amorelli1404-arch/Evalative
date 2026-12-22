"use client";

/**
 * components/dashboard/InvestmentMetrics.tsx
 *
 * Task 4: gross/net rental yield, NOI, cap rate, cash-on-cash return, DSCR,
 * equity buildup and total return -- all read from GET /properties/{id}/
 * investment-metrics (routes/investment_metrics.py / core/
 * investment_metrics.py), computed from REAL data only: the connected
 * property's current AVM value, RentCast's real rent estimate, and today's
 * real mortgage rate. Only the down-payment percentage is editable here;
 * everything else is fixed to real data, unlike the fully-editable
 * Investment Scenario Simulator (Task 3) -- that is the deliberate
 * distinction between the two tabs, not an oversight. Nothing here assumes
 * price appreciation; see the footer note.
 */

import { useState } from "react";
import { formatPercent as formatChartPercent } from "../../lib/chartScale";
import SourcedContent from "./SourcedContent";
import { useDebouncedValue } from "./useDebouncedValue";
import { useInvestmentMetricsSource } from "./usePropertyData";
import { COLORS, FONT_FAMILY } from "./theme";
import { ApiError, type InvestmentMetrics as InvestmentMetricsData } from "../../lib/api/client";
import { Eyebrow, Panel, RangeField, SectionTitle, formatCurrency, formatEstimate } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

/** Yields and rates are shown to two decimals here. */
const RATE_DECIMALS = 2;
const formatPercent = (value: number): string => formatChartPercent(value, RATE_DECIMALS);

function MetricStat({
  label, value, definition, color = COLORS.ink,
}: { label: string; value: string; definition: string; color?: string }) {
  return (
    <div>
      <Eyebrow className="mb-1">{label}</Eyebrow>
      <span className="text-xl block mb-1" style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600, letterSpacing: "-0.02em", color }}>
        {value}
      </span>
      <p className="text-[13px] leading-snug" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {definition}
      </p>
    </div>
  );
}

function MetricsPanels({ metrics, isDemo, downPaymentPct }: {
  metrics: InvestmentMetricsData;
  isDemo: boolean;
  downPaymentPct: number;
}) {
  const cashFlowColor = metrics.annual_cash_flow >= 0 ? COLORS.moss : COLORS.clay;

  return (
    <div className="flex flex-col gap-5">
      <Panel tone="accent">
        <Eyebrow className="mb-3">Computed from</Eyebrow>
        <div className="grid sm:grid-cols-3 gap-4 mb-4">
          <MetricStat label="Current value" value={formatEstimate(metrics.current_value_used)} definition={isDemo ? "Demo valuation, from the sample comparables." : "Current automated valuation."} />
          <MetricStat label="Monthly rent" value={formatCurrency(metrics.monthly_rent_used)} definition={isDemo ? "Demo rent estimate." : "RentCast long-term rent estimate."} />
          <MetricStat label="Mortgage rate" value={formatPercent(metrics.mortgage_rate_used_pct)} definition={isDemo ? "The rate in your own assumptions." : "Today's 30-year fixed rate."} />
        </div>
        <p className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          {isDemo
            ? "The down payment is the only input you can change here. The value and rent above are demo figures."
            : "The down payment is the only input you can change here — every other figure above is synced data, not a hypothetical."}{" "}
          Rent estimate confidence:{" "}
          {metrics.rent_estimate_confidence !== null ? `${Math.round(metrics.rent_estimate_confidence * 100)}%` : "—"}.
        </p>
      </Panel>

      <Panel>
        <SectionTitle className="mb-3">Income & yield</SectionTitle>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <MetricStat
            label="Gross rental yield"
            value={formatPercent(metrics.gross_rental_yield_pct)}
            definition="Annual rent ÷ current value. Before any operating costs."
          />
          <MetricStat
            label="Net rental yield"
            value={formatPercent(metrics.net_rental_yield_pct)}
            definition="Net operating income ÷ current value. After operating costs, before debt service."
          />
          <MetricStat
            label="Cap rate"
            value={formatPercent(metrics.cap_rate_pct)}
            definition="Same formula as net rental yield — cap rate and net yield are the same industry calculation, not two different numbers."
          />
          <MetricStat
            label="Annual operating expenses"
            value={formatCurrency(metrics.annual_operating_expenses)}
            definition="Management fee, vacancy allowance, maintenance, property tax and insurance — same assumptions used everywhere else in this platform."
          />
          <MetricStat
            label="Net operating income (NOI)"
            value={formatCurrency(metrics.noi_annual)}
            definition="Annual rent minus annual operating expenses, before any mortgage payment."
          />
        </div>
      </Panel>

      <Panel>
        <SectionTitle className="mb-3">Debt & cash flow</SectionTitle>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <MetricStat
            label="Annual debt service"
            value={formatCurrency(metrics.annual_debt_service)}
            definition={`Mortgage payments at the ${downPaymentPct}% down payment above, and the mortgage rate above.`}
          />
          <MetricStat
            label="Annual cash flow"
            value={formatCurrency(metrics.annual_cash_flow)}
            definition="NOI minus annual debt service — what's left after the mortgage."
            color={cashFlowColor}
          />
          <MetricStat
            label="DSCR"
            value={metrics.dscr !== null ? metrics.dscr.toFixed(2) : "—"}
            definition="NOI ÷ annual debt service. Lenders typically want 1.20 or higher. Shown as — when there's no mortgage payment to divide by."
          />
          <MetricStat
            label="Cash-on-cash return"
            value={formatPercent(metrics.cash_on_cash_return_pct)}
            definition="Annual cash flow ÷ total cash invested (down payment + closing costs)."
          />
          <MetricStat
            label="Total cash invested"
            value={formatCurrency(metrics.total_cash_invested)}
            definition="Down payment plus estimated closing costs."
          />
        </div>
      </Panel>

      <Panel>
        <SectionTitle className="mb-3">
          Longer-term return over {metrics.holding_period_years} years
        </SectionTitle>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <MetricStat
            label="Equity buildup"
            value={formatCurrency(metrics.equity_buildup_holding_period)}
            definition={`Loan principal paid down over ${metrics.holding_period_years} years — not counting any change in property value.`}
          />
          <MetricStat
            label="Total return"
            value={formatPercent(metrics.total_return_pct)}
            definition="Cumulative cash flow plus equity buildup, as a percent of cash invested. Deliberately excludes price appreciation — see note below."
          />
          <MetricStat
            label="IRR"
            value={metrics.irr_pct !== null ? formatPercent(metrics.irr_pct) : "No real solution for this cash flow"}
            definition="Internal rate of return on the cash flow and exit-equity series, assuming no price appreciation."
          />
        </div>
        <p className="text-[13px] mt-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Every figure on this tab assumes the property's value stays exactly where it is today — no appreciation,
          no depreciation. That is deliberate: it keeps this tab a read on cash flow and loan paydown alone,
          without a forecast. For a projection that includes appreciation and lets you edit every assumption,
          see Scenarios.
        </p>
      </Panel>
    </div>
  );
}

export default function InvestmentMetrics({ onNavigate }: PanelProps) {
  const [downPaymentPct, setDownPaymentPct] = useState(20);
  const sourced = useInvestmentMetricsSource(useDebouncedValue(downPaymentPct));
  const { error } = sourced;

  const noRentEstimateYet = error instanceof ApiError && error.status === 409;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <SectionTitle className="mb-1">Investment metrics</SectionTitle>
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          The professional metrics investors actually use — yield, cap rate, cash-on-cash return, DSCR and IRR —
          computed from the property&apos;s valuation and rent estimate, clearly explained.
        </p>
      </div>

      {noRentEstimateYet ? (
        <Panel>
          <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
            No rent estimate is available for this property yet. The next sync cycle fetches one from RentCast
            automatically — this tab never substitutes a fabricated or assumed rent in its place.
          </p>
        </Panel>
      ) : (
        <>
        {/* Outside the figures below, so it stays put while they reload and when they cannot be worked out (no cash invested). */}
        {sourced.source !== "none" && (
          <RangeField label="Down payment" display={`${downPaymentPct}%`} value={downPaymentPct} min={0} max={100} step={5} onChange={setDownPaymentPct} />
        )}
        <SourcedContent sourced={sourced} subject="investment metrics" lines={5} onNavigate={onNavigate}>
          {(metrics, isDemo) => (
            <MetricsPanels metrics={metrics} isDemo={isDemo} downPaymentPct={downPaymentPct} />
          )}
        </SourcedContent>
        </>
      )}
    </div>
  );
}
