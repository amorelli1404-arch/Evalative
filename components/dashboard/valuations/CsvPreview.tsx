"use client";

/**
 * components/dashboard/valuations/CsvPreview.tsx
 *
 * Every row of the file as it was read: which can be added, which are there
 * already, and what is wrong with the rest, by the row's number in the file.
 */

import { useState } from "react";
import type { CheckedRow, RowStatus } from "../../../lib/csvImport";
import { OFF_STATUSES, type NewMarketRecord } from "../../../lib/marketRecords";
import type { NewComparable } from "../../../lib/valuations";
import { dayText, sqftText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { DataTable, formatCurrency, type DataTableColumn } from "../ui";

const STATUS: Record<RowStatus, { label: string; color: string }> = {
  ready: { label: "Ready", color: COLORS.moss },
  duplicate: { label: "Duplicate", color: COLORS.ochre },
  error: { label: "Cannot be added", color: COLORS.clay },
};
const STATUS_KEYS = Object.keys(STATUS) as RowStatus[];
type Filter = RowStatus | "all";

/** What every imported home has, whatever it is imported for. */
export type PreviewHome = Pick<NewComparable, "price" | "soldOn" | "sqft"> & Pick<NewMarketRecord, "kind" | "offStatus">;
const statusText = ({ kind, offStatus }: PreviewHome): string => (kind === "sold" ? "Sold" : kind === "held" ? "Under contract or not yet for sale" : offStatus === undefined ? "For sale" : OFF_STATUSES[offStatus]);

interface RowsPreviewProps<Home> {
  rows: readonly CheckedRow<Home>[];
  /** The line numbers that will be added. */
  chosen: readonly number[];
  onChoose: (lines: number[]) => void;
  /** What this kind of import reads of a row, after the address and the result. */
  dataColumns: readonly DataTableColumn<CheckedRow<Home>>[];
  /** False where counting a home twice would be wrong. */
  canAddDuplicates?: boolean;
  duplicateNote?: string;
}

interface CsvPreviewProps<Home extends PreviewHome> extends Omit<RowsPreviewProps<Home>, "dataColumns" | "duplicateNote"> {
  /** Columns of this kind of import, after the shared ones. */
  extraColumns?: readonly DataTableColumn<CheckedRow<Home>>[];
}

function Result({ row }: { row: Pick<CheckedRow, "status" | "notes"> }) {
  return (
    <span className="block min-w-0 break-words">
      <span style={{ fontWeight: 600, color: STATUS[row.status].color }}>{STATUS[row.status].label}</span>
      {row.notes.map((note) => <span key={note} className="block" style={{ ...TYPE.caption, color: COLORS.ink }}>{note}</span>)}
    </span>
  );
}

const columnsFor = <Home,>(chosen: readonly number[], canAddDuplicates: boolean, onToggle: (line: number) => void): DataTableColumn<CheckedRow<Home>>[] => [
  {
    key: "address", label: "Home", isRowHeader: true, minWidth: 190,
    cell: ({ line, address, comparable, status }) => (
      <label className="flex min-w-0 min-h-[44px] items-center gap-3 text-left" style={{ ...TYPE.body, color: COLORS.ink }}>
        <input type="checkbox" checked={chosen.includes(line)} disabled={comparable === null || (status === "duplicate" && !canAddDuplicates)} onChange={() => onToggle(line)} className="shrink-0" style={{ width: 20, height: 20, accentColor: COLORS.accent }} />
        <span className="min-w-0 break-words"><span className="sr-only">Add row {line}: </span>{address || "No address"}</span>
      </label>
    ),
  },
  { key: "line", label: "Row", isNumeric: true, cell: ({ line }) => line },
  { key: "result", label: "Result", minWidth: 180, cell: (row) => <Result row={row} /> },
];

const homeColumns = <Home extends PreviewHome>(): DataTableColumn<CheckedRow<Home>>[] => [
  { key: "kind", label: "Status", cell: ({ comparable }) => (comparable === null ? "Not read" : statusText(comparable)) },
  { key: "price", label: "Price", isNumeric: true, color: COLORS.ink, cell: ({ comparable }) => (comparable === null ? "Not read" : formatCurrency(comparable.price)) },
  { key: "soldOn", label: "Sale date", cell: ({ comparable }) => (comparable === null ? "Not read" : comparable.soldOn !== null ? dayText(comparable.soldOn) : comparable.kind === "sold" ? "Not given" : "Not sold") },
  { key: "sqft", label: "Size", isNumeric: true, cell: ({ comparable }) => (comparable === null ? "Not read" : comparable.sqft === null ? "Not given" : sqftText(comparable.sqft)) },
];

export function RowsPreview<Home>({ rows, chosen, onChoose, dataColumns, canAddDuplicates = true, duplicateNote }: RowsPreviewProps<Home>) {
  const [filter, setFilter] = useState<Filter>("all");
  const countOf = (status: RowStatus) => rows.filter((row) => row.status === status).length;
  const filters: { key: Filter; label: string; count: number }[] = [{ key: "all", label: "All rows", count: rows.length }, ...STATUS_KEYS.map((key) => ({ key, label: STATUS[key].label, count: countOf(key) }))];
  const shown = filter === "all" ? rows : rows.filter(({ status }) => status === filter);
  const toggle = (line: number) => onChoose(chosen.includes(line) ? chosen.filter((entry) => entry !== line) : [...chosen, line]);
  return (
    <div className="flex flex-col gap-4">
      <p role="status" style={{ ...TYPE.body, color: COLORS.ink }}>{countOf("ready")} ready, {countOf("duplicate")} {countOf("duplicate") === 1 ? "duplicate" : "duplicates"}, {countOf("error")} that cannot be added.</p>
      <div role="group" aria-label="Show rows" className="flex flex-wrap gap-2">
        {filters.map(({ key, label, count }) => (
          <button key={key} type="button" aria-pressed={key === filter} onClick={() => setFilter(key)} className="ws-quick px-3.5 min-h-[44px]" style={{ ...TYPE.body, fontWeight: key === filter ? 600 : 500, color: key === filter ? COLORS.ink : COLORS.inkMuted, border: `1px solid ${key === filter ? COLORS.accent : COLORS.lineStrong}`, backgroundColor: key === filter ? COLORS.accentSoft : undefined, borderRadius: "var(--ws-radius)" }}>
            {label} <span className="tabular-nums">({count})</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No rows here.</p> : (
        <div role="region" aria-label="Rows of the file" tabIndex={0} className="min-w-0 overflow-auto ws-scroll" style={{ maxHeight: 520 }}>
          <DataTable caption="Rows of the file" mobile="stack" columns={[...columnsFor<Home>(chosen, canAddDuplicates, toggle), ...dataColumns]} rows={[...shown]} rowKey={(row) => String(row.line)} />
        </div>
      )}
      <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{duplicateNote ?? (canAddDuplicates ? "A duplicate has the address of a home that is there already. Tick it to add it anyway." : "A duplicate is not added, so no sale counts twice.")}</p>
    </div>
  );
}

export default function CsvPreview<Home extends PreviewHome>({ extraColumns = [], ...rest }: CsvPreviewProps<Home>) {
  return <RowsPreview {...rest} dataColumns={[...homeColumns<Home>(), ...extraColumns]} />;
}
