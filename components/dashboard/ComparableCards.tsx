"use client";

/**
 * components/dashboard/ComparableCards.tsx
 *
 * The comparable listings as compact rows, for screens too narrow for the
 * table (ComparablesTable.tsx). Every figure, note and choice of the table is
 * here; why a listing is comparable is folded under it, and the order is
 * chosen from a menu instead of a column heading.
 */

import { useId, useState } from "react";
import { hasComparableField, listedDateSortValue, type ComparableRow } from "../../lib/comparableRows";
import { sortRows, type SortDirection } from "../../lib/tableSort";
import { SecondaryButton } from "./cards";
import { ComparableActions, IncludeBox, LISTING_SCROLL_MARGIN, formatListedDate } from "./comparableControls";
import type { ComparablesTableProps } from "./ComparablesTable";
import ListingRow, { figuresFromRow } from "./ListingRow";
import { COLORS, TYPE } from "./theme";
import { INPUT_STYLE } from "./ui";

interface Order {
  key: string;
  label: string;
  /** The way round it starts in; the button beside the menu turns it. */
  direction: SortDirection;
  words: Record<SortDirection, string>;
  value: (row: ComparableRow) => number | string | null;
}

const LOW_HIGH = { ascending: "Lowest first", descending: "Highest first" } as const;
const BEDROOM_ORDER: Order = { key: "beds", label: "Bedrooms", direction: "descending", words: { ascending: "Fewest first", descending: "Most first" }, value: (row) => row.bedrooms ?? null };
const SIMILARITY_ORDER: Order = { key: "similarity", label: "Similarity", direction: "descending", words: { ascending: "Least similar first", descending: "Most similar first" }, value: (row) => row.similarityPercent ?? null };
/** One for each heading the table can be sorted by. */
const ORDERS: readonly Order[] = [
  { key: "distance", label: "Distance", direction: "ascending", words: { ascending: "Nearest first", descending: "Farthest first" }, value: (row) => row.distanceMiles },
  { key: "price", label: "Asking price", direction: "ascending", words: LOW_HIGH, value: (row) => row.askingPrice },
  { key: "perSqft", label: "Price per sq ft", direction: "ascending", words: LOW_HIGH, value: (row) => row.pricePerSqft },
  { key: "size", label: "Size", direction: "descending", words: { ascending: "Smallest first", descending: "Largest first" }, value: (row) => row.sqft },
  { key: "days", label: "Days on market", direction: "ascending", words: { ascending: "Fewest first", descending: "Most first" }, value: (row) => row.daysOnMarket },
  { key: "listed", label: "Date listed", direction: "descending", words: { ascending: "Oldest first", descending: "Newest first" }, value: (row) => listedDateSortValue(row.listedDate) },
  { key: "address", label: "Address", direction: "ascending", words: { ascending: "A to Z", descending: "Z to A" }, value: (row) => row.address },
];

/** The table's last columns, in words. */
function moreFacts(row: ComparableRow): string {
  return [
    row.listedDate === null ? "Date listed not reported" : `Listed ${formatListedDate(row.listedDate)}`,
    row.similarityPercent === undefined ? null : row.similarityPercent === null ? "similarity not reported" : `${Math.round(row.similarityPercent)}% similar`,
  ].filter(Boolean).join(" · ");
}

type ComparableCardProps = { row: ComparableRow; isSelected: boolean } & Pick<ComparablesTableProps, "renderNote" | "renderCaution" | "onToggleIncluded" | "onSelect">;

function ComparableCard({ row, isSelected, renderNote, renderCaution, onToggleIncluded, onSelect }: ComparableCardProps) {
  const hasMark = onSelect !== undefined;
  const listing = <ListingRow listing={figuresFromRow(row)} isSelected={isSelected} hasMark={hasMark} isExcluded={row.isIncluded === false} />;
  return (
    <li data-comparable-id={row.id} className="py-3.5" style={{ borderTop: `1px solid ${COLORS.hairline}`, scrollMargin: LISTING_SCROLL_MARGIN, ...(isSelected ? { backgroundColor: COLORS.accentSoft, boxShadow: `inset 4px 0 0 ${COLORS.accent}`, paddingLeft: 14, paddingRight: 10 } : {}) }}>
      {onToggleIncluded ? (
        <label className="flex cursor-pointer items-start gap-3"><IncludeBox row={row} onToggleIncluded={onToggleIncluded} />{listing}</label>
      ) : (
        <div className="flex">{listing}</div>
      )}
      <div className={hasMark || onToggleIncluded ? "pl-[30px]" : undefined}>
        <p style={{ ...TYPE.source, color: COLORS.inkMuted }}>{row.isIncluded === false ? "Not included · " : ""}{moreFacts(row)}</p>
        {renderCaution?.(row)}
        <ComparableActions row={row} note={renderNote?.(row)} isSelected={isSelected} onSelect={onSelect} />
      </div>
    </li>
  );
}

export default function ComparableCards({ caption, rows, selectedId, ...choices }: ComparablesTableProps) {
  const [orderKey, setOrderKey] = useState(ORDERS[0].key);
  /** Null until the reader turns the chosen order round. */
  const [turned, setTurned] = useState<SortDirection | null>(null);
  const id = useId();
  const orders = [
    ...ORDERS,
    ...(hasComparableField(rows, "bedrooms") ? [BEDROOM_ORDER] : []),
    ...(hasComparableField(rows, "similarityPercent") ? [SIMILARITY_ORDER] : []),
  ];
  const order = orders.find((item) => item.key === orderKey) ?? ORDERS[0];
  const direction = turned ?? order.direction;
  return (
    <div>
      <div className="no-print mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <label htmlFor={id} style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>Sort by</label>
        <select id={id} value={order.key} onChange={(event) => { setOrderKey(event.target.value); setTurned(null); }} className="ws-input min-h-[44px] min-w-0 flex-1 border px-3 sm:flex-none" style={{ ...INPUT_STYLE, ...TYPE.body }}>
          {orders.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select>
        <SecondaryButton size="md" onClick={() => setTurned(direction === "ascending" ? "descending" : "ascending")}>
          <span className="sr-only">Order: </span>{order.words[direction]}<span className="sr-only">. Turn it round</span>
        </SecondaryButton>
      </div>
      <ul aria-label={caption}>
        {sortRows(rows, order.value, direction).map((row) => <ComparableCard key={row.id} row={row} isSelected={row.id === selectedId} {...choices} />)}
      </ul>
    </div>
  );
}
