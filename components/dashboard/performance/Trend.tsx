"use client";

/** components/dashboard/performance/Trend.tsx: the last six periods in one table. A median stands only where enough listings allow one. */

import { useMemo } from "react";
import { resultsIn, type PeriodResults, type ResultsBook } from "../../../lib/agencyResults";
import { MIN_SAMPLE } from "../../../lib/marketRecords";
import { periodOf, type Period } from "../../../lib/profit/periods";
import { Card } from "../cards";
import { DataTable, type DataTableColumn } from "../ui";
import { countText, medianText } from "./performanceText";

const PERIODS = 6;

interface Row {
  period: Period;
  results: PeriodResults;
}

const COLUMNS: DataTableColumn<Row>[] = [
  { key: "approved", label: "Valuations approved", isNumeric: true, cell: ({ results }) => countText(results.approved.counted.length) },
  { key: "won", label: "Listings won", isNumeric: true, cell: ({ results }) => countText(results.won.counted.length) },
  { key: "sold", label: "Listings sold", isNumeric: true, cell: ({ results }) => countText(results.sold.counted.length) },
  { key: "toContract", label: "Listed to under contract", isNumeric: true, cell: ({ results }) => medianText(results.toContract, "days") },
  { key: "toClosing", label: "Listed to closing", isNumeric: true, cell: ({ results }) => medianText(results.toClosing, "days") },
  { key: "priceKept", label: "Sold against original price", isNumeric: true, cell: ({ results }) => medianText(results.priceKept, "percent") },
];

export default function Trend({ book, period }: { book: ResultsBook; period: Period }) {
  const rows = useMemo(() => Array.from({ length: PERIODS }, (_, back): Row => {
    const own = periodOf(period.kind, period.from, -back);
    return { period: own, results: resultsIn(book, own) };
  }), [book, period]);
  const name = ({ period: own }: Row) => (own.to >= book.today ? `${own.title}, so far` : own.title);
  return (
    <Card headingLevel={3} titleId="performance-trend" title={`${PERIODS} ${period.kind === "quarter" ? "quarters" : "months"} side by side`} description={`The last one first. A median needs ${MIN_SAMPLE} listings; "Too few" is followed by how many there are. Choose a period at the top to open its records.`}>
      <DataTable caption={`The ${PERIODS} periods up to ${period.title}`} columns={[{ key: "period", label: "Period", isRowHeader: true, minWidth: 130, cell: name }, ...COLUMNS]} rows={rows} rowKey={({ period: own }) => own.from} mobile="stack" />
    </Card>
  );
}
