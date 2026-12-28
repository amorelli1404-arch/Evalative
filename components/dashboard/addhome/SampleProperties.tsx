"use client";

/**
 * components/dashboard/addhome/SampleProperties.tsx
 *
 * The made-up properties of the demo's sample agency, so All properties
 * agrees with the sample clients and listings. Only one of them is the
 * workspace's own sample, and only that one can be opened.
 */

import { clientOfProperty } from "../../../lib/clients";
import { ANALYZABLE_SAMPLE_ID } from "../../../lib/sampleAgency";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { Card } from "../cards";
import { useListPriceText, valueText } from "../propertyValue";
import { COLORS } from "../theme";
import { DataTable, TextAction, formatCurrency } from "../ui";

const TABLE_MIN_WIDTH_PX = 640;

export default function SampleProperties({ onOpenSample }: { onOpenSample: () => void }) {
  const { clients, isSample } = useAgency();
  const { records } = useAgencyProperties();
  const listPriceOf = useListPriceText();
  if (!isSample) return null;
  return (
    <Card titleId="sample-properties-title" title="Properties of the sample agency" tag="Sample data" description="Made up, with the clients they belong to. Your own first client or listing replaces them.">
      <DataTable
        caption="Properties of the sample agency"
        rows={[...records]}
        rowKey={(row) => row.id}
        mobile="stack"
        minWidth={TABLE_MIN_WIDTH_PX}
        columns={[
          { key: "name", label: "Property", isRowHeader: true, cell: (row) => <span style={{ color: COLORS.ink }}>{row.title}</span> },
          { key: "client", label: "Client", color: COLORS.inkMuted, cell: (row) => clientOfProperty(clients, row.id)?.name ?? "None" },
          { key: "value", label: "Sample value", isNumeric: true, cell: (row) => valueText(row) ?? "Not known" },
          { key: "listPrice", label: "List price", isNumeric: true, cell: (row) => listPriceOf(row.id) ?? "Not listed" },
          { key: "rent", label: "Rent / mo", isNumeric: true, cell: (row) => (row.monthlyRent === null ? "Not known" : formatCurrency(row.monthlyRent)) },
          {
            key: "open", label: "Analysis", isNumeric: true,
            cell: (row) => (row.id === ANALYZABLE_SAMPLE_ID
              ? <TextAction className="min-h-[44px]" onClick={onOpenSample}>Open<span className="sr-only">: {row.title}</span></TextAction>
              : <span style={{ color: COLORS.inkMuted }}>Not part of the sample</span>),
          },
        ]}
      />
    </Card>
  );
}
