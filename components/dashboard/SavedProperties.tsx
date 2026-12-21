"use client";

/**
 * components/dashboard/SavedProperties.tsx
 *
 * Properties saved in this browser: save the workspace's current figures
 * under a name, open one back into the workspace, and compare them all.
 * These are the user's own figures -- labelled as such, never as synced or
 * market data. Rules and arithmetic: lib/localPortfolio.ts.
 */

import { useEffect, useState } from "react";
import { MAX_LOCAL_PROPERTIES, MAX_LOCATION_LENGTH, MAX_NAME_LENGTH, matchesSaved, type LocalPortfolioRow } from "../../lib/localPortfolio";
import { leadCounts, type RankMetric } from "../../lib/propertyComparison";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS, FONT_FAMILY } from "./theme";
import { DataTable, INPUT_STYLE, Panel, PrimaryButton, SectionHeader, SourceNote, StatRow, formatCurrency, formatPercent, formatSignedCurrency } from "./ui";
import { useLocalPortfolio } from "./useLocalPortfolio";

const METRIC_WORDS: Record<RankMetric, string> = {
  value: "highest value",
  valuePerSqft: "lowest price per sq ft",
  grossYieldPercent: "highest gross yield",
  monthlyCashFlow: "best monthly cash flow",
  monthlyRent: "highest rent",
  equity: "most equity",
};

const dash = "—";
const money = (value: number | null) => (value === null ? dash : formatCurrency(value));
const signed = (value: number | null) => (value === null ? dash : formatSignedCurrency(value));
const percent = (value: number | null) => (value === null ? dash : formatPercent(value));

