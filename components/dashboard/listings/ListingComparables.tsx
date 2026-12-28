"use client";

/**
 * components/dashboard/listings/ListingComparables.tsx
 *
 * The properties the listing is compared with: the ones found by the lookup
 * and the ones the agent adds. Each says whether its price is asked or sold
 * for and where it comes from.
 */

import { useRef, useState } from "react";
import { MAX_COMPARABLES, type Listing } from "../../../lib/listings";
import type { PricingComparable } from "../../../lib/pricingStrategy";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import type { ListingMarket } from "../agency/useListingMarket";
import { Card, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { DataTable, TextAction, formatCurrency, type DataTableColumn } from "../ui";
import { draftKey, useDraftShelf } from "../useKeptDraft";
import ComparableForm, { COMPARABLE_KINDS } from "./ComparableForm";
import { MarketFailed, MarketSource, missingComparables } from "./MarketSource";
import type { PatchListing } from "./useListingDesk";

const SOURCE_LABEL: Record<PricingComparable["source"], string> = { lookup: "Property lookup", entered: "Entered by the agent", sample: "Sample data" };
const NOT_KNOWN = "Not known";
const SMALL = { ...TYPE.caption, color: COLORS.inkMuted } as const;

/** One decimal, and never "0.0 mi" for the house next door. */
const distanceText = (miles: number): string => (miles < 0.1 ? "Under 0.1 mi away" : `${miles.toFixed(1)} mi away`);

function columnsFor(onRemove: (comp: PricingComparable) => void): DataTableColumn<PricingComparable>[] {
  return [
    {
      key: "address", label: "Property", isRowHeader: true, minWidth: 150,
      cell: (comp) => (
        <span className="block min-w-0 break-words">
          <span className="block" style={{ fontWeight: 600 }}>{comp.address}</span>
          <span className="block" style={SMALL}>{[SOURCE_LABEL[comp.source], comp.distanceMiles === null ? "" : distanceText(comp.distanceMiles)].filter(Boolean).join(", ")}</span>
          {comp.source === "entered" && <TextAction className="no-print min-h-[44px]" onClick={() => onRemove(comp)}>Remove<span className="sr-only"> {comp.address}</span></TextAction>}
        </span>
      ),
    },
    { key: "kind", label: "Price is", cell: (comp) => COMPARABLE_KINDS[comp.kind], sortValue: (comp) => comp.kind },
    { key: "price", label: "Price", isNumeric: true, color: COLORS.ink, cell: (comp) => formatCurrency(comp.price), sortValue: (comp) => comp.price },
    { key: "sqft", label: "Sq ft", isNumeric: true, cell: (comp) => (comp.sqft === null ? NOT_KNOWN : comp.sqft.toLocaleString("en-US")), sortValue: (comp) => comp.sqft },
    { key: "perSqft", label: "Per sq ft", isNumeric: true, cell: (comp) => (comp.sqft === null || comp.sqft <= 0 ? NOT_KNOWN : formatCurrency(comp.price / comp.sqft)), sortValue: (comp) => (comp.sqft === null || comp.sqft <= 0 ? null : comp.price / comp.sqft) },
    { key: "days", label: "Days on market", isNumeric: true, cell: (comp) => (comp.daysOnMarket === null ? NOT_KNOWN : comp.daysOnMarket.toLocaleString("en-US")), sortValue: (comp) => comp.daysOnMarket },
  ];
}

interface ListingComparablesProps {
  listing: Listing;
  record: PropertyRecord | null;
  market: ListingMarket;
  onPatch: PatchListing;
}

export default function ListingComparables({ listing, record, market, onPatch }: ListingComparablesProps) {
  const draftName = draftKey("comparable", listing.id);
  const shelf = useDraftShelf();
  // Open again where something was typed and not saved.
  const [isAdding, setIsAdding] = useState(() => shelf.find(draftName) !== null);
  const [message, setMessage] = useState("");
  const messageRef = useRef<HTMLParagraphElement>(null);
  const addRef = useRef<HTMLDivElement>(null);
  const isFull = listing.comparables.length >= MAX_COMPARABLES;

  // What was pressed is gone after each of these, so the focus goes to what happened.
  const close = (text: string) => {
    setIsAdding(false);
    setMessage(text);
    messageRef.current?.focus();
  };
  const cancel = () => {
    setIsAdding(false);
    window.requestAnimationFrame(() => addRef.current?.querySelector("button")?.focus());
  };
  const remove = (comp: PricingComparable) => {
    const problem = onPatch((current) => ({ comparables: current.comparables.filter((entry) => entry.id !== comp.id) }), "");
    close(problem ?? `${comp.address} was removed.`);
  };

  return (
    <Card title="Comparables" titleId="listing-comparables-title" description={`Used by the pricing strategy above. You can add up to ${MAX_COMPARABLES} of your own.`}>
      <div className="flex flex-col gap-4">
        <p ref={messageRef} role="status" tabIndex={-1} className={message === "" ? "sr-only" : ""} style={{ ...TYPE.body, color: COLORS.ink }}>{message}</p>
        {market.hasFailed && <MarketFailed />}
        {market.isLoading && <p role="status" style={{ ...TYPE.body, color: COLORS.ink }}>Loading comparables.</p>}
        {market.comparables.length === 0 && !market.isLoading && !market.hasFailed && <p style={{ ...TYPE.body, color: COLORS.ink }}>{missingComparables(record)}</p>}
        {market.comparables.length > 0 && (
          <div className="min-w-0 overflow-x-auto">
            <DataTable caption="Comparables" mobile="stack" columns={columnsFor(remove)} rows={[...market.comparables]} rowKey={(comp) => comp.id} />
          </div>
        )}
        {market.replaced.length > 0 && (
          <p style={{ ...TYPE.body, color: COLORS.ink }}>
            The lookup also found {market.replaced.join("; ")}. Each home is counted once, with the figures you entered. If yours is a different home, add it again with its unit or ZIP code.
          </p>
        )}
        <MarketSource market={market} />
        {isAdding ? (
          <div className="no-print pt-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <ComparableForm
              draftName={draftName}
              onCancel={cancel}
              onAdd={(comparable) => {
                const problem = onPatch((current) => ({ comparables: [...current.comparables, comparable] }), "");
                if (problem === null) close(`${comparable.address} was added.`);
                return problem;
              }}
            />
          </div>
        ) : isFull ? (
          <p style={SMALL}>You have added {MAX_COMPARABLES} comparables. Remove one to add another.</p>
        ) : (
          <div ref={addRef} className="no-print"><SecondaryButton size="md" onClick={() => { setMessage(""); setIsAdding(true); }}>Add a comparable</SecondaryButton></div>
        )}
      </div>
    </Card>
  );
}
