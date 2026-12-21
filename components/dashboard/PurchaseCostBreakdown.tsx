"use client";

/**
 * components/dashboard/PurchaseCostBreakdown.tsx
 *
 * The cash needed on the day of purchase, line by line, with each line's
 * share of the total. Every figure comes from itemisePurchaseCosts
 * (lib/purchaseCosts.ts), which reads only the user's own assumptions:
 * there is no tax table or fee schedule behind it. Closing costs that have
 * not been entered are shown as not entered, never as $0.
 */

import { purchaseCostsFromAssumptions, type PurchaseCostLine } from "../../lib/purchaseCosts";
import { useAssumptions } from "./AssumptionsContext";
import { COLORS } from "./theme";
import { UnavailableState } from "./states";
import { DataTable, SectionHeader, SourceNote, formatCurrency, type DataTableColumn } from "./ui";

interface Row {
  key: string;
  label: string;
  basis: string;
  /** Null when the figure has not been entered: the cell says so instead of showing $0. */
  amount: number | null;
  sharePercent: number | null;
  isTotal: boolean;
}

const NOT_ENTERED = "Not entered";
const NO_SHARE = "—";
const TABLE_MIN_WIDTH_PX = 520;

function toRow(line: PurchaseCostLine): Row {
  return {
    key: line.key,
    label: line.label,
    basis: line.basis,
    amount: line.isEntered ? line.amount : null,
    sharePercent: line.sharePercent,
    isTotal: false,
  };
}

const COLUMNS: DataTableColumn<Row>[] = [
  {
    key: "label",
    label: "Cost",
    isRowHeader: true,
    cell: (row) => <span style={{ fontWeight: row.isTotal ? 600 : 400 }}>{row.label}</span>,
  },
  { key: "basis", label: "How it is worked out", cell: (row) => row.basis },
  {
    key: "amount",
    label: "Amount",
    isNumeric: true,
    color: COLORS.ink,
    cell: (row) => (row.amount === null ? NOT_ENTERED : <span style={{ fontWeight: row.isTotal ? 600 : 400 }}>{formatCurrency(row.amount)}</span>),
  },
  {
    key: "share",
    label: "Share of total",
    isNumeric: true,
    cell: (row) => (row.sharePercent === null ? NO_SHARE : `${row.sharePercent.toFixed(0)}%`),
  },
];

export default function PurchaseCostBreakdown() {
  const { assumptions, connectedProperty } = useAssumptions();
  const breakdown = purchaseCostsFromAssumptions(assumptions);
  const isSample = connectedProperty.propertyId === null;
  const totalRow: Row = {
    key: "total",
    label: breakdown.isComplete ? "Cash needed at purchase" : "Cash needed at purchase, before closing costs",
    basis: breakdown.isComplete ? "Down payment + closing costs + renovation" : "Down payment + renovation",
    amount: breakdown.totalCashNeeded,
    sharePercent: breakdown.totalCashNeeded > 0 ? 100 : null,
    isTotal: true,
  };

  return (
    <section aria-labelledby="purchase-costs-title" className="mt-10">
      <SectionHeader
        id="purchase-costs-title"
        level="sub"
        eyebrow="Cash needed at purchase"
        tag={isSample ? "Demo data" : "Your assumption"}
        title={`${formatCurrency(breakdown.totalCashNeeded)} ${breakdown.isComplete ? "to buy" : "to buy, before closing costs"}`}
        className="mb-4"
      />
      <DataTable
        caption="Cash needed at purchase, by cost"
        columns={COLUMNS}
        rows={[...breakdown.lines.map(toRow), totalRow]}
        rowKey={(row) => row.key}
        mobile="stack"
        minWidth={TABLE_MIN_WIDTH_PX}
        isRowEmphasised={(row) => row.isTotal}
      />
      {!breakdown.isComplete && (
        <div className="mt-4">
          <UnavailableState what="Closing costs">
            You have not entered closing costs yet, so the total leaves them out and the real figure will be higher. Add your own
            estimate under Every other assumption, in The property.
          </UnavailableState>
        </div>
      )}
      <div className="mt-3">
        <SourceNote>
          {isSample ? "Worked out from the sample property's price and your inputs. " : "Worked out from the purchase price and your inputs. "}
          Closing costs are the percentage you enter, not a quote: ask your lender and title company for the actual fees.
        </SourceNote>
      </div>
    </section>
  );
}
