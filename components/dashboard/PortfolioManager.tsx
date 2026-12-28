"use client";

/**
 * components/dashboard/PortfolioManager.tsx
 *
 * Task 6: the Portfolio Manager. Reads GET /portfolio (routes/portfolio.py),
 * which aggregates every property the signed-in user owns from real
 * current-state data only -- no new vendor API calls, no hypothetical
 * numbers. Unlike every other tab in this dashboard, this one is NOT
 * scoped to AssumptionsContext's single "connected property" -- it shows
 * the whole portfolio at once, which is the point of the feature.
 *
 * "Track historical evaluation results" (the last Task 6 requirement) is
 * satisfied by reusing the existing (previously unconsumed anywhere in
 * the frontend) useDecisionJournal hook per property -- a real evaluation
 * count, not a new data source.
 */

import { useState } from "react";
import { formatPercent as formatChartPercent } from "../../lib/chartScale";
import SourcedContent from "./SourcedContent";
import { focusAddressForm } from "./ConnectPropertyCard";
import { describeRequestError } from "../../lib/api/client";
import { useDecisionJournalSource, usePortfolioSource } from "./usePropertyData";
import { AccountSourceLine, LookupDate, useLookupDates, type LookupDates } from "./AccountLookups";
import { Card, StatGrid, StatTile, signTone } from "./cards";
import { EmptyState, Skeleton, SkeletonShape } from "./states";
import { COLORS, TYPE } from "./theme";
import type { PortfolioProperty, PortfolioSummary } from "../../lib/api/client";
import { DataTable, INPUT_STYLE, formatCurrency, formatEstimate, formatSignedCurrency, type DataTableColumn } from "./ui";
import printTable from "./printTable.module.css";

/** Yields and rates are shown to two decimals here. */
const RATE_DECIMALS = 2;
const formatPercent = (value: number): string => formatChartPercent(value, RATE_DECIMALS);

/** How many properties a total is counted from, when that is not all of them. */
function coverage(value: number | null, count: number, total: number): string | undefined {
  if (value === null || count >= total) return undefined;
  return `From ${count} of ${total} propert${total === 1 ? "y" : "ies"}; the rest are missing this data.`;
}

type GroupChangeHandler = (propertyId: string, group: string | null) => Promise<unknown>;

function GroupField({ property, onGroupChange }: { property: PortfolioProperty; onGroupChange: GroupChangeHandler }) {
  const [groupDraft, setGroupDraft] = useState(property.portfolio_group ?? "");
  const [error, setError] = useState<string | null>(null);

  const commitGroup = async () => {
    const trimmed = groupDraft.trim();
    if (trimmed === (property.portfolio_group ?? "")) return;
    setError(null);
    try {
      await onGroupChange(property.property_id, trimmed.length > 0 ? trimmed : null);
    } catch (err) {
      setGroupDraft(property.portfolio_group ?? "");
      setError(`Not saved. ${describeRequestError(err)}`);
    }
  };

  return (
    <>
    <input
      type="text"
      aria-label={`Group for ${property.address_line1}`}
      value={groupDraft}
      onChange={(e) => setGroupDraft(e.target.value)}
      onBlur={() => { void commitGroup(); }}
      placeholder="Ungrouped"
      className="ws-input w-full min-w-[120px] px-2.5 h-10 border"
      style={{ ...INPUT_STYLE, ...TYPE.caption }}
    />
    {error && <span role="alert" className="block mt-1" style={{ ...TYPE.source, color: COLORS.clay }}>{error}</span>}
    </>
  );
}

function EvaluationCount({ propertyId }: { propertyId: string }) {
  const { data: entries, isLoading } = useDecisionJournalSource(propertyId);
  return <>{isLoading ? "…" : `${entries?.length ?? 0} evaluation${entries?.length === 1 ? "" : "s"}`}</>;
}

/** `date` is left out for sample data, which was never looked up. */
function PropertyName({ property, date }: { property: PortfolioProperty; date?: string | null }) {
  return (
    <>
      {property.address_line1}, {property.city}, {property.state}
      {property.data_sync_status !== "synced" && (
        <span className="ml-2 whitespace-nowrap" style={{ ...TYPE.source, color: COLORS.ochre }}>
          {property.data_sync_status === "pending" ? "Loading" : "Update failed"}
        </span>
      )}
      {date !== undefined && property.data_sync_status === "synced" && <LookupDate date={date} />}
    </>
  );
}

/** A net cash flow in green or red; a missing one as a plain dash. */
function CashFlow({ value }: { value: number | null }) {
  if (value === null) return <>—</>;
  return <span style={{ color: value >= 0 ? COLORS.moss : COLORS.clay }}>{formatSignedCurrency(value)}</span>;
}

const money = (value: number | null) => (value !== null ? formatCurrency(value) : "—");
const estimate = (value: number | null) => (value !== null ? formatEstimate(value) : "—");

