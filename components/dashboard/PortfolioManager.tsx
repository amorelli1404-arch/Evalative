"use client";

/**
 * components/dashboard/PortfolioManager.tsx
 *
 * Task 6: the Portfolio Manager. Reads GET /portfolio (routes/portfolio.py),
 * which aggregates every property the signed-in user owns from real
 * current-state data only: no new vendor API calls, no hypothetical
 * numbers. Unlike every other tab in this dashboard, this one is NOT
 * scoped to AssumptionsContext's single "connected property"; it shows
 * the whole portfolio at once, which is the point of the feature.
 *
 * "Track historical evaluation results" (the last Task 6 requirement) is
 * satisfied by reusing the existing (previously unconsumed anywhere in
 * the frontend) useDecisionJournal hook per property: a real evaluation
 * count, not a new data source.
 */

import { useState } from "react";
import { COLORS, FONT_FAMILY } from "./theme";
import type { PortfolioProperty } from "../../lib/api/client";
import { useDecisionJournal, usePortfolio } from "../../lib/api/hooks";
import { CONNECT_LABEL, HAS_DATA_SERVICE, INPUT_STYLE, NothingYet, Panel, SectionTitle, SourceNote, Stat, Stats, StatRow, TableScroll, Td, Text, Th, ViewHeader, cannotLoad, formatCurrency, formatSignedCurrency, goToConnectForm } from "./ui";
import type { PanelProps } from "./PremiumDashboard";

function formatPercent(value: number): string {
  return `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(2)}%`;
}

function SummaryStat({
  label, value, count, total,
}: { label: string; value: number | null; count: number; total: number; }) {
  return (
    <Stat
      label={label}
      value={value === null ? "Not available" : value < 0 ? formatSignedCurrency(value) : formatCurrency(value)}
      note={value !== null && count < total ? `From ${count} of ${total} properties. The rest are missing this data.` : undefined}
    />
  );
}

function PortfolioPropertyRow({
  property, onGroupChange,
}: { property: PortfolioProperty; onGroupChange: (propertyId: string, group: string | null) => void }) {
  const [groupDraft, setGroupDraft] = useState(property.portfolio_group ?? "");
  const { entries: journalEntries, isLoading: journalLoading } = useDecisionJournal(property.property_id);

  const commitGroup = () => {
    const trimmed = groupDraft.trim();
    if (trimmed === (property.portfolio_group ?? "")) return;
    onGroupChange(property.property_id, trimmed.length > 0 ? trimmed : null);
  };

  const cashFlowColor =
    property.monthly_net_cash_flow === null ? COLORS.inkMuted : property.monthly_net_cash_flow >= 0 ? COLORS.moss : COLORS.clay;

  const address = `${property.address_line1}, ${property.city}, ${property.state}`;
  return (
    <tr className="ws-row">
      <Td align="left" color={COLORS.ink}>
        {address}
        {property.data_sync_status !== "synced" && (
          <span className="ml-2 rounded-sm px-1.5 py-0.5 text-[13px] font-semibold" style={{ backgroundColor: COLORS.ochreSoft, color: COLORS.ochre }}>
            {property.data_sync_status === "pending" ? "Syncing" : property.data_sync_status}
          </span>
        )}
      </Td>
      <td className="py-2 pr-5">
        <input
          type="text"
          value={groupDraft}
          onChange={(e) => setGroupDraft(e.target.value)}
          onBlur={commitGroup}
          placeholder="Ungrouped"
          aria-label={`Group for ${address}`}
          className="ws-input w-36 border px-2.5"
          style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
        />
      </td>
      <Td color={COLORS.ink}>{property.current_value !== null ? formatCurrency(property.current_value) : "—"}</Td>
      <Td>{property.estimated_equity !== null ? formatCurrency(property.estimated_equity) : "—"}</Td>
      <Td>{property.monthly_rent !== null ? formatCurrency(property.monthly_rent) : "—"}</Td>
      <Td color={cashFlowColor}>{property.monthly_net_cash_flow !== null ? formatSignedCurrency(property.monthly_net_cash_flow) : "—"}</Td>
      <Td color={COLORS.ink}>{property.gross_rental_yield_pct !== null ? formatPercent(property.gross_rental_yield_pct) : "—"}</Td>
      <Td>{journalLoading ? "…" : `${journalEntries?.length ?? 0} evaluation${journalEntries?.length === 1 ? "" : "s"}`}</Td>
    </tr>
  );
}

const HEADERS = ["Property", "Group", "Current value", "Equity", "Monthly rent", "Net cash flow", "Gross yield", "History"];

export default function PortfolioManager({ onNavigate }: PanelProps) {
  const { portfolio, error, isLoading, setPortfolioGroup } = usePortfolio();
  const total = portfolio?.properties.length ?? 0;

  return (
    <div className="flex flex-col gap-10">
      <ViewHeader title="Your portfolio at a glance">
        {HAS_DATA_SERVICE
          ? "Every connected property: total value, equity, rental income and cash flow, all derived from the properties you've saved."
          : "Planned. The total value, equity, rental income and cash flow of every property you connect will stand here together."}
      </ViewHeader>

      {isLoading && !error ? (
        <Text>Loading your portfolio…</Text>
      ) : error || !portfolio ? (
        <NothingYet>{cannotLoad("your portfolio", error)}</NothingYet>
      ) : total === 0 ? (
        <NothingYet action={CONNECT_LABEL} onAction={() => goToConnectForm(onNavigate)}>
          Connect and sync at least one real property first. Your portfolio is built entirely from your actual
          connected properties, not sample numbers.
        </NothingYet>
      ) : (
        <>
          <Panel tone="gold">
            <Stats>
              <SummaryStat label="Total portfolio value" value={portfolio.total_portfolio_value} count={portfolio.total_portfolio_value_property_count} total={total} />
              <SummaryStat label="Total mortgage balance" value={portfolio.total_mortgage_balance} count={portfolio.total_mortgage_balance_property_count} total={total} />
              <SummaryStat label="Total estimated equity" value={portfolio.total_estimated_equity} count={portfolio.total_estimated_equity_property_count} total={total} />
              <SummaryStat label="Total monthly rental income" value={portfolio.total_monthly_rental_income} count={portfolio.total_monthly_rental_income_property_count} total={total} />
              <SummaryStat label="Total monthly net cash flow" value={portfolio.total_monthly_net_cash_flow} count={portfolio.total_monthly_net_cash_flow_property_count} total={total} />
            </Stats>
          </Panel>

          <section>
            <SectionTitle>Properties</SectionTitle>
            <TableScroll label="Properties in your portfolio">
              <table className="text-sm" style={{ fontFamily: FONT_FAMILY.body }}>
                <thead>
                  <tr>
                    {HEADERS.map((h, i) => (
                      <Th key={h} align={i >= 2 ? "right" : "left"}>{h}</Th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {portfolio.properties.map((property) => (
                    <PortfolioPropertyRow key={property.property_id} property={property} onGroupChange={setPortfolioGroup} />
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <div className="mt-3">
              <SourceNote>
                Click a property&apos;s group field to label it (e.g. &quot;Rentals&quot;). It is saved as soon as you click
                away.
              </SourceNote>
            </div>
          </section>

          <StatRow label="Properties in portfolio" value={total} strong />
        </>
      )}
    </div>
  );
}
