"use client";

/**
 * components/dashboard/MyProperties.tsx
 *
 * The landing view of My Properties: every property the user can work on
 * (the sample one included), which one the workspace is analysing, a form to
 * add another, and the portfolio totals. Only real saved properties are
 * listed here; demo homes appear in the portfolio below, labelled, and can
 * never be opened.
 */

import { buildPropertyList, canAddProperty, type PropertyListRow, type PropertyListStatus } from "../../lib/propertyList";
import { WORKSPACE_ANCHORS } from "../../lib/workspaceNav";
import { useConnectedProperty } from "./AssumptionsContext";
import ConnectPropertyCard from "./ConnectPropertyCard";
import PortfolioManager from "./PortfolioManager";
import PropertyFactsEditor from "./PropertyFactsEditor";
import PropertyManagement from "./PropertyManagement";
import SavedProperties from "./SavedProperties";
import { ErrorState, LoadingState, StatusDot } from "./states";
import { COLORS, FONT_FAMILY } from "./theme";
import { DataTable, SectionHeader, TextAction, formatEstimate, formatSignedCurrency } from "./ui";
import { usePortfolioSource, usePropertiesSource } from "./usePropertyData";
import type { PanelProps } from "./PremiumDashboard";

export const STATUS_COLOR: Record<PropertyListStatus, string> = {
  sample: COLORS.ochre,
  pending: COLORS.ochre,
  synced: COLORS.moss,
  failed: COLORS.clay,
};

function PropertyName({ row }: { row: PropertyListRow }) {
  return (
    <span className="block">
      <span className="block" style={{ color: COLORS.ink }}>{row.title}</span>
      <span className="block text-xs mt-0.5" style={{ color: COLORS.inkMuted }}>
        {row.kind === "sample" ? "A demonstration home with figures you can change" : row.locality}
      </span>
    </span>
  );
}

export function PropertyTable({ rows, onOpen }: { rows: PropertyListRow[]; onOpen: (row: PropertyListRow) => void }) {
  return (
    <DataTable
      caption="Your properties"
      rows={rows}
      rowKey={(row) => row.id ?? "sample"}
      mobile="stack"
      isRowEmphasised={(row) => row.isActive}
      columns={[
        { key: "name", label: "Property", isRowHeader: true, cell: (row) => <PropertyName row={row} /> },
        {
          key: "status",
          label: "Status",
          cell: (row) => (
            <span className="inline-flex items-center gap-2" style={{ color: COLORS.inkMuted }}>
              <StatusDot color={STATUS_COLOR[row.status]} />
              {row.statusLabel}
            </span>
          ),
        },
        { key: "value", label: "Estimated value", isNumeric: true, cell: (row) => (row.value === null ? "—" : formatEstimate(row.value)) },
        { key: "cashFlow", label: "Cash flow / mo", isNumeric: true, cell: (row) => (row.monthlyCashFlow === null ? "—" : formatSignedCurrency(row.monthlyCashFlow)) },
        {
          key: "action",
          label: "Open",
          isNumeric: true,
          cell: (row) =>
            row.canOpen ? (
              <TextAction onClick={() => onOpen(row)}>Open<span className="sr-only"> {row.title}</span></TextAction>
            ) : (
              <TextAction onClick={() => onOpen(row)}>View analysis<span className="sr-only"> of {row.title}, open now</span></TextAction>
            ),
        },
      ]}
    />
  );
}

export default function MyProperties(props: PanelProps) {
  const connectedProperty = useConnectedProperty();
  const properties = usePropertiesSource();
  const portfolio = usePortfolioSource();

  const saved = properties.liveProperties ?? [];
  const rows = buildPropertyList({
    properties: saved,
    portfolio: portfolio.source === "live" ? portfolio.data : null,
    activePropertyId: connectedProperty.propertyId,
  });
  const adding = canAddProperty({ rows, isConnecting: connectedProperty.isConnecting });
  const isListUnavailable = properties.liveProperties === undefined && Boolean(properties.liveError);

  const openProperty = connectedProperty.property;
  const syncedFacts = {
    propertyType: openProperty?.property_type,
    bedrooms: openProperty?.bedrooms,
    bathrooms: openProperty?.bathrooms,
    yearBuilt: openProperty?.year_built,
  };

  const openRow = (row: PropertyListRow) => {
    if (row.id === null) connectedProperty.disconnect();
    else connectedProperty.open(row.id);
    props.onNavigate("overview");
  };

  return (
    <div className="flex flex-col gap-16">
      <section aria-labelledby="my-properties-title">
        <SectionHeader
          id="my-properties-title"
          level="view"
          eyebrow="My Properties"
          title="Which property are you working on?"
          description="Open one and every section of the workspace switches to it."
        />
        {openProperty && connectedProperty.propertyId && (
          <div className="mb-6">
            <PropertyManagement
              property={openProperty}
              onChanged={() => { connectedProperty.retryLoad(); void properties.refresh(); }}
              onRemoved={() => { connectedProperty.disconnect(); void properties.refresh(); void portfolio.refresh(); }}
            />
          </div>
        )}
        <PropertyTable rows={rows} onOpen={openRow} />
        <div className="mt-4">
          {properties.isLoading ? (
            <LoadingState label="Loading your saved properties" lines={2} />
          ) : isListUnavailable ? (
            <ErrorState message="Your saved properties could not be loaded right now." onRetry={() => { void properties.refresh(); void portfolio.refresh(); }} />
          ) : saved.length === 0 ? (
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Properties you add will be listed here.</p>
          ) : null}
        </div>
      </section>

      <section aria-label="Add a property">
        <ConnectPropertyCard connectedProperty={connectedProperty} />
        {!adding.allowed && <p role="status" className="mt-3 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{adding.reason}</p>}
      </section>

      <SavedProperties />

      <section aria-labelledby="property-facts-title">
        <PropertyFactsEditor propertyId={connectedProperty.propertyId} propertyLabel={openProperty?.address_line1} synced={syncedFacts} />
      </section>

      <section id={WORKSPACE_ANCHORS.portfolio} aria-label="Portfolio" className="ws-anchor">
        <PortfolioManager />
      </section>
    </div>
  );
}
