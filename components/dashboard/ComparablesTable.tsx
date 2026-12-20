"use client";

/**
 * components/dashboard/ComparablesTable.tsx
 *
 * The one table of comparable listings, used wherever they are tabulated.
 * Every column sorts (nearest first to begin with) and a listing that did
 * not report a figure shows a dash and stays at the bottom of that sort.
 *
 * Columns follow the data: bedrooms / bathrooms and similarity appear only
 * when the source carries them (see lib/comparableRows.ts). The include
 * switch appears only where the caller passes `onToggleIncluded`, and the
 * "show on map" control only where it passes `onSelect`.
 *
 * Sold prices and photographs have no source, so the table says so once
 * underneath instead of showing either.
 */

import type { ReactNode } from "react";
import { formatBedsBaths, hasComparableField, listedDateSortValue, type ComparableRow } from "../../lib/comparableRows";
import { EmptyState, UnavailableState } from "./states";
import { COLORS, TYPE } from "./theme";
import { DataTable, formatCurrency, type DataTableColumn } from "./ui";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ADDRESS_MIN_WIDTH_PX = 220;
const TABLE_MIN_WIDTH_PX = 860;

/** "May 1, 2026". A date with no time is read as that calendar day, not shifted by the reader's time zone. */
function formatListedDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: DATE_ONLY.test(value) ? "UTC" : undefined });
}

/** A dash for a figure the listing did not report, read out as "not reported". */
function NotReported() {
  return (
    <>
      <span aria-hidden="true" style={{ color: COLORS.inkFaint }}>—</span>
      <span className="sr-only">not reported</span>
    </>
  );
}

function figure(row: ComparableRow, text: string | null): ReactNode {
  if (text === null) return <NotReported />;
  // A listing left out of the estimate is struck through, and still readable.
  return row.isIncluded === false ? <span style={{ color: COLORS.inkMuted, textDecoration: "line-through" }}>{text}</span> : text;
}

interface AddressCellProps {
  row: ComparableRow;
  note?: ReactNode;
  isSelected: boolean;
  onToggleIncluded?: (id: string) => void;
  onSelect?: (id: string | null) => void;
}

