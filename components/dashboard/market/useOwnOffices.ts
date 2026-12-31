"use client";

/** components/dashboard/market/useOwnOffices.ts: which offices in the imported files are the agency's own (lib/marketOffices.ts), and whose each record is. */

import { useMemo } from "react";
import { officesIn, ownOfficesIn, ownershipOf, type Ownership } from "../../../lib/marketOffices";
import { settingsOf } from "../../../lib/opportunitySettings";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyIdentity } from "../agency/useAgencyIdentity";
import { useAgencyProperties } from "../agency/useAgencyProperties";

export interface OwnOffices {
  /** Every office the files name. */
  offices: string[];
  own: string[];
  /** Somebody chose them; otherwise the one with the agency's name counts. */
  isChosen: boolean;
  ownership: Ownership;
}

export function useOwnOffices(): OwnOffices {
  const { marketRecords, listings, opportunitySettings } = useAgency();
  const { branding } = useAgencyIdentity();
  const { recordOf } = useAgencyProperties();
  const chosen = settingsOf(opportunitySettings).ownOffices;
  const agencyName = branding?.agency_name ?? "";
  const offices = useMemo(() => officesIn(marketRecords), [marketRecords]);
  const own = useMemo(() => ownOfficesIn(marketRecords, chosen ?? [], agencyName), [marketRecords, chosen, agencyName]);
  const ownership = useMemo(() => ownershipOf({ ownOffices: own, listings, recordOf }), [own, listings, recordOf]);
  return { offices, own, isChosen: chosen !== undefined, ownership };
}
