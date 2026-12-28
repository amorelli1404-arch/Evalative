"use client";

/**
 * components/dashboard/ListingDetail.tsx
 *
 * The rest of what is known about one listing, opened under its row: how its
 * price compares with the other sale listings per square foot, how long it
 * has been listed and how it differs from the home. Prices are asking
 * prices. A field the listing does not carry reads "Not reported", never
 * zero.
 */

import type { ReactNode } from "react";
import { MIN_LISTINGS_FOR_MEDIAN, medianSqftDifference, type MapListing } from "../../lib/mapListings";
import { formatAsOf } from "../../lib/sourceMeta";
import { MapButton } from "./comparableControls";
import { KIND_COPY, formatPerSqft } from "./ListingRow";
import { COLORS, TYPE } from "./theme";
import { TextAction, formatCurrency, formatPercent } from "./ui";

const NOT_REPORTED = "Not reported";
/** A difference that rounds to nothing is said in words instead of "0% above". */
const LEVEL_WITHIN_PERCENT = 0.5;

const orNotReported = (value: number | null, format: (value: number) => string): string => (value !== null ? format(value) : NOT_REPORTED);

/** How the listing's price per sq ft sits against the other sale listings. Null for a rental or a listing with no such figure. */
function medianSentence(listing: MapListing, listings: readonly MapListing[]): string | null {
  if (listing.kind !== "sale" || listing.amountPerSqft === null) return null;
  const result = medianSqftDifference(listing, listings);
  if (result === null) return `Fewer than ${MIN_LISTINGS_FOR_MEDIAN} sale listings here report a price and a size, so there is no middle value to compare with.`;
  const reference = `the ${formatPerSqft("sale", result.median)} middle value of the ${result.count} sale listings here that report a price and a size`;
  const size = Math.abs(result.differencePercent);
  if (size < LEVEL_WITHIN_PERCENT) return `About level with ${reference}.`;
  return `${formatPercent(size, 0)} ${result.differencePercent > 0 ? "above" : "below"} ${reference}.`;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt style={{ ...TYPE.source, color: COLORS.inkMuted }}>{label}</dt>
      <dd style={{ ...TYPE.caption, ...TYPE.figure, fontWeight: 500, color: children === NOT_REPORTED ? COLORS.inkMuted : COLORS.ink }}>{children}</dd>
    </div>
  );
}

function Relevance({ listing }: { listing: MapListing }) {
  if (!listing.relevance) return null;
  const { lines, tierLabel } = listing.relevance;
  const reported = lines.filter((line) => line.standing !== "missing");
  const missing = lines.filter((line) => line.standing === "missing");
  return (
    <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <h4 style={{ ...TYPE.fieldLabel, color: COLORS.ink }}>Compared with this property: {tierLabel.toLowerCase()}</h4>
      {reported.length > 0 && (
        <ul className="mt-1 grid sm:grid-cols-2 gap-x-4">
          {reported.map((line) => (
            <li key={line.key} className="first-letter:uppercase" style={{ ...TYPE.caption, color: line.standing === "caution" ? COLORS.ochre : COLORS.inkMuted }}>
              {line.standing === "caution" ? "Check: " : ""}{line.text}
            </li>
          ))}
        </ul>
      )}
      {missing.length > 0 && <p className="mt-1 first-letter:uppercase" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{missing.map((line) => line.text).join(" · ")}</p>}
    </div>
  );
}

interface ListingDetailProps {
  id: string;
  listing: MapListing;
  /** Every listing around the home, for the median. */
  listings: readonly MapListing[];
  onClose: () => void;
  /** Brings the map back into view, where it is not beside the list. Left out when the listing is not on it. */
  onShowMap?: () => void;
}

export default function ListingDetail({ id, listing, listings, onClose, onShowMap }: ListingDetailProps) {
  const kind = KIND_COPY[listing.kind];
  const median = medianSentence(listing, listings);
  return (
    <div id={id} role="region" aria-label={`Details of ${listing.address}`} className="ws-fade px-4 pb-4 sm:pl-[46px]">
      {median && <p className="mb-3" style={{ ...TYPE.caption, color: COLORS.ink }}>{median}</p>}
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2">
        <Fact label={kind.amountLabel}>{orNotReported(listing.amount, (amount) => `${formatCurrency(amount)}${kind.unit}`)}</Fact>
        <Fact label={listing.kind === "sale" ? "Price per sq ft" : "Rent per sq ft"}>{orNotReported(listing.amountPerSqft, (amount) => formatPerSqft(listing.kind, amount))}</Fact>
        <Fact label="Size">{orNotReported(listing.sqft, (sqft) => `${sqft.toLocaleString("en-US")} sq ft`)}</Fact>
        <Fact label="Bedrooms">{orNotReported(listing.bedrooms, String)}</Fact>
        <Fact label="Bathrooms">{orNotReported(listing.bathrooms, String)}</Fact>
        <Fact label="Distance">{orNotReported(listing.distanceMiles, (miles) => `${miles.toFixed(1)} mi away`)}</Fact>
        <Fact label="Days on market">{orNotReported(listing.daysOnMarket, (days) => `${days} day${days === 1 ? "" : "s"}`)}</Fact>
        <Fact label="Listed">{formatAsOf(listing.listedDate) ?? NOT_REPORTED}</Fact>
        <Fact label="Earlier prices">{NOT_REPORTED}</Fact>
      </dl>
      <Relevance listing={listing} />
      <div className="no-print mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
        {onShowMap && <MapButton address={listing.address} onClick={onShowMap} className="lg:hidden" />}
        <TextAction onClick={onClose}>Close details</TextAction>
      </div>
    </div>
  );
}
