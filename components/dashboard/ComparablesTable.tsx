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
 * Sold prices and photographs have no source, so one line under the
 * table says so instead of showing either.
 *
 * The table needs the width of a desktop. Below it the same listings are
 * compact rows with the same choices (ComparableCards.tsx).
 */

import type { ReactNode } from "react";
import { formatBedsBaths, hasComparableField, listedDateSortValue, type ComparableRow } from "../../lib/comparableRows";
import ComparableCards from "./ComparableCards";
import { ComparableActions, IncludeBox, LISTING_SCROLL_MARGIN, formatListedDate } from "./comparableControls";
import { EmptyState } from "./states";
import { COLORS, TYPE } from "./theme";
import { DataTable, formatCurrency, type DataTableColumn } from "./ui";

const ADDRESS_MIN_WIDTH_PX = 232;
const TABLE_MIN_WIDTH_PX = 860;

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
  caution?: ReactNode;
  isSelected: boolean;
  onToggleIncluded?: (id: string) => void;
  onSelect?: (id: string | null) => void;
}

function AddressCell({ row, note, caution, isSelected, onToggleIncluded, onSelect }: AddressCellProps) {
  const name = (
    <span className="block min-w-0">
      {figure(row, row.address)}
      {row.isIncluded === false && <span className="block mt-0.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Not included</span>}
    </span>
  );
  return (
    <div data-comparable-id={row.id} style={{ scrollMargin: LISTING_SCROLL_MARGIN }}>
      {onToggleIncluded ? (
        <label className="flex items-start gap-3 cursor-pointer">
          <IncludeBox row={row} onToggleIncluded={onToggleIncluded} />
          {name}
        </label>
      ) : (
        name
      )}
      {caution}
      <ComparableActions row={row} note={note} isSelected={isSelected} onSelect={onSelect} />
    </div>
  );
}

function comparableColumns({ rows, renderNote, renderCaution, selectedId, onToggleIncluded, onSelect }: Omit<ComparablesTableProps, "caption" | "footer">): DataTableColumn<ComparableRow>[] {
  const hasBedsBaths = hasComparableField(rows, "bedrooms") || hasComparableField(rows, "bathrooms");
  const hasSimilarity = hasComparableField(rows, "similarityPercent");
  const columns: (DataTableColumn<ComparableRow> | null)[] = [
    {
      key: "address",
      label: "Address",
      isRowHeader: true,
      minWidth: ADDRESS_MIN_WIDTH_PX,
      sortValue: (row) => row.address,
      cell: (row) => <AddressCell row={row} note={renderNote?.(row)} caution={renderCaution?.(row)} isSelected={row.id === selectedId} onToggleIncluded={onToggleIncluded} onSelect={onSelect} />,
    },
    {
      key: "price",
      label: "Asking price",
      isNumeric: true,
      color: COLORS.ink,
      sortValue: (row) => row.askingPrice,
      cell: (row) => <strong style={{ fontWeight: 600 }}>{figure(row, row.askingPrice !== null ? formatCurrency(row.askingPrice) : null)}</strong>,
    },
    {
      key: "perSqft",
      // A plain space here breaks the heading in two.
      label: "$/sq\u00a0ft",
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

export interface ComparablesTableProps {
  /** Names the table for screen readers, e.g. "Comparable listings near this home". */
  caption: string;
  rows: ComparableRow[];
  /** A line under a listing's address, e.g. why it is comparable. */
  renderNote?: (row: ComparableRow) => ReactNode;
  /** What to check before relying on the listing; nothing when there is nothing to check. */
  renderCaution?: (row: ComparableRow) => ReactNode;
  /** Adds the include switch to each row. Leave out where the view has no such choice. */
  onToggleIncluded?: (id: string) => void;
  /** The listing picked out on the map beside the table. */
  selectedId?: string | null;
  /** Adds "Show on the map" to each listing with coordinates; called with null to clear. */
  onSelect?: (id: string | null) => void;
  /** Source line, disclosure or other notes shown between the table and the "not available" note. */
  footer?: ReactNode;
}

export default function ComparablesTable({ footer, ...list }: ComparablesTableProps) {
  const { caption, rows, selectedId = null } = list;
  if (rows.length === 0) {
    return (
      <EmptyState title="No similar listings yet">
        Listings of similar homes nearby appear here once the property&apos;s market data has been loaded and the data provider returns some.
      </EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-4 min-w-0">
      <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        <strong style={{ fontWeight: 600, color: COLORS.ink }}>{rows.length} listing{rows.length === 1 ? "" : "s"}.</strong>{" "}
        Prices are what sellers ask, not what homes sold for.
      </p>
      <div className="hidden xl:block">
        <DataTable
          caption={caption}
          columns={comparableColumns(list)}
          rows={rows}
          rowKey={(row) => row.id}
          minWidth={TABLE_MIN_WIDTH_PX}
          isRowEmphasised={(row) => row.id === selectedId}
          defaultSort={{ key: "distance", direction: "ascending" }}
        />
        <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
          Opens nearest first. Select a column heading to sort by it. A dash means the listing did not report that figure; those listings stay at the bottom.
        </p>
      </div>
      <div className="xl:hidden"><ComparableCards {...list} /></div>
      {footer}
      <p style={{ ...TYPE.source, color: COLORS.inkMuted }}>Not in the listing data: sold prices, property type, listing status and photos.</p>
    </div>
  );
}
