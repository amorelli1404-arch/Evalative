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

import type { AssumptionKey } from "../../lib/assumptionStorage";
import { workedOutKindOf } from "../../lib/figureKinds";
import { purchaseCostsFromAssumptions, type PurchaseCostLine } from "../../lib/purchaseCosts";
import { useAssumptions } from "./AssumptionsContext";
import { Card } from "./cards";
import { useInputProvenance } from "./Lever";
import { COLORS, TYPE } from "./theme";
import { UnavailableState } from "./states";
import { DataTable, SourceNote, formatCurrency, type DataTableColumn } from "./ui";
import { useValuationEvidence } from "./useValuationEvidence";
import { useIsSampleHome } from "./workspace/useOpenProperty";

interface Row {
  key: string;
  label: string;
  basis: string;
  /** Null when the figure has not been entered: the cell says so instead of showing $0. */
  amount: number | null;
  sharePercent: number | null;
  isTotal: boolean;
}

/** The figures the total is worked out from. */
const COST_INPUTS: readonly AssumptionKey[] = ["homeValue", "downPaymentPercent", "closingCostPercent", "renovationBudget"];
const NOT_ENTERED = "Not entered";
const NO_SHARE = "—";
/** Three columns, few enough to fit a phone without scrolling. */
const TABLE_MIN_WIDTH_PX = 280;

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
    cell: (row) => (
      <>
        <span className="block" style={{ fontWeight: row.isTotal ? 600 : 400 }}>{row.label}</span>
        <span className="block mt-0.5" style={{ ...TYPE.source, fontWeight: 400, color: COLORS.inkMuted }}>{row.basis}</span>
      </>
    ),
  },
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

function basisOf(isSample: boolean, isStartingPrice: boolean, isPriceFromValuation: boolean): string {
  if (isSample) return "the sample home's figures";
  if (isStartingPrice) return "a starting price, not one entered for this home, and your inputs";
  if (isPriceFromValuation) return "the automated valuation, not an asking price, and your inputs";
  return "the purchase price and your inputs";
}

export default function PurchaseCostBreakdown() {
  const { assumptions } = useAssumptions();
  const breakdown = purchaseCostsFromAssumptions(assumptions);
  const provenance = useInputProvenance();
  const kind = workedOutKindOf(COST_INPUTS.map((key) => provenance[key]), useIsSampleHome());
  const { isStartingPrice, isPriceFromValuation } = useValuationEvidence();
  const basis = basisOf(kind === "sample", isStartingPrice, isPriceFromValuation);
  const totalRow: Row = {
    key: "total",
    label: breakdown.isComplete ? "Cash needed at purchase" : "Cash needed at purchase, before closing costs",
    basis: breakdown.isComplete ? "Down payment + closing costs + renovation" : "Down payment + renovation",
    amount: breakdown.totalCashNeeded,
    sharePercent: breakdown.totalCashNeeded > 0 ? 100 : null,
    isTotal: true,
  };

  return (
    <Card
      titleId="purchase-costs-title"
      title={`${formatCurrency(breakdown.totalCashNeeded)} ${breakdown.isComplete ? "to buy" : "to buy, before closing costs"}`}
      tag={kind === "sample" ? "Sample data" : "Estimate"}
      description="Cash needed at purchase, and how each part is worked out."
    >
      <DataTable
        caption="Cash needed at purchase, by cost"
        columns={COLUMNS}
        rows={[...breakdown.lines.map(toRow), totalRow]}
        rowKey={(row) => row.key}
        minWidth={TABLE_MIN_WIDTH_PX}
      />
      {!breakdown.isComplete && (
        <div className="mt-4">
          <UnavailableState what="Closing costs">
            You have not entered closing costs yet, so the total leaves them out and the real figure will be higher. Add your own
            estimate in Your inputs, under Purchase.
          </UnavailableState>
        </div>
      )}
      <div className="mt-3">
        <SourceNote>
          Worked out from {basis}. Closing costs are the percentage you enter, not a quote: ask your lender and title company for the actual fees.
        </SourceNote>
      </div>
    </Card>
  );
}
