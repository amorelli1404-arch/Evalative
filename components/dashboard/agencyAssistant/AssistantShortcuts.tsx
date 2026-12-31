"use client";

/** components/dashboard/agencyAssistant/AssistantShortcuts.tsx: what the Assistant can do about the property or listing on the screen. */

import { aboutProperty } from "../../../lib/agencyAssistant/ask";
import type { Listing } from "../../../lib/listings";
import { listingOfProperty } from "../../../lib/listings";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { SecondaryButton } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { useAssistantShortcuts } from "./useAssistant";

export default function AssistantShortcuts({ propertyId, listing: shown, className = "mt-3", onNavigate }: { propertyId: string; listing?: Listing; className?: string } & Pick<PanelProps, "onNavigate">) {
  const { listings, valuations, isReady } = useAgency();
  const { recordOf } = useAgencyProperties();
  const { answer, write } = useAssistantShortcuts(onNavigate);
  if (!isReady || recordOf(propertyId) === null) return null;
  // A listing's page has a brief, matching buyers and a seller update of its own, so there the buttons say what the Assistant adds.
  const listing = shown ?? listingOfProperty(listings, propertyId);
  const about = { ...aboutProperty({ listings, valuations }, propertyId), listingId: listing?.id ?? null };
  return (
    <section aria-label="Assistant" className={`ws-panel no-print ${className} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 md:px-5`}>
      <p style={{ ...TYPE.body, color: COLORS.ink }}>Assistant</p>
      <div className="flex flex-wrap gap-2">
        <SecondaryButton size="md" onClick={() => answer("brief", about)}>{shown === undefined ? "Appointment brief" : "What is on record"}</SecondaryButton>
        <SecondaryButton size="md" onClick={() => answer("buyers", about)}>{shown === undefined ? "Matching buyers" : "Buyers and leads"}</SecondaryButton>
        {about.valuationId !== null && <SecondaryButton size="md" onClick={() => answer("comparables", about)}>Supporting sales</SecondaryButton>}
        {listing !== null && <SecondaryButton size="md" onClick={() => write({ kind: "seller", listingId: listing.id })}>Message to the seller</SecondaryButton>}
      </div>
    </section>
  );
}
