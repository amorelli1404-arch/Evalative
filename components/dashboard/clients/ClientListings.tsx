"use client";

/**
 * components/dashboard/clients/ClientListings.tsx
 *
 * One client's listings: which property, where each stands and its list
 * price, with the way into the listing itself. They are changed under
 * Listings, not here.
 */

import { LISTING_STAGES, sortListings, type Listing } from "../../../lib/listings";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { SecondaryButton } from "../cards";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { formatCurrency } from "../ui";

const RULE = `1px solid ${COLORS.hairline}`;
const MUTED = { ...TYPE.caption, color: COLORS.inkMuted } as const;
const VALUE = { ...TYPE.body, ...TYPE.figure, fontWeight: 600, color: COLORS.ink } as const;
const PROPERTY_GONE = "Property not available";

export interface ClientListingsProps {
  listings: readonly Listing[];
  recordOf: (propertyId: string | null) => PropertyRecord | null;
  /** Null opens the listings to add one. */
  onOpenListing: (listingId: string | null) => void;
}

function ListingRow({ listing, title, onOpen }: { listing: Listing; title: string; onOpen: () => void }) {
  return (
    <li className="py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3" style={{ borderTop: RULE }}>
      <p className="min-w-0 flex-1 basis-48 break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</p>
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        <div>
          <dt style={MUTED}>Stage</dt>
          <dd style={VALUE}>{LISTING_STAGES[listing.stage]}</dd>
        </div>
        <div>
          <dt style={MUTED}>List price</dt>
          <dd style={VALUE}>{listing.listPrice === null ? "Not set" : formatCurrency(listing.listPrice)}</dd>
        </div>
      </dl>
      <span className="no-print"><SecondaryButton size="md" onClick={onOpen}>Open the listing<span className="sr-only">: {title}</span></SecondaryButton></span>
    </li>
  );
}

export default function ClientListings({ listings, recordOf, onOpenListing }: ClientListingsProps) {
  return (
    <section aria-labelledby="client-listings-title">
      <h4 id="client-listings-title" className="mb-3" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Listings</h4>
      {listings.length === 0 ? (
        <EmptyState title="No listing yet">Add one to track its stage, list price and days on market, and to prepare the listing presentation.</EmptyState>
      ) : (
        <ul>
          {sortListings(listings).map((listing) => (
            <ListingRow key={listing.id} listing={listing} title={recordOf(listing.propertyId)?.title ?? PROPERTY_GONE} onOpen={() => onOpenListing(listing.id)} />
          ))}
        </ul>
      )}
      <div className="no-print mt-4 pt-4" style={{ borderTop: RULE }}>
        <SecondaryButton size="md" onClick={() => onOpenListing(null)}>Add a listing</SecondaryButton>
      </div>
    </section>
  );
}
