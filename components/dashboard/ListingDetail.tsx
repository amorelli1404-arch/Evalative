"use client";

/**
 * components/dashboard/ListingDetail.tsx
 *
 * One listing from the market map, in full: what it asks, how that compares
 * with the other sale listings per square foot, how long it has been listed
 * and how it differs from the home. Prices are asking prices. A field the
 * listing does not carry reads "Not reported", never zero.
 */

import { useEffect, useRef, type ReactNode } from "react";
import { MIN_LISTINGS_FOR_MEDIAN, medianSqftDifference, type MapListing } from "../../lib/mapListings";
import { prefersReducedMotion, scrollBehaviorFor } from "../../lib/motion";
import { formatAsOf } from "../../lib/sourceMeta";
import { DataTag, StatusDot } from "./states";
import { COLORS, TYPE } from "./theme";
import { TextAction, formatCurrency, formatPercent } from "./ui";

export const KIND_COPY: Record<MapListing["kind"], { label: string; amountLabel: string; color: string; unit: string }> = {
  sale: { label: "Sale listing", amountLabel: "Asking price", color: COLORS.moss, unit: "" },
  rental: { label: "Rental", amountLabel: "Asking rent", color: COLORS.ochre, unit: "/mo" },
};

const NOT_REPORTED = "Not reported";
/** A difference that rounds to nothing is said in words instead of "0% above". */
const LEVEL_WITHIN_PERCENT = 0.5;

/** "$212/sq ft" for a sale, "$1.60/sq ft" for a monthly rent. */
export function formatPerSqft(kind: MapListing["kind"], amount: number): string {
  return `${kind === "sale" ? formatCurrency(Math.round(amount)) : `$${amount.toFixed(2)}`}/sq ft`;
}

const orNotReported = (value: number | null, format: (value: number) => string): string => (value !== null ? format(value) : NOT_REPORTED);

/** How the listing's price per sq ft sits against the other sale listings. Null for a rental or a listing with no such figure. */
function medianSentence(listing: MapListing, listings: readonly MapListing[]): string | null {
  if (listing.kind !== "sale" || listing.amountPerSqft === null) return null;
  const result = medianSqftDifference(listing, listings);
  if (result === null) return `Fewer than ${MIN_LISTINGS_FOR_MEDIAN} sale listings here report a price and a size, so there is no median to compare with.`;
  const reference = `the ${formatPerSqft("sale", result.median)} median of the ${result.count} sale listings here that report a price and a size`;
  const size = Math.abs(result.differencePercent);
  if (size < LEVEL_WITHIN_PERCENT) return `About level with ${reference}.`;
  return `${formatPercent(size, 0)} ${result.differencePercent > 0 ? "above" : "below"} ${reference}.`;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-2.5 min-w-0" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <dt style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{label}</dt>
      <dd className="mt-1" style={{ ...TYPE.body, color: children === NOT_REPORTED ? COLORS.inkMuted : COLORS.ink }}>{children}</dd>
    </div>
  );
}

function Relevance({ listing }: { listing: MapListing }) {
  if (!listing.relevance) return null;
  const { lines, tierLabel, missing } = listing.relevance;
  const reported = lines.filter((line) => line.standing !== "missing");
  return (
    <div className="mt-5">
      <h4 style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>Compared with this home: {tierLabel.toLowerCase()}</h4>
      {reported.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1">
          {reported.map((line) => (
            <li key={line.key} style={{ ...TYPE.caption, color: line.standing === "caution" ? COLORS.ochre : COLORS.ink }}>
              {line.standing === "caution" ? "Check: " : ""}{line.text}
            </li>
          ))}
        </ul>
      )}
      {missing.length > 0 && (
        <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {lines.filter((line) => line.standing === "missing").map((line) => line.text).join(" · ")}
        </p>
      )}
    </div>
  );
}

interface ListingDetailProps {
  listing: MapListing;
  /** Every listing around the home, for the median. */
  listings: readonly MapListing[];
  isDemo: boolean;
  onBack: () => void;
}

/** Give it `key={listing.id}`: each listing opened takes focus, so the change is announced and comes into view. */
export default function ListingDetail({ listing, listings, isDemo, onBack }: ListingDetailProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const kind = KIND_COPY[listing.kind];
  const median = medianSentence(listing, listings);
  const headingId = `listing-detail-${listing.id}`;

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    sectionRef.current?.scrollIntoView({ block: "nearest", behavior: scrollBehaviorFor(prefersReducedMotion()) });
  }, []);

  return (
    <section ref={sectionRef} aria-labelledby={headingId} className="ws-fade ws-anchor">
      <TextAction onClick={onBack}>Back to listings</TextAction>
      <p className="mt-4 flex flex-wrap items-center gap-2" style={{ ...TYPE.caption, color: kind.color }}>
        <StatusDot color={kind.color} />
        {kind.label}
        {isDemo && <DataTag kind="Demo data" />}
      </p>
      <h3 ref={headingRef} id={headingId} tabIndex={-1} className="mt-1 break-words" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{listing.address}</h3>

      <p className="mt-4" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{kind.amountLabel}</p>
      <p className="mt-1" style={{ ...(listing.amount !== null ? TYPE.figureLarge : TYPE.body), color: listing.amount !== null ? COLORS.ink : COLORS.inkMuted }}>
        {orNotReported(listing.amount, (amount) => `${formatCurrency(amount)}${kind.unit}`)}
      </p>
      {median && <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{median}</p>}

      <dl className="mt-4 grid grid-cols-2 gap-x-5">
        <Fact label={listing.kind === "sale" ? "Price per sq ft" : "Rent per sq ft"}>{orNotReported(listing.amountPerSqft, (amount) => formatPerSqft(listing.kind, amount))}</Fact>
        <Fact label="Size">{orNotReported(listing.sqft, (sqft) => `${sqft.toLocaleString("en-US")} sq ft`)}</Fact>
        <Fact label="Bedrooms">{orNotReported(listing.bedrooms, String)}</Fact>
        <Fact label="Bathrooms">{orNotReported(listing.bathrooms, String)}</Fact>
        <Fact label="Days on market">{orNotReported(listing.daysOnMarket, (days) => `${days} day${days === 1 ? "" : "s"}`)}</Fact>
        <Fact label="Listed">{formatAsOf(listing.listedDate) ?? NOT_REPORTED}</Fact>
        <Fact label="Distance">{orNotReported(listing.distanceMiles, (miles) => `${miles.toFixed(1)} mi away`)}</Fact>
      </dl>

      <Relevance listing={listing} />

      {listing.position === null && <p className="mt-4" style={{ ...TYPE.caption, color: COLORS.ochre }}>Not on the map: no coordinates returned.</p>}
      <p className="mt-4" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Earlier prices are not reported for listings.</p>
    </section>
  );
}