export default function SavedProperties() {
  const { assumptions, applyAssumptions, connectedProperty } = useAssumptions();
  const portfolio = useLocalPortfolio();
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingOpenId, setPendingOpenId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const isOnSample = connectedProperty.propertyId === null;

  // Opening from a connected property first returns to the sample workspace,
  // so a saved snapshot never overwrites a connected property's own figures.
  useEffect(() => {
    if (pendingOpenId === null || !isOnSample) return;
    const target = portfolio.properties.find((property) => property.id === pendingOpenId);
    if (target) applyAssumptions(target.assumptions);
    setPendingOpenId(null);
  }, [pendingOpenId, isOnSample, portfolio.properties, applyAssumptions]);

  const open = (id: string) => {
    setPendingOpenId(id);
    if (!isOnSample) connectedProperty.disconnect();
  };

  const save = () => {
    const error = portfolio.add(name, location, assumptions);
    setFormError(error);
    if (error === null) {
      setName("");
      setLocation("");
    }
  };

  const showingId = isOnSample ? portfolio.properties.find((property) => matchesSaved(property, assumptions))?.id ?? null : null;
  const leaders = leadCounts(portfolio.rows).filter((lead) => lead.metrics.length > 0);
  const { totals } = portfolio;
  const isFull = portfolio.properties.length >= MAX_LOCAL_PROPERTIES;

  return (
    <section aria-label="Properties saved in this browser">
      <SectionHeader
        title="Saved in this browser"
        description="Keep several properties side by side using your own figures. Set the price, rent and loan in the workspace, then save them here under a name."
      />

      <div className="flex flex-wrap items-end gap-3 mb-2">
        <label className="block grow max-w-xs">
          <span className="block mb-1.5 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Name or address</span>
          <input type="text" value={name} maxLength={MAX_NAME_LENGTH} disabled={isFull} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") save(); }} className="ws-input w-full px-2.5 py-2 text-sm border" style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }} />
        </label>
        <label className="block grow max-w-xs">
          <span className="block mb-1.5 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>City and state (optional)</span>
          <input type="text" value={location} maxLength={MAX_LOCATION_LENGTH} disabled={isFull} onChange={(event) => setLocation(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") save(); }} className="ws-input w-full px-2.5 py-2 text-sm border" style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }} />
        </label>
        <PrimaryButton onClick={save} disabled={isFull}>Save the current figures</PrimaryButton>
      </div>
      <p className="text-xs mb-6" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Saves {formatCurrency(assumptions.homeValue)} at {formatCurrency(assumptions.monthlyRent)}/mo rent and every other figure now in the workspace.
        {isFull ? ` Up to ${MAX_LOCAL_PROPERTIES} properties can be kept; remove one to add another.` : ""}
      </p>
      {formError && <p role="alert" className="text-xs mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>{formError}</p>}

      {portfolio.rows.length === 0 ? (
        <Panel>
          <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Nothing saved yet. Your saved properties and their totals will appear here.</p>
        </Panel>
      ) : (
        <>
          <DataTable<LocalPortfolioRow>
            caption="Properties saved in this browser"
            rows={portfolio.rows}
            rowKey={(row) => row.id}
            mobile="stack"
            isRowEmphasised={(row) => row.id === showingId}
            columns={[
              {
                key: "name",
                label: "Property",
                isRowHeader: true,
                cell: (row) => (
                  <span className="block">
                    <span className="block" style={{ color: COLORS.ink }}>{row.address}</span>
                    <span className="block text-xs mt-0.5" style={{ color: COLORS.inkMuted }}>
                      {[row.location, row.id === showingId ? "in the workspace now" : "your figures"].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                ),
              },
              { key: "value", label: "Value", isNumeric: true, cell: (row) => money(row.value) },
              { key: "equity", label: "Equity", isNumeric: true, cell: (row) => money(row.equity) },
              { key: "rent", label: "Rent / mo", isNumeric: true, cell: (row) => money(row.monthlyRent) },
              { key: "cashFlow", label: "Cash flow / mo", isNumeric: true, cell: (row) => <span style={{ color: row.monthlyCashFlow !== null && row.monthlyCashFlow < 0 ? COLORS.clay : undefined }}>{signed(row.monthlyCashFlow)}</span> },
              { key: "yield", label: "Gross yield", isNumeric: true, cell: (row) => percent(row.grossYieldPercent) },
              { key: "cap", label: "Cap rate", isNumeric: true, cell: (row) => percent(row.capRatePercent) },
              { key: "coc", label: "Cash-on-cash", isNumeric: true, cell: (row) => percent(row.cashOnCashPercent) },
              {
                key: "actions",
                label: "Actions",
                isNumeric: true,
                cell: (row) => (
                  <span className="inline-flex flex-wrap justify-end gap-x-3 gap-y-1 text-xs" style={{ fontFamily: FONT_FAMILY.body }}>
                    {row.id !== showingId && <button type="button" className="ws-link" onClick={() => open(row.id)}>Open</button>}
                    {row.id !== showingId && <button type="button" className="ws-link" onClick={() => portfolio.update(row.id, assumptions)}>Replace with current figures</button>}
                    {confirmRemoveId === row.id ? (
                      <>
                        <button type="button" className="ws-link" style={{ color: COLORS.clay }} onClick={() => { portfolio.remove(row.id); setConfirmRemoveId(null); }}>Yes, remove</button>
                        <button type="button" className="ws-link" onClick={() => setConfirmRemoveId(null)}>Keep</button>
                      </>
                    ) : (
                      <button type="button" className="ws-link" onClick={() => setConfirmRemoveId(row.id)}>Remove</button>
                    )}
                  </span>
                ),
              },
            ]}
          />

          <div className="grid lg:grid-cols-2 gap-6 mt-6">
            <Panel tone="accent">
              <p className="text-sm mb-2" style={{ fontFamily: FONT_FAMILY.body, fontWeight: 600, color: COLORS.ink }}>
                {totals.count} {totals.count === 1 ? "property" : "properties"} together
              </p>
              <StatRow label="Total value" value={formatCurrency(totals.totalValue)} />
              <StatRow label="Total loans" value={formatCurrency(totals.totalLoans)} />
              <StatRow label="Total equity" value={formatCurrency(totals.totalEquity)} strong />
              <StatRow label="Loans as a share of value" value={percent(totals.loanToValuePercent)} />
              <StatRow label="Rent per month" value={formatCurrency(totals.monthlyRent)} />
              <StatRow label="Cash flow per month" value={formatSignedCurrency(totals.monthlyCashFlow)} strong />
              <StatRow label="Gross yield overall" value={percent(totals.grossYieldPercent)} />
              <StatRow label="Cash needed to buy them all" value={formatCurrency(totals.capitalRequired)} />
            </Panel>
            <Panel>
              <p className="text-sm mb-2" style={{ fontFamily: FONT_FAMILY.body, fontWeight: 600, color: COLORS.ink }}>How they compare</p>
              {portfolio.rows.length < 2 ? (
                <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Save a second property to see which one leads on what.</p>
              ) : leaders.length === 0 ? (
                <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>No property leads on any measure: the figures are tied.</p>
              ) : (
                <ul className="text-sm list-disc pl-5 space-y-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                  {leaders.map((lead) => (
                    <li key={lead.id}><strong>{lead.address}</strong>: {lead.metrics.map((metric) => METRIC_WORDS[metric]).join(", ")}.</li>
                  ))}
                </ul>
              )}
              {totals.negativeCashFlowCount > 0 && (
                <p className="text-sm mt-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>
                  {totals.negativeCashFlowCount} of {totals.count} cost more each month than the rent brings in.
                </p>
              )}
            </Panel>
          </div>
        </>
      )}

      <div className="mt-4">
        <SourceNote>
          {portfolio.isKept
            ? "Kept in this browser only: not synced, not backed up, and not visible on another device."
            : "Your browser is not allowing these to be kept, so the list lasts for this visit only."}{" "}
          Every figure is calculated from the numbers you saved, not from market data. Opening a saved property replaces the figures in the sample workspace.
        </SourceNote>
      </div>
    </section>
  );
}