function portfolioColumns(onGroupChange?: GroupChangeHandler, dateOf?: LookupDates["dateOf"]): DataTableColumn<PortfolioProperty>[] {
  return [
    { key: "property", label: "Property", isRowHeader: true, minWidth: 220, cell: (p) => <PropertyName property={p} date={dateOf?.(p.property_id)} /> },
    { key: "group", label: "Group", minWidth: 130, color: COLORS.inkMuted, cell: (p) => (onGroupChange ? <GroupField property={p} onGroupChange={onGroupChange} /> : p.portfolio_group ?? "Ungrouped") },
    { key: "value", label: "Current value", isNumeric: true, color: COLORS.ink, cell: (p) => estimate(p.current_value) },
    { key: "equity", label: "Equity", isNumeric: true, color: COLORS.ink, cell: (p) => estimate(p.estimated_equity) },
    { key: "rent", label: "Monthly rent", isNumeric: true, cell: (p) => money(p.monthly_rent) },
    { key: "cashFlow", label: "Cash flow", isNumeric: true, cell: (p) => <CashFlow value={p.monthly_net_cash_flow} /> },
    { key: "yield", label: "Gross yield", isNumeric: true, cell: (p) => (p.gross_rental_yield_pct !== null ? formatPercent(p.gross_rental_yield_pct) : "—") },
    { key: "history", label: "History", isNumeric: true, cell: (p) => <EvaluationCount propertyId={p.property_id} /> },
  ];
}

const PORTFOLIO_TABLE_MIN_WIDTH_PX = 900;

/** All six totals on one row on a laptop, and two to a row on most phones. */
const STAT_MIN_WIDTH_PX = 150;

const LOADING = (
  <Skeleton label="Loading the portfolio">
    <SkeletonShape variant="strip" columns={5} />
    <SkeletonShape variant="table" rows={3} columns={6} />
  </Skeleton>
);

export default function PortfolioManager() {
  const sourced = usePortfolioSource();
  return (
    <Card titleId="portfolio-title" title="Portfolio" description="Every property saved to your account: total value, equity, rental income and cash flow.">
      <SourcedContent sourced={sourced} subject="your portfolio" skeleton={LOADING} onNavigate={focusAddressForm}>
        {(portfolio, isDemo) =>
          portfolio.properties.length === 0 ? (
            <EmptyState title="No properties saved to your account yet">Analyze an address in the form above and it appears here.</EmptyState>
          ) : (
            <PortfolioSummaryView portfolio={portfolio} isDemo={isDemo} onGroupChange={sourced.canWrite ? sourced.setPortfolioGroup : undefined} />
          )
        }
      </SourcedContent>
    </Card>
  );
}

function PortfolioTotals({ portfolio }: { portfolio: PortfolioSummary }) {
  const total = portfolio.properties.length;
  const cashFlow = portfolio.total_monthly_net_cash_flow;
  const figures = [
    { label: "Total portfolio value", value: portfolio.total_portfolio_value, count: portfolio.total_portfolio_value_property_count, format: formatEstimate },
    { label: "Total mortgage balance", value: portfolio.total_mortgage_balance, count: portfolio.total_mortgage_balance_property_count, format: formatCurrency },
    { label: "Total estimated equity", value: portfolio.total_estimated_equity, count: portfolio.total_estimated_equity_property_count, format: formatEstimate },
    { label: "Total monthly rental income", value: portfolio.total_monthly_rental_income, count: portfolio.total_monthly_rental_income_property_count, format: formatCurrency },
  ];
  return (
    <StatGrid label="The portfolio in total" minWidth={STAT_MIN_WIDTH_PX}>
      <StatTile label="Properties in portfolio">{total}</StatTile>
      {figures.map(({ label, value, count, format }) => (
        <StatTile key={label} label={label} detail={coverage(value, count, total)}>{value === null ? "Not available" : format(value)}</StatTile>
      ))}
      <StatTile label="Total monthly net cash flow" tone={cashFlow === null ? "neutral" : signTone(cashFlow)} detail={coverage(cashFlow, portfolio.total_monthly_net_cash_flow_property_count, total)}>
        {cashFlow === null ? "Not available" : formatSignedCurrency(cashFlow)}
      </StatTile>
    </StatGrid>
  );
}

interface PortfolioSummaryViewProps {
  portfolio: PortfolioSummary;
  isDemo: boolean;
  /** Left out for sample data, where nothing can be saved. */
  onGroupChange?: GroupChangeHandler;
}

function PortfolioSummaryView({ portfolio, isDemo, onGroupChange }: PortfolioSummaryViewProps) {
  const { dateOf, oldest } = useLookupDates();
  return (
    <div className="flex flex-col gap-6">
      <PortfolioTotals portfolio={portfolio} />
      <div className={printTable.fitsPaper}>
        <DataTable
          caption="Saved properties"
          columns={portfolioColumns(onGroupChange, isDemo ? undefined : dateOf)}
          rows={portfolio.properties}
          rowKey={(p) => p.property_id}
          minWidth={PORTFOLIO_TABLE_MIN_WIDTH_PX}
        />
        {!isDemo && <AccountSourceLine className="mt-3" oldest={oldest} />}
        {onGroupChange && (
          <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
            Click a property&apos;s group field to label it (e.g. &quot;Rentals&quot;). It is saved as soon as you click away.
          </p>
        )}
      </div>
    </div>
  );
}
