"use client";

/**
 * components/dashboard/leads/useLeadRecords.ts
 *
 * The client and the listing a lead is linked to, among the agency's shared
 * records, and the way a lead becomes a listing. The property, the client's
 * link and the listing are made exactly as they are under Listings; the
 * service is then told which listing it was, so nobody makes a second one.
 */

import { useCallback, useEffect, useState } from "react";
import type { RecordKind } from "../../../lib/agency/sharedKeys";
import type { Lead } from "../../../lib/api/leads";
import type { Client } from "../../../lib/clients";
import { clientOfLead, newPropertyOf, type LeadHome } from "../../../lib/leads";
import { EMPTY_LISTING, listingErrors, listingOfProperty, type Listing } from "../../../lib/listings";
import { localDay } from "../../../lib/followUps";
import { EMPTY_FIGURES_DRAFT, EMPTY_HOME_DRAFT } from "../../../lib/onboarding";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useAddTyped } from "../clients/ClientHomeForm";
import { useListingDesk } from "../listings/useListingDesk";
import type { RunLeadChange } from "./useLeadDesk";

const NOT_SENT = "The listing was made, but it has not reached your agency's workspace yet. Check your connection and try again: it is not made twice.";

/** "gone" is a record that was deleted since; "unknown" one that could not be asked for. */
export type LinkState = "none" | "checking" | "here" | "gone" | "unknown";

/** Whether a linked record is on the screen's own list. The service can name one that this browser has not fetched yet, so it fetches before it says that one is gone. */
function useLinkState(kind: RecordKind, key: string | null, isHere: boolean): LinkState {
  const { session } = useAgencyAccount();
  const { isSample } = useAgency();
  const [checked, setChecked] = useState<{ key: string; state: LinkState } | null>(null);
  useEffect(() => {
    if (key === null || isHere || session === null) return undefined;
    let isCurrent = true;
    void session.sync().then(() => {
      if (!isCurrent) return;
      const isRemoved = session.dataOf({ kind, key }) === null;
      setChecked({ key, state: isRemoved || session.getStatus().problem === null ? "gone" : "unknown" });
    });
    return () => { isCurrent = false; };
  }, [kind, key, isHere, session]);
  if (key === null) return "none";
  if (isHere) return "here";
  // The sample is on the screen whole: there is nothing left to ask for.
  if (isSample) return "gone";
  return checked?.key === key ? checked.state : "checking";
}

export interface LeadRecords {
  client: Client | null;
  clientState: LinkState;
  listing: Listing | null;
  listingState: LinkState;
}

export function useLeadRecords(lead: Pick<Lead, "client_key" | "listing_key">): LeadRecords {
  const { clients, listings } = useListingDesk();
  const client = clientOfLead(clients, lead.client_key);
  const listing = listings.find(({ id }) => encodeURIComponent(id) === lead.listing_key) ?? null;
  return {
    client,
    clientState: useLinkState("client", lead.client_key, client !== null),
    listing,
    listingState: useLinkState("listing", lead.listing_key, listing !== null),
  };
}

/** Puts a lead in the pipeline: on `propertyId`, or on a new property for the address. Answers what went wrong, or null. */
export function useAddToPipeline(lead: Lead, client: Client | null, run: RunLeadChange) {
  const { session } = useAgencyAccount();
  const { ownRecords } = useAgencyProperties();
  const desk = useListingDesk();
  const agent = lead.holder?.name ?? lead.answered_by?.name ?? "";

  const addListing = (propertyId: string, listingId: string): string | null => {
    const details = { ...EMPTY_LISTING, propertyId, clientId: client?.id ?? null, agent };
    const [problem] = Object.values(listingErrors(desk.listings, details, null, localDay(new Date())));
    return problem ?? desk.add(details, listingId);
  };
  // The listing's id waits in the closure of each press; the property is taken back if the listing cannot be made.
  const [listingId, setListingId] = useState(() => `listing-${crypto.randomUUID()}`);
  const addTyped = useAddTyped((propertyId) => addListing(propertyId, listingId));

  const link = useCallback(async (id: string): Promise<string | null> => {
    const key = encodeURIComponent(id);
    // Twice: the first may be one that was under way before the listing was made.
    await session?.sync();
    await session?.sync();
    if (!session?.dataOf({ kind: "listing", key })) return NOT_SENT;
    return run((leads) => leads.linkListing(lead.id, key));
  }, [session, run, lead.id]);

  return async (home: LeadHome, propertyId: string | null): Promise<string | null> => {
    const open = listingOfProperty(desk.listings, propertyId);
    if (open !== null) return link(open.id);
    const { name, location } = newPropertyOf(ownRecords, home);
    const problem = propertyId === null ? addTyped({ ...EMPTY_HOME_DRAFT, name, location }, EMPTY_FIGURES_DRAFT) : addListing(propertyId, listingId);
    if (problem !== null) return problem;
    // Pressed again, it must not reuse an id that is taken.
    setListingId(`listing-${crypto.randomUUID()}`);
    return link(listingId);
  };
}
