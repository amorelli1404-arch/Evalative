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
import SourcedContent from "./SourcedContent";
import { useDecisionJournalSource, usePortfolioSource } from "./usePropertyData";
import { COLORS, FONT_FAMILY } from "./theme";
import type { PortfolioProperty, PortfolioSummary } from "../../lib/api/client";
import { Panel, SectionTitle, StatRow, formatCurrency, formatSignedCurrency } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

function SummaryStat({
  label, value, count, total,
}: { label: string; value: number | null; count: number; total: number; }) {
  return (
    <div>
      <span className="block text-xs uppercase tracking-wide mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.05em" }}>
        {label}
      </span>
      <span className="text-xl block" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
        {value !== null ? formatCurrency(value) : "Not available"}
      </span>
      {value !== null && count < total && (
        <span className="text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          From {count} of {total} propert{total === 1 ? "y" : "ies"}; the rest are missing this data.
        </span>
      )}
    </div>
  );
}

function PortfolioPropertyRow({
  property, onGroupChange,
}: { property: PortfolioProperty; onGroupChange?: (propertyId: string, group: string | null) => void }) {
  const [groupDraft, setGroupDraft] = useState(property.portfolio_group ?? "");
  const { data: journalEntries, isLoading: journalLoading } = useDecisionJournalSource(property.property_id);

  const commitGroup = () => {
    const trimmed = groupDraft.trim();
    if (!onGroupChange || trimmed === (property.portfolio_group ?? "")) return;
    onGroupChange(property.property_id, trimmed.length > 0 ? trimmed : null);
  };

  const cashFlowColor =
    property.monthly_net_cash_flow === null ? COLORS.inkMuted : property.monthly_net_cash_flow >= 0 ? COLORS.moss : COLORS.clay;

  return (
    <tr style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <td className="px-3 py-2.5 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        {property.address_line1}, {property.city}, {property.state}
        {property.data_sync_status !== "synced" && (
          <span
            className="ml-2 text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded-sm"
            style={{ backgroundColor: COLORS.ochreSoft, color: COLORS.ochre, fontFamily: FONT_FAMILY.body }}
          >
            {property.data_sync_status === "pending" ? "Syncing" : property.data_sync_status}
          </span>
        )}
      </td>
      <td className="px-3 py-2">
        {!onGroupChange ? (
          <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{property.portfolio_group ?? "Ungrouped"}</span>
        ) : <input
          type="text"
          aria-label={`Group for ${property.address_line1}`}
          value={groupDraft}
          onChange={(e) => setGroupDraft(e.target.value)}
          onBlur={commitGroup}
          placeholder="Ungrouped"
          className="w-full px-2 py-1 text-sm rounded-sm border"
          style={{ borderColor: COLORS.hairline, fontFamily: FONT_FAMILY.body, color: COLORS.ink }}
        />}
      </td>
      <td className="px-3 py-2 text-sm text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
        {property.current_value !== null ? formatCurrency(property.current_value) : "—"}
      </td>
      <td className="px-3 py-2 text-sm text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
        {property.estimated_equity !== null ? formatCurrency(property.estimated_equity) : "—"}
      </td>
      <td className="px-3 py-2 text-sm text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
        {property.monthly_rent !== null ? formatCurrency(property.monthly_rent) : "—"}
      </td>
      <td className="px-3 py-2 text-sm text-right" style={{ fontFamily: FONT_FAMILY.mono, color: cashFlowColor }}>
        {property.monthly_net_cash_flow !== null ? formatSignedCurrency(property.monthly_net_cash_flow) : "—"}
      </td>
      <td className="px-3 py-2 text-sm text-right" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
        {property.gross_rental_yield_pct !== null ? formatPercent(property.gross_rental_yield_pct) : "—"}
      </td>
      <td className="px-3 py-2 text-sm text-right" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        {journalLoading ? "…" : `${journalEntries?.length ?? 0} evaluation${journalEntries?.length === 1 ? "" : "s"}`}
      </td>
    </tr>
  );
}

const HEADERS = ["Property", "Group", "Current value", "Equity", "Monthly rent", "Net cash flow", "Gross yield", "History"];

function ConnectFirstPanel({ onNavigate }: { onNavigate: PanelProps["onNavigate"] }) {
  return (
    <Panel>
      <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
        You haven&apos;t saved any properties yet. Connect an address and it will appear here.
      </p>
      <button
        onClick={() => onNavigate("overview")}
        className="mt-3 text-xs underline"
        style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
      >
        Go to the Overview tab to connect a property
      </button>
    </Panel>
  );
}

export default function PortfolioManager({ onNavigate }: PanelProps) {
  const sourced = usePortfolioSource();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <SectionTitle className="mb-1">Portfolio</SectionTitle>
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          Every saved property at a glance: total value, equity, rental income and cash flow.
        </p>
      </div>

      <SourcedContent sourced={sourced} subject="your portfolio" lines={5} onNavigate={onNavigate}>
        {(portfolio) =>
          portfolio.properties.length === 0 ? (
            <ConnectFirstPanel onNavigate={onNavigate} />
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
  onGroupChange?: (propertyId: string, group: string | null) => void;
}

function PortfolioSummaryView({ portfolio, onGroupChange }: PortfolioSummaryViewProps) {
  return (
        <div className="flex flex-col gap-6">
          <Panel tone="gold">
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-5">
              <SummaryStat
                label="Total portfolio value"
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
            <div className="rounded-sm border overflow-x-auto" style={{ borderColor: COLORS.hairline }}>
              <table className="w-full text-left">
                <thead>
                  <tr style={{ backgroundColor: COLORS.hairline }}>
                    {HEADERS.map((h, i) => (
                      <th
                        key={h}
                        className={`px-3 py-2 text-[11px] uppercase tracking-wide font-normal ${i >= 2 ? "text-right" : ""}`}
                        style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {portfolio.properties.map((property) => (
                    <PortfolioPropertyRow key={property.property_id} property={property} onGroupChange={onGroupChange} />
                  ))}
                </tbody>
              </table>
            </div>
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
