"use client";

/**
 * components/dashboard/ListingRow.tsx
 *
 * One comparable listing, written the same way wherever listings are listed:
 * what it asks and its price per square foot, its address and distance, then
 * its kind, rooms, size and time listed. Every amount is labeled as asking,
 * and a fact the listing did not report is named instead of left to guess.
 */

import type { ComparableRow } from "../../lib/comparableRows";
import type { MapListing } from "../../lib/mapListings";
import { listingFacts } from "../../lib/marketOverview";
import { ListingMark } from "./marketParts";
import { COLORS, TYPE } from "./theme";
import { formatCurrency } from "./ui";

/** What a row needs to know. Rooms are undefined when their source never carries them. */
export interface ListingFigures extends Pick<MapListing, "kind" | "address" | "amount" | "amountPerSqft" | "distanceMiles" | "sqft" | "daysOnMarket"> {
  bedrooms?: number | null;
  bathrooms?: number | null;
}

export const KIND_COPY: Record<MapListing["kind"], { label: string; amountLabel: string; unit: string; missingAmount: string }> = {
  sale: { label: "Sale listing", amountLabel: "Asking price", unit: "", missingAmount: "Price not reported" },
  rental: { label: "Rental listing", amountLabel: "Asking rent", unit: "/mo", missingAmount: "Rent not reported" },
};

/** "$212/sq ft" for a sale, "$1.60/sq ft" for a monthly rent. */
export function formatPerSqft(kind: MapListing["kind"], amount: number): string {
  return `${kind === "sale" ? formatCurrency(Math.round(amount)) : `$${amount.toFixed(2)}`}/sq ft`;
}

/** The table's rows are all sale listings. */
export function figuresFromRow({ askingPrice, pricePerSqft, address, distanceMiles, sqft, daysOnMarket, bedrooms, bathrooms }: ComparableRow): ListingFigures {
  return { kind: "sale", amount: askingPrice, amountPerSqft: pricePerSqft, address, distanceMiles, sqft, daysOnMarket, bedrooms, bathrooms };
}

function Amount({ listing, isExcluded }: { listing: ListingFigures; isExcluded: boolean }) {
  const kind = KIND_COPY[listing.kind];
  if (listing.amount === null) return <span style={{ ...TYPE.body, fontWeight: 500, color: COLORS.inkMuted }}>{kind.missingAmount}</span>;
  return (
    <span style={{ ...TYPE.body, ...TYPE.figure, fontSize: "1rem", fontWeight: 600, color: isExcluded ? COLORS.inkMuted : COLORS.ink }}>
      <span style={{ textDecoration: isExcluded ? "line-through" : undefined }}>{formatCurrency(listing.amount)}{kind.unit}</span>
      <span style={{ ...TYPE.source, fontWeight: 400, color: COLORS.inkMuted }}> asking</span>
    </span>
  );
}

interface ListingRowProps {
  listing: ListingFigures;
  isSelected?: boolean;
  /** The mark the listing has on the map beside it. Leave out where there is no map. */
  hasMark?: boolean;
  /** Left out of the estimate: struck through, and still readable. */
  isExcluded?: boolean;
}

/** Spans only, so it can be the content of a button. */
export default function ListingRow({ listing, isSelected = false, hasMark = true, isExcluded = false }: ListingRowProps) {
  const { reported, missing } = listingFacts(listing);
  return (
    <span className={`grid min-w-0 flex-1 items-baseline gap-x-3 gap-y-0.5 text-left ${hasMark ? "grid-cols-[18px_minmax(0,1fr)_auto]" : "grid-cols-[minmax(0,1fr)_auto]"}`}>
      {hasMark && <span className="self-center"><ListingMark kind={listing.kind} size={18} isOutlined={isSelected} /></span>}
      <Amount listing={listing} isExcluded={isExcluded} />
      <span className="text-right" style={{ ...TYPE.caption, ...TYPE.figure, color: isExcluded ? COLORS.inkMuted : COLORS.ink }}>
        {listing.amountPerSqft !== null && formatPerSqft(listing.kind, listing.amountPerSqft)}
      </span>
      <span className={`break-words ${hasMark ? "col-start-2" : "col-start-1"}`} style={{ ...TYPE.caption, color: isExcluded ? COLORS.inkMuted : COLORS.ink }}>{listing.address}</span>
      <span className="text-right" style={{ ...TYPE.caption, ...TYPE.figure, color: COLORS.inkMuted }}>
        {listing.distanceMiles === null ? "Distance not reported" : `${listing.distanceMiles.toFixed(1)} mi`}
      </span>
      <span className={`col-span-2 ${hasMark ? "col-start-2" : "col-start-1"}`} style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        {[KIND_COPY[listing.kind].label, ...reported].join(" · ")}
        {missing.length > 0 && <span className="block">Not reported: {missing.join(", ")}</span>}
      </span>
    </span>
  );
}
