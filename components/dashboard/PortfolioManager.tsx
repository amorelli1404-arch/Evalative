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
import { ADDRESS_INPUT_ID } from "./ConnectPropertyCard";
import { describeRequestError } from "../../lib/api/client";
import { useDecisionJournalSource, usePortfolioSource } from "./usePropertyData";
import { COLORS, FONT_FAMILY } from "./theme";
import type { PortfolioProperty, PortfolioSummary } from "../../lib/api/client";
import { DataTable, INPUT_STYLE, Panel, SectionTitle, StatRow, formatCurrency, formatEstimate, formatSignedCurrency, type DataTableColumn } from "./ui";

/** Yields and rates are shown to two decimals here. */
const RATE_DECIMALS = 2;
const formatPercent = (value: number): string => formatChartPercent(value, RATE_DECIMALS);

function SummaryStat({
  label, value, count, total, format = formatCurrency,
}: { label: string; value: number | null; count: number; total: number; format?: (value: number) => string }) {
  return (
    <div>
      <span className="block text-xs uppercase tracking-wide mb-1 lg:min-h-[2rem]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.05em" }}>
        {label}
      </span>
      <span className="text-xl block" style={{ fontFamily: FONT_FAMILY.mono, fontWeight: 600, letterSpacing: "-0.02em", color: COLORS.ink }}>
        {value !== null ? format(value) : "Not available"}
      </span>
      {value !== null && count < total && (
        <span className="text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          From {count} of {total} propert{total === 1 ? "y" : "ies"}; the rest are missing this data.
        </span>
      )}
    </div>
  );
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
      className="w-full px-2 py-1 text-sm border"
      style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
    />
    {error && <span role="alert" className="block mt-1 text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{error}</span>}
    </>
  );
}

function EvaluationCount({ propertyId }: { propertyId: string }) {
  const { data: entries, isLoading } = useDecisionJournalSource(propertyId);
  return <>{isLoading ? "…" : `${entries?.length ?? 0} evaluation${entries?.length === 1 ? "" : "s"}`}</>;
}

function PropertyName({ property }: { property: PortfolioProperty }) {
  return (
    <>
      {property.address_line1}, {property.city}, {property.state}
      {property.data_sync_status !== "synced" && (
        <span className="ml-2 text-xs" style={{ color: COLORS.ochre }}>
          {property.data_sync_status === "pending" ? "Syncing" : property.data_sync_status}
        </span>
      )}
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

function portfolioColumns(onGroupChange?: GroupChangeHandler): DataTableColumn<PortfolioProperty>[] {
  return [
    { key: "property", label: "Property", isRowHeader: true, minWidth: 220, cell: (p) => <PropertyName property={p} /> },
    { key: "group", label: "Group", minWidth: 130, color: COLORS.inkMuted, cell: (p) => (onGroupChange ? <GroupField property={p} onGroupChange={onGroupChange} /> : p.portfolio_group ?? "Ungrouped") },
    { key: "value", label: "Current value", isNumeric: true, color: COLORS.ink, cell: (p) => estimate(p.current_value) },
    { key: "equity", label: "Equity", isNumeric: true, color: COLORS.ink, cell: (p) => estimate(p.estimated_equity) },
    { key: "rent", label: "Monthly rent", isNumeric: true, cell: (p) => money(p.monthly_rent) },
    { key: "cashFlow", label: "Net cash flow", isNumeric: true, cell: (p) => <CashFlow value={p.monthly_net_cash_flow} /> },
    { key: "yield", label: "Gross yield", isNumeric: true, cell: (p) => (p.gross_rental_yield_pct !== null ? formatPercent(p.gross_rental_yield_pct) : "—") },
    { key: "history", label: "History", isNumeric: true, cell: (p) => <EvaluationCount propertyId={p.property_id} /> },
  ];
}

const PORTFOLIO_TABLE_MIN_WIDTH_PX = 900;

/** The address form sits above the portfolio on the same view. */
const focusAddressForm = () => document.getElementById(ADDRESS_INPUT_ID)?.focus();

export default function PortfolioManager() {
  const sourced = usePortfolioSource();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <SectionTitle className="mb-1">Portfolio</SectionTitle>
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Every saved property at a glance: total value, equity, rental income and cash flow.
        </p>
      </div>

      <SourcedContent sourced={sourced} subject="your portfolio" lines={5} onNavigate={focusAddressForm}>
        {(portfolio) =>
          portfolio.properties.length === 0 ? (
            <Panel>
              <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                You haven&apos;t saved any properties yet. Add an address in the form above and it will appear here.
              </p>
            </Panel>
          ) : (
            <PortfolioSummaryView portfolio={portfolio} onGroupChange={sourced.canWrite ? sourced.setPortfolioGroup : undefined} />
          )
        }
      </SourcedContent>
    </div>
  );
}

interface PortfolioSummaryViewProps {
  portfolio: PortfolioSummary;
  /** Left out for demo data, where nothing can be saved. */
  onGroupChange?: GroupChangeHandler;
}

function PortfolioSummaryView({ portfolio, onGroupChange }: PortfolioSummaryViewProps) {
  return (
        <div className="flex flex-col gap-6">
          <Panel tone="accent">
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-5">
              <SummaryStat
                label="Total portfolio value"
                format={formatEstimate}
                value={portfolio.total_portfolio_value}
                count={portfolio.total_portfolio_value_property_count}
                total={portfolio.properties.length}
              />
              <SummaryStat
                label="Total mortgage balance"
                value={portfolio.total_mortgage_balance}
                count={portfolio.total_mortgage_balance_property_count}
                total={portfolio.properties.length}
              />
              <SummaryStat
                label="Total estimated equity"
                format={formatEstimate}
                value={portfolio.total_estimated_equity}
                count={portfolio.total_estimated_equity_property_count}
                total={portfolio.properties.length}
              />
              <SummaryStat
                label="Total monthly rental income"
                value={portfolio.total_monthly_rental_income}
                count={portfolio.total_monthly_rental_income_property_count}
                total={portfolio.properties.length}
              />
              <SummaryStat
                label="Total monthly net cash flow"
                value={portfolio.total_monthly_net_cash_flow}
                count={portfolio.total_monthly_net_cash_flow_property_count}
                total={portfolio.properties.length}
              />
            </div>
          </Panel>

          <div>
            <SectionTitle className="mb-3">Properties</SectionTitle>
            <DataTable
              caption="Saved properties"
              columns={portfolioColumns(onGroupChange)}
              rows={portfolio.properties}
              rowKey={(p) => p.property_id}
              minWidth={PORTFOLIO_TABLE_MIN_WIDTH_PX}
            />
            {onGroupChange && (
              <p className="text-[11px] mt-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Click a property&apos;s group field to label it (e.g. &quot;Rentals&quot;). It is saved as soon as you click away.
              </p>
            )}
          </div>

          <StatRow label="Properties in portfolio" value={portfolio.properties.length} strong />
        </div>
  );
}
