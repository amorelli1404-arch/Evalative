"use client";

/**
 * components/dashboard/PropertyClientLine.tsx
 *
 * One slim line under the property header: which client the open property
 * belongs to and how its listing stands, with a button to each. Without an
 * open listing it offers to create one. Where an agency keeps work apart, a
 * property without a client also says who looks after it.
 */

import { clientOfProperty } from "../../lib/clients";
import { LISTING_STAGES, listingOfProperty, type Listing } from "../../lib/listings";
import { useAgency } from "./agency/AgencyProvider";
import { useOpenAgencyPropertyId } from "./agency/useOpenAgencyPropertyId";
import { useCanBeElsewhere } from "./agency/useWorkScope";
import { HomePerson } from "./agency/WorkPerson";
import { SecondaryButton } from "./cards";
import type { PanelProps } from "./PremiumDashboard";
import { DataTag } from "./states";
import { COLORS, TYPE } from "./theme";
import { formatCurrency } from "./ui";

function listingText(listing: Listing | null): string {
  if (listing === null) return "No open listing.";
  const price = listing.listPrice === null ? "no list price entered" : `list price ${formatCurrency(listing.listPrice)}`;
  return `Listing: ${LISTING_STAGES[listing.stage]}, ${price}.`;
}

export default function PropertyClientLine({ onNavigate }: Pick<PanelProps, "onNavigate">) {
  const { clients, listings, isReady, isSample, setChosenId, setChosenListingId, requestListing } = useAgency();
  const propertyId = useOpenAgencyPropertyId();
  // A colleague may have the client, out of sight here.
  const noClient = useCanBeElsewhere() ? "No client in your list." : "No client yet.";
  if (!isReady || propertyId === null) return null;

  const listing = listingOfProperty(listings, propertyId);
  const client = clientOfProperty(clients, propertyId) ?? clients.find((entry) => entry.id === listing?.clientId) ?? null;
  const isSampleRecord = isSample && (client !== null || listing !== null);

  const openClient = (clientId: string) => {
    setChosenId(clientId);
    onNavigate("clients");
  };
  const openListing = (listingId: string | null) => {
    if (listingId === null) requestListing({ clientId: client?.id ?? null, propertyId });
    else setChosenListingId(listingId);
    onNavigate("listings");
  };

  return (
    <section aria-label="Client and listing" className="ws-panel mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 md:px-5">
      <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 break-words" style={{ ...TYPE.body, color: COLORS.ink }}>
        <span className="min-w-0 break-words">{client === null ? noClient : `Client: ${client.name}.`}</span>
        <span>{listingText(listing)}</span>
        {isSampleRecord && <DataTag kind="Sample data" />}
      </p>
      {client === null && !isSampleRecord && <div className="order-last w-full empty:hidden"><HomePerson key={propertyId} propertyId={propertyId} /></div>}
      <div className="no-print flex flex-wrap gap-2">
        {client !== null && <SecondaryButton size="md" onClick={() => openClient(client.id)}>Open client</SecondaryButton>}
        {listing === null
          ? <SecondaryButton size="md" onClick={() => openListing(null)}>Create a listing</SecondaryButton>
          : <SecondaryButton size="md" onClick={() => openListing(listing.id)}>Open listing</SecondaryButton>}
      </div>
    </section>
  );
}
