"use client";

/**
 * components/dashboard/InvestmentMetrics.tsx
 *
 * Task 4: gross/net rental yield, NOI, cap rate, cash-on-cash return, DSCR,
 * equity buildup and total return -- all read from GET /properties/{id}/
 * investment-metrics (routes/investment_metrics.py / core/
 * investment_metrics.py), computed from REAL data only: the connected
 * property's current AVM value, RentCast's real rent estimate, and the
 * latest weekly average mortgage rate. Only the down-payment percentage is editable here;
 * everything else is fixed to real data, unlike the fully-editable
 * Investment Scenario Simulator (Task 3) -- that is the deliberate
 * distinction between the two tabs, not an oversight. Nothing here assumes
 * price appreciation; see the footer note.
 */

import { useState, type ReactNode } from "react";
import { formatPercent as formatChartPercent } from "../../lib/chartScale";
import LookupLine from "./LookupLine";
import RateCredit from "./RateCredit";
import SourcedContent from "./SourcedContent";
import { useDebouncedValue } from "./useDebouncedValue";
import { useInvestmentMetricsSource } from "./usePropertyData";
import { Card, Notice, StatGrid, StatTile, signTone, type Tone } from "./cards";
import { COLORS, SPACE, TYPE } from "./theme";
import { ApiError, type InvestmentMetrics as InvestmentMetricsData } from "../../lib/api/client";
import { formatAsOf } from "../../lib/sourceMeta";
import { useConnectedProperty } from "./AssumptionsContext";
import { Disclosure, RangeField, formatCurrency, formatEstimate } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

/** Yields and rates are shown to two decimals here. */
const RATE_DECIMALS = 2;
const formatPercent = (value: number): string => formatChartPercent(value, RATE_DECIMALS);

interface Metric {
  label: string;
  value: string;
  definition: string;
  tone?: Tone;
}

interface MetricGroupData {
  title: string;
  metrics: Metric[];
}

/** The figures of one group in a strip, with what each one means folded under them. */
function MetricGroup({ title, metrics, children }: MetricGroupData & { children?: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2" style={{ ...TYPE.body, lineHeight: 1.4, fontWeight: 600, color: COLORS.ink }}>{title}</h3>
      <StatGrid label={title} minWidth={150}>
        {metrics.map(({ label, value, tone }) => <StatTile key={label} label={label} tone={tone}>{value}</StatTile>)}
      </StatGrid>
      <Disclosure isOpenInPrint summary="What these figures mean">
        <dl className="grid lg:grid-cols-2 gap-x-8 gap-y-2.5">
          {metrics.map(({ label, definition }) => (
            <div key={label}>
              <dt style={{ fontWeight: 500, color: COLORS.ink }}>{label}</dt>
              <dd>{definition}</dd>
            </div>
          ))}
        </dl>
        {children}
      </Disclosure>
    </div>
  );
}

const incomeMetrics = (metrics: InvestmentMetricsData): Metric[] => [
  { label: "Gross yield", value: formatPercent(metrics.gross_rental_yield_pct), definition: "Annual rent ÷ current value. Before any operating costs." },
  {
    label: "Net yield",
    value: formatPercent(metrics.net_rental_yield_pct),
    definition: "Net operating income ÷ current value. After operating costs, before the mortgage.",
  },
  {
    label: "Cap rate",
    value: formatPercent(metrics.cap_rate_pct),
    definition: "Net operating income ÷ current value. Here that is the same sum as the net yield, so the two always match.",
  },
  {
    label: "Running costs a year",
    value: formatCurrency(metrics.annual_operating_expenses),
    definition: "Management fee, allowance for empty months, maintenance, property tax and insurance. The same figures are used everywhere else in this platform.",
  },
  {
    label: "Net operating income (NOI)",
    value: formatCurrency(metrics.noi_annual),
    definition: "Annual rent minus annual operating expenses, before any mortgage payment.",
  },
];

const debtMetrics = (metrics: InvestmentMetricsData, downPaymentPct: number): Metric[] => [
  {
    label: "Annual debt service",
    value: formatCurrency(metrics.annual_debt_service),
    definition: `A year of mortgage payments, at the ${downPaymentPct}% down payment and the mortgage rate above.`,
  },
  {
    label: "Annual cash flow",
    value: formatCurrency(metrics.annual_cash_flow),
    definition: "Net operating income minus a year of mortgage payments.",
    tone: signTone(metrics.annual_cash_flow),
  },
  {
    label: "DSCR",
    value: metrics.dscr !== null ? metrics.dscr.toFixed(2) : "No loan",
    definition: "Net operating income ÷ a year of mortgage payments. Lenders typically want 1.20 or higher. Not shown when there is no mortgage payment to divide by.",
  },
  {
    label: "Cash-on-cash return",
    value: formatPercent(metrics.cash_on_cash_return_pct),
    definition: "Annual cash flow ÷ total cash invested (down payment + closing costs).",
  },
  { label: "Total cash invested", value: formatCurrency(metrics.total_cash_invested), definition: "Down payment plus estimated closing costs." },
];

