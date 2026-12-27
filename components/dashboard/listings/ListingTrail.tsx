"use client";

/**
 * components/dashboard/listings/ListingTrail.tsx
 *
 * The line above the seller advice tools: back to the listing they were
 * opened from, and across to the other tool. For a property without an open
 * listing it offers to create one.
 */

import { listingOfProperty } from "../../../lib/listings";
import { useAgency } from "../agency/AgencyProvider";
import { useOpenAgencyPropertyId } from "../agency/useOpenAgencyPropertyId";
import type { PanelProps } from "../PremiumDashboard";
import { TextAction } from "../ui";

export default function ListingTrail({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { clients, listings, isReady, chosenListingId, setChosenListingId, requestListing } = useAgency();
  const propertyId = useOpenAgencyPropertyId();
  if (!isReady) return null;
  // The one it was opened from, also when it is closed; otherwise the property's open one.
  const chosen = listings.find((entry) => entry.id === chosenListingId && entry.propertyId === propertyId) ?? null;
  const listing = chosen ?? listingOfProperty(listings, propertyId);

  const openListing = (id: string) => {
    setChosenListingId(id);
    onNavigate("listings");
  };
  const createListing = () => {
    requestListing({ clientId: clients.find((client) => propertyId !== null && client.propertyIds.includes(propertyId))?.id ?? null, propertyId });
    onNavigate("listings");
  };
  const openPipeline = () => {
    setChosenListingId(null);
    onNavigate("listings");
  };

  return (
    <nav aria-label="Listing" className="no-print mb-4 flex flex-wrap items-center gap-x-6 gap-y-1">
      {listing !== null && <TextAction className="min-h-[44px]" onClick={() => openListing(listing.id)}>Back to the listing</TextAction>}
      {listing === null && propertyId !== null && <TextAction className="min-h-[44px]" onClick={createListing}>Create a listing for this property</TextAction>}
      {listing === null && propertyId === null && <TextAction className="min-h-[44px]" onClick={openPipeline}>Open the pipeline</TextAction>}
    </nav>
  );
}
