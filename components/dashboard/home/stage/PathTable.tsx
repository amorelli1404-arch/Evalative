/** The ten years ahead as figures: the same projection as the chart beside it. Today's equity is to the dollar, as in the home's statement. */

import { pathRows } from "../../../../lib/pathRows";
import type { ValuePath } from "../../../../lib/valuePath";
import { COLORS } from "../../theme";
import { DataTable, formatCurrency, formatEstimate, formatSignedCurrency } from "../../ui";

const MIN_WIDTH_PX = 300;
const cash = (value: number) => (Math.round(value) === 0 ? "$0" : formatSignedCurrency(value));

export default function PathTable({ path }: { path: ValuePath }) {
  const rows = pathRows(path);
  return (
    <div className="ws-fade mt-3">
      <DataTable
        caption="Projected value, equity and cash flow added up"
        rows={rows}
        rowKey={(row) => row.label}
        minWidth={MIN_WIDTH_PX}
        columns={[
          { key: "year", label: "When", isRowHeader: true, cell: (row) => row.label },
          { key: "value", label: "Value", isNumeric: true, color: COLORS.ink, cell: (row) => formatEstimate(row.value) },
          { key: "equity", label: "Equity", isNumeric: true, color: COLORS.ink, cell: (row) => (row.equity === null ? "Not known" : row === rows[0] ? formatCurrency(row.equity) : formatEstimate(row.equity)) },
          { key: "cash", label: "Money left so far", isNumeric: true, color: COLORS.ink, cell: (row) => (row.cashFlow === null ? "Not known" : cash(row.cashFlow)) },
        ]}
      />
    </div>
  );
}