const holdMetrics = (metrics: InvestmentMetricsData): Metric[] => [
  {
    label: "Loan paid off",
    value: formatCurrency(metrics.equity_buildup_holding_period),
    definition: `Loan principal paid down over ${metrics.holding_period_years} years, not counting any change in property value.`,
  },
  {
    label: "Total return",
    value: formatPercent(metrics.total_return_pct),
    definition: "All the cash flow plus the loan paid off, as a share of the cash invested. A rise in home prices is not counted: see the note below.",
  },
  {
    label: "Internal rate of return (IRR)",
    value: metrics.irr_pct !== null ? formatPercent(metrics.irr_pct) : "It cannot be worked out from these figures",
    definition: "The average return per year, counting the cash flow and the equity at the end. No rise in home prices is counted.",
  },
];

/** One line when the value and the rent were looked up on the same day, else one each. */
function BasisSources({ valueOn, rentOn, rateOn }: { valueOn: string | null; rentOn: string | null; rateOn: string | null }) {
  const lines = valueOn === rentOn
    ? [{ source: "RentCast value and rent estimates", asOf: valueOn }]
    : [{ source: "RentCast value estimate", asOf: valueOn }, { source: "RentCast rent estimate", asOf: rentOn }];
  return (
    <div className="mt-3">
      {lines.map((line) => <LookupLine key={line.source} {...line} />)}
      <RateCredit asOf={rateOn} />
    </div>
  );
}

/** The figures everything below is worked out from. */
function Basis({ metrics, isDemo }: { metrics: InvestmentMetricsData; isDemo: boolean }) {
  const { marketData } = useConnectedProperty();
  const rateOn = marketData?.mortgage_rate.current_as_of ?? null;
  const rateDate = formatAsOf(rateOn);
  const confidence = metrics.rent_estimate_confidence !== null ? `${Math.round(metrics.rent_estimate_confidence * 100)}%` : "not reported";
  return (
    <div>
      <StatGrid label="Computed from" minWidth={150}>
        <StatTile label="Current value" detail={isDemo ? "Demo valuation, from the sample comparables." : "Current computer estimate."}>{formatEstimate(metrics.current_value_used)}</StatTile>
        <StatTile label="Monthly rent" detail={isDemo ? `Demo rent estimate. Confidence ${confidence}.` : `RentCast long-term rent estimate. Confidence ${confidence}.`}>{formatCurrency(metrics.monthly_rent_used)}</StatTile>
        <StatTile label="Mortgage rate" detail={isDemo ? "The rate in your figures." : `Freddie Mac's average for a 30-year fixed loan${rateDate ? `, ${rateDate}` : ""}.`}>{formatPercent(metrics.mortgage_rate_used_pct)}</StatTile>
      </StatGrid>
      <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        {isDemo
          ? "The down payment is the only input you can change here. The value and rent above are demo figures."
          : "The down payment is the only input you can change here. Every other figure above comes from the sources below."}
      </p>
      {!isDemo && <BasisSources valueOn={marketData?.current_avm_as_of ?? null} rentOn={metrics.rent_estimate_as_of} rateOn={rateOn} />}
    </div>
  );
}

function MetricsPanels({ metrics, isDemo, downPaymentPct }: { metrics: InvestmentMetricsData; isDemo: boolean; downPaymentPct: number }) {
  return (
    <div className={SPACE.stack}>
      <Basis metrics={metrics} isDemo={isDemo} />
      <MetricGroup title="Rent" metrics={incomeMetrics(metrics)} />
      <MetricGroup title="Debt and cash flow" metrics={debtMetrics(metrics, downPaymentPct)} />
      <MetricGroup title={`Longer-term return over ${metrics.holding_period_years} years`} metrics={holdMetrics(metrics)}>
        <p className="mt-3">
          For a projection that includes home price growth and lets you edit every figure, see Best and worst cases.
        </p>
      </MetricGroup>
      <p style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        Every figure in this section assumes the property&apos;s value stays exactly where it is today: no home price growth, no depreciation.
        So this shows only the rent and the loan, with no guess about the future.
      </p>
    </div>
  );
}

export default function InvestmentMetrics({ onNavigate }: PanelProps) {
  const [downPaymentPct, setDownPaymentPct] = useState(20);
  const sourced = useInvestmentMetricsSource(useDebouncedValue(downPaymentPct));
  const { error } = sourced;

  // The service refuses rather than make up a figure it does not have.
  const isFigureMissing = error instanceof ApiError && error.status === 409;

  return (
    <div>
      <p className="mb-4" style={{ ...TYPE.body, color: COLORS.inkMuted }}>The measures investors use, worked out from this property&apos;s value and rent estimate.</p>
      <Card>
        {isFigureMissing ? (
          <Notice title="These measures need a value and a rent estimate">
            At least one of them is not available for this property. We never make up a figure in its place. To work with a rent you enter, use Best and worst cases.
          </Notice>
        ) : (
          <>
            {/* Outside the figures below, so it stays put while they reload and when they cannot be worked out (no cash invested). */}
            {sourced.source !== "none" && (
              <div className="max-w-md">
                <RangeField label="Down payment" display={`${downPaymentPct}%`} value={downPaymentPct} min={0} max={100} step={5} onChange={setDownPaymentPct} />
              </div>
            )}
            <SourcedContent sourced={sourced} subject="investment metrics" lines={5} onNavigate={onNavigate}>
              {(metrics, isDemo) => <MetricsPanels metrics={metrics} isDemo={isDemo} downPaymentPct={downPaymentPct} />}
            </SourcedContent>
          </>
        )}
      </Card>
    </div>
  );
}