function AddressCell({ row, note, isSelected, onToggleIncluded, onSelect }: AddressCellProps) {
  const details = (
    <span className="block min-w-0">
      {figure(row, row.address)}
      {row.isIncluded === false && <span className="block mt-0.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Not included</span>}
      {note}
    </span>
  );
  return (
    <div data-comparable-id={row.id}>
      {onToggleIncluded ? (
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            className="mt-1 flex-none"
            checked={row.isIncluded !== false}
            onChange={() => onToggleIncluded(row.id)}
            aria-label={`Include ${row.address} in the estimate`}
            style={{ accentColor: COLORS.accent }}
          />
          {details}
        </label>
      ) : (
        details
      )}
      {onSelect && row.isOnMap === true && (
        <button
          type="button"
          onClick={() => onSelect(isSelected ? null : row.id)}
          aria-pressed={isSelected}
          aria-label={`Show ${row.address} on the map`}
          className="ws-link no-print mt-1.5"
          style={{ ...TYPE.caption, color: isSelected ? COLORS.accent : COLORS.inkMuted }}
        >
          {isSelected ? "◉ Shown on the map" : "Show on the map"}
        </button>
      )}
      {onSelect && row.isOnMap === false && (
        <span className="block mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Not on the map: no coordinates returned</span>
      )}
    </div>
  );
}

interface ColumnOptions extends Pick<ComparablesTableProps, "renderNote" | "selectedId" | "onToggleIncluded" | "onSelect"> {
  rows: ComparableRow[];
}

function comparableColumns({ rows, renderNote, selectedId, onToggleIncluded, onSelect }: ColumnOptions): DataTableColumn<ComparableRow>[] {
  const hasBedsBaths = hasComparableField(rows, "bedrooms") || hasComparableField(rows, "bathrooms");
  const hasSimilarity = hasComparableField(rows, "similarityPercent");
  const columns: (DataTableColumn<ComparableRow> | null)[] = [
    {
      key: "address",
      label: "Address",
      isRowHeader: true,
      minWidth: ADDRESS_MIN_WIDTH_PX,
      sortValue: (row) => row.address,
      cell: (row) => <AddressCell row={row} note={renderNote?.(row)} isSelected={row.id === selectedId} onToggleIncluded={onToggleIncluded} onSelect={onSelect} />,
    },
    {
      key: "price",
      label: "Asking price",
      isNumeric: true,
      color: COLORS.ink,
      sortValue: (row) => row.askingPrice,
      cell: (row) => figure(row, row.askingPrice !== null ? formatCurrency(row.askingPrice) : null),
    },
    {
      key: "perSqft",
      label: "$/sq ft",
      isNumeric: true,
      sortValue: (row) => row.pricePerSqft,
      cell: (row) => figure(row, row.pricePerSqft !== null ? formatCurrency(Math.round(row.pricePerSqft)) : null),
    },
    {
      key: "size",
      label: "Size",
      isNumeric: true,
      sortValue: (row) => row.sqft,
      cell: (row) => figure(row, row.sqft !== null ? `${row.sqft.toLocaleString("en-US")} sq ft` : null),
    },
    hasBedsBaths
      ? {
          key: "bedsBaths",
          label: "Beds / baths",
          isNumeric: true,
          // Sorted by bedrooms; listings with the same count keep their order.
          sortValue: (row) => row.bedrooms,
          cell: (row) => figure(row, formatBedsBaths(row.bedrooms, row.bathrooms)),
        }
      : null,
    {
      key: "distance",
      label: "Distance",
      isNumeric: true,
      sortValue: (row) => row.distanceMiles,
      cell: (row) => figure(row, row.distanceMiles !== null ? `${row.distanceMiles.toFixed(1)} mi` : null),
    },
    {
      key: "days",
      label: "Days on market",
      isNumeric: true,
      sortValue: (row) => row.daysOnMarket,
      cell: (row) => figure(row, row.daysOnMarket !== null ? String(row.daysOnMarket) : null),
    },
    {
      key: "listed",
      label: "Listed",
      isNumeric: true,
      sortValue: (row) => listedDateSortValue(row.listedDate),
      sortFirstDirection: "descending",
      cell: (row) => figure(row, row.listedDate !== null ? formatListedDate(row.listedDate) : null),
    },
    hasSimilarity
      ? {
          key: "similarity",
          label: "Similarity",
          isNumeric: true,
          sortValue: (row) => row.similarityPercent,
          sortFirstDirection: "descending",
          cell: (row) => figure(row, row.similarityPercent !== null && row.similarityPercent !== undefined ? `${Math.round(row.similarityPercent)}%` : null),
        }
      : null,
  ];
  return columns.filter((column): column is DataTableColumn<ComparableRow> => column !== null);
}

interface ComparablesTableProps {
  /** Names the table for screen readers, e.g. "Comparable listings near this home". */
  caption: string;
  rows: ComparableRow[];
  /** A line under a listing's address, e.g. why it is comparable. */
  renderNote?: (row: ComparableRow) => ReactNode;
  /** Adds the include switch to each row. Leave out where the view has no such choice. */
  onToggleIncluded?: (id: string) => void;
  /** The listing picked out on the map beside the table. */
  selectedId?: string | null;
  /** Adds "Show on the map" to each listing with coordinates; called with null to clear. */
  onSelect?: (id: string | null) => void;
  /** Source line, disclosure or other notes shown between the table and the "not available" note. */
  footer?: ReactNode;
}

export default function ComparablesTable({ caption, rows, renderNote, onToggleIncluded, selectedId = null, onSelect, footer }: ComparablesTableProps) {
  if (rows.length === 0) {
    return (
      <EmptyState title="No comparable listings yet">
        Listings of similar homes nearby appear here once the property&apos;s market data has been synced and the data provider returns some.
      </EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-4 min-w-0">
      <DataTable
        caption={caption}
        columns={comparableColumns({ rows, renderNote, selectedId, onToggleIncluded, onSelect })}
        rows={rows}
        rowKey={(row) => row.id}
        minWidth={TABLE_MIN_WIDTH_PX}
        isRowEmphasised={(row) => row.id === selectedId}
        defaultSort={{ key: "distance", direction: "ascending" }}
      />
      <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        Opens nearest first. Select a column heading to sort by it; a dash means the listing did not report that figure, and those listings stay at the bottom.
      </p>
      {footer}
      <UnavailableState what="Sold prices and photos">
        The listing data has asking prices only, and no photographs. Every price here is what a seller is asking, not what a home sold for.
      </UnavailableState>
    </div>
  );
}
