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
import { COLORS } from "./theme";
import { ApiError, type InvestmentMetrics as InvestmentMetricsData } from "../../lib/api/client";
import { useInvestmentMetrics } from "../../lib/api/hooks";
import { useAssumptions } from "./AssumptionsContext";
import {
  NothingYet, Panel, RangeField, SectionTitle, SourceNote, Stat, Stats, Text, ViewHeader, cannotLoad,
  CONNECT_LABEL, HAS_DATA_SERVICE, formatCurrency, goToConnectForm,
} from "./ui";
import type { PanelProps } from "./PremiumDashboard";

function formatPercent(value: number): string {
  return `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(2)}%`;
}

function money(value: number): string {
  return `${value < 0 ? "−\u2060" : ""}${formatCurrency(Math.abs(value))}`;
}

function MetricsPanels({ metrics, downPaymentPct, onDownPaymentChange }: {
  metrics: InvestmentMetricsData;
  downPaymentPct: number;
  onDownPaymentChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-col gap-12">
      <Panel tone="gold">
        <SectionTitle className="mb-1">Computed from</SectionTitle>
        <Stats className="mb-6">
          <Stat label="Current value" value={formatCurrency(metrics.current_value_used)} note="Real current AVM value." />
          <Stat label="Monthly rent" value={formatCurrency(metrics.monthly_rent_used)} note="Real RentCast long-term rent estimate." />
          <Stat label="Mortgage rate" value={formatPercent(metrics.mortgage_rate_used_pct)} note="Today's real 30-year-fixed rate." />
        </Stats>
        <RangeField
          label="Down payment"
          display={`${downPaymentPct}%`}
          value={downPaymentPct}
          min={0}
          max={100}
          step={5}
          onChange={onDownPaymentChange}
        />
        <SourceNote>
          This is the only input you can change here. Every other figure above is real, synced data, not a
          hypothetical. Rent estimate confidence:{" "}
          {metrics.rent_estimate_confidence !== null ? `${Math.round(metrics.rent_estimate_confidence * 100)}%` : "not reported"}.
        </SourceNote>
      </Panel>

      <section>
        <SectionTitle className="mb-1">Income and yield</SectionTitle>
        <Stats>
          <Stat label="Gross rental yield" value={formatPercent(metrics.gross_rental_yield_pct)} note="Annual rent ÷ current value. Before any operating costs." />
          <Stat label="Net rental yield" value={formatPercent(metrics.net_rental_yield_pct)} note="Net operating income ÷ current value. After operating costs, before debt service." />
          <Stat label="Cap rate" value={formatPercent(metrics.cap_rate_pct)} note="The same formula as net rental yield. Cap rate and net yield are one industry calculation, not two different numbers." />
          <Stat label="Annual operating expenses" value={formatCurrency(metrics.annual_operating_expenses)} note="Management fee, vacancy allowance, maintenance, property tax and insurance: the same assumptions used everywhere else in this platform." />
          <Stat label="Net operating income (NOI)" value={money(metrics.noi_annual)} note="Annual rent minus annual operating expenses, before any mortgage payment." />
        </Stats>
      </section>

      <section>
        <SectionTitle className="mb-1">Debt and cash flow</SectionTitle>
        <Stats>
          <Stat label="Annual debt service" value={formatCurrency(metrics.annual_debt_service)} note={`Mortgage payments at the ${downPaymentPct}% down payment above, a 30-year term and today's real rate.`} />
          <Stat label="Annual cash flow" value={money(metrics.annual_cash_flow)} note="NOI minus annual debt service: what's left after the mortgage." color={metrics.annual_cash_flow >= 0 ? COLORS.moss : COLORS.clay} />
          <Stat label="DSCR" value={metrics.dscr !== null ? metrics.dscr.toFixed(2) : "No loan"} note="NOI ÷ annual debt service. Lenders typically want 1.20 or higher. Not shown when there's no mortgage payment to divide by." />
          <Stat label="Cash-on-cash return" value={formatPercent(metrics.cash_on_cash_return_pct)} note="Annual cash flow ÷ total cash invested (down payment + closing costs)." color={metrics.cash_on_cash_return_pct < 0 ? COLORS.clay : undefined} />
          <Stat label="Total cash invested" value={formatCurrency(metrics.total_cash_invested)} note="Down payment plus estimated closing costs." />
        </Stats>
      </section>

      <section>
        <SectionTitle className="mb-1">Longer-term return over {metrics.holding_period_years} years</SectionTitle>
        <Stats>
          <Stat label="Equity buildup" value={formatCurrency(metrics.equity_buildup_holding_period)} note={`Loan principal paid down over ${metrics.holding_period_years} years, not counting any change in property value.`} />
          <Stat label="Total return" value={formatPercent(metrics.total_return_pct)} note="Cumulative cash flow plus equity buildup, as a percent of cash invested. Deliberately excludes price appreciation; see the note below." />
          <Stat label="IRR" value={metrics.irr_pct !== null ? formatPercent(metrics.irr_pct) : "No real solution for this cash flow"} note="Internal rate of return on the cash flow and exit-equity series, assuming no price appreciation." />
        </Stats>
        <div className="mt-4">
          <SourceNote>
            Every figure on this tab assumes the property&apos;s value stays exactly where it is today: no appreciation,
            no depreciation. That is deliberate. It keeps this tab a read on cash flow and loan paydown alone,
            computed from your property&apos;s synced data. For a projection that includes appreciation and lets you edit every assumption,
            see Scenarios, Return cases.
          </SourceNote>
        </div>
      </section>
    </div>
  );
}

export default function InvestmentMetrics({ onNavigate }: PanelProps) {
  const { connectedProperty } = useAssumptions();
  const isSynced = connectedProperty.property?.data_sync_status === "synced";
  const [downPaymentPct, setDownPaymentPct] = useState(20);

  const { metrics, error, isLoading } = useInvestmentMetrics(
    connectedProperty.propertyId ?? undefined,
    isSynced,
    downPaymentPct,
  );

  const noRentEstimateYet = error instanceof ApiError && error.status === 409;

  return (
    <div className="flex flex-col gap-10">
      <ViewHeader title={HAS_DATA_SERVICE ? "What do your property's numbers say?" : "Metrics for your own property are planned"}>
        {HAS_DATA_SERVICE
          ? "The metrics investors use (yield, cap rate, cash-on-cash return, DSCR and IRR), computed from your connected property's synced data and explained."
          : "Once this workspace can look up addresses, yield, cap rate, cash-on-cash return, DSCR and IRR for your connected property will stand here. None of that works yet."}
      </ViewHeader>

      {!connectedProperty.propertyId || !isSynced ? (
        <NothingYet action={CONNECT_LABEL} onAction={() => goToConnectForm(onNavigate)}>
          {HAS_DATA_SERVICE
            ? "Connect and sync a property first. These metrics are computed from your property's synced data, not from sample numbers."
            : "This needs a connected property, and this version can't look one up. The investment model shows the same kind of figures for the sample property."}
        </NothingYet>
      ) : isLoading && !error ? (
        <Text>Loading real investment metrics…</Text>
      ) : noRentEstimateYet ? (
        <NothingYet>
          No rent estimate is available for this property yet. The next sync cycle fetches one from RentCast
          automatically. This tab never substitutes a fabricated or assumed rent in its place.
        </NothingYet>
      ) : error || !metrics ? (
        <NothingYet>{cannotLoad("investment metrics", error)}</NothingYet>
      ) : (
        <MetricsPanels metrics={metrics} downPaymentPct={downPaymentPct} onDownPaymentChange={setDownPaymentPct} />
      )}
    </div>
  );
}
