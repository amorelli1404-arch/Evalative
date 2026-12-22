"use client";

/**
 * components/dashboard/charts/ChartTable.tsx
 *
 * The figures behind a line chart, exactly as its tooltip gives them, for
 * reading, copying and screen readers. Folded away under the chart.
 */

import { DataTable, Disclosure, type DataTableColumn } from "../ui";
import type { LineSeries } from "./LineChart";

const FIRST_COLUMN_PX = 120;
const FIGURE_COLUMN_PX = 110;
/** About ten rows; a longer series scrolls inside the panel. */
const MAX_HEIGHT_PX = 420;

interface ChartTableProps {
  /** Names the table for screen readers. */
  caption: string;
  labels: string[];
  series: LineSeries[];
  /** What a row stands for: "Year", "Date". */
  pointName: string;
  formatValue: (value: number) => string;
}

export default function ChartTable({ caption, labels, series, pointName, formatValue }: ChartTableProps) {
  const columns: DataTableColumn<number>[] = [
    { key: "point", label: pointName, isRowHeader: true, cell: (index) => labels[index] },
    ...series.map((item): DataTableColumn<number> => ({ key: item.key, label: item.label, isNumeric: true, cell: (index) => formatValue(item.values[index]) })),
  ];
  return (
    <div className="no-print">
      <Disclosure summary="Show these figures as a table">
        <div className="overflow-y-auto" style={{ maxHeight: MAX_HEIGHT_PX }}>
          <DataTable
            caption={caption}
            columns={columns}
            rows={labels.map((_, index) => index)}
            rowKey={(index) => `${index}`}
            minWidth={FIRST_COLUMN_PX + series.length * FIGURE_COLUMN_PX}
          />
        </div>
      </Disclosure>
    </div>
  );
}
