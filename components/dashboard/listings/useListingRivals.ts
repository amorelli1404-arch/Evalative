"use client";

/** components/dashboard/listings/useListingRivals.ts: the similar homes for sale around a listing, from the agency's imported files, by the one meaning of similar (lib/similarHomes.ts). */

import { useMemo } from "react";
import { appointmentHome, appointmentWork } from "../../../lib/appointmentPrep";
import type { Listing } from "../../../lib/listings";
import { competingHomes, missingFacts, type CompetingHomes } from "../../../lib/similarHomes";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";

export interface ListingRivals {
  /** Null while too little is known of the home itself. */
  competing: CompetingHomes | null;
  /** What the home still needs before others can be called similar, as "living area". */
  missing: string[];
}

export function useListingRivals(listing: Listing, today: string): ListingRivals {
  const { marketRecords, valuations } = useAgency();
  const { recordOf } = useAgencyProperties();
  const record = recordOf(listing.propertyId);
  return useMemo(() => {
    const home = appointmentHome(record, appointmentWork(valuations, listing));
    return home === null ? { competing: null, missing: [] } : { competing: competingHomes(marketRecords, home, today), missing: missingFacts(home) };
  }, [record, valuations, listing, marketRecords, today]);
}
