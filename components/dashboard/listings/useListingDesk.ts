"use client";

/**
 * components/dashboard/listings/useListingDesk.ts
 *
 * The listings joined to their properties and clients, and every change to
 * them with what to tell the agent. A change that this browser refused to
 * keep comes back as a sentence, for the field or form it was made in.
 */

import { useState } from "react";
import { assignProperty, clientOfProperty } from "../../../lib/clients";
import { EMPTY_LISTING, addListing, updateListing, withoutPropertyFigures, type Listing, type ListingDetails } from "../../../lib/listings";
import { useAgency, type Removal } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { afterRemoval } from "../removed/removedText";

const NOT_KEPT = "This browser refused to keep the change, so nothing was saved. Its storage may be full or blocked.";
const DETAIL_KEYS = Object.keys(EMPTY_LISTING) as (keyof ListingDetails)[];
const EXTRA_KEYS = ["originalPrice", "soldPrice", "endedAs", "endedOn"] as const;

/** What the form writes: the details, and what only some listings have. */
export type ListingDraft = ListingDetails & Pick<Listing, (typeof EXTRA_KEYS)[number]>;

export type ListingChange = Parameters<typeof updateListing>[2];

/** Only what was edited: another tab may have changed the rest since the form opened. */
function editedDetails(opened: ListingDraft, draft: ListingDraft): Partial<ListingDraft> {
  return [...DETAIL_KEYS, ...EXTRA_KEYS].reduce<Partial<ListingDraft>>((edits, key) => (draft[key] === opened[key] ? edits : { ...edits, [key]: draft[key] }), {});
}

const extrasOf = (draft: ListingDraft): Partial<ListingDraft> =>
  EXTRA_KEYS.reduce<Partial<ListingDraft>>((extras, key) => (draft[key] === undefined ? extras : { ...extras, [key]: draft[key] }), {});

export interface DeskStatus {
  text: string;
  /** Written on the page. Otherwise it is only read out, so that saving a field moves nothing under the pointer. */
  isShown: boolean;
}

const NO_STATUS: DeskStatus = { text: "", isShown: false };

export function useListingDesk() {
  const { clients, listings, updateClients, updateListings, removeRecord, setChosenListingId } = useAgency();
  const { recordOf } = useAgencyProperties();
  const [status, setStatus] = useState<DeskStatus>(NO_STATUS);

  /** A property without a client goes under the client of its listing, so the client's page and reports agree with it. */
  const fileProperty = ({ clientId, propertyId }: ListingDetails): string => {
    const client = clients.find((entry) => entry.id === clientId);
    if (!client || clientOfProperty(clients, propertyId) !== null) return "";
    const isFiled = updateClients((list) => assignProperty(list, propertyId, client.id));
    return isFiled ? ` The property is now filed under ${client.name}.` : ` The property could not be filed under ${client.name}.`;
  };

  /** `id` is given by whoever has to know it afterwards. */
  const add = (details: ListingDraft, id = `listing-${crypto.randomUUID()}`): string | null => {
    const extras = extrasOf(details);
    const added = (list: readonly Listing[]): Listing[] => {
      const next = addListing(list, details, id, new Date());
      return Object.keys(extras).length === 0 ? next : updateListing(next, id, extras, new Date());
    };
    if (!updateListings(added)) return NOT_KEPT;
    setStatus({ text: `The listing was added.${fileProperty(details)}`, isShown: true });
    setChosenListingId(id);
    return null;
  };

  /** `isCleared`: what was entered for the property before goes, as the agent chose. */
  const save = (id: string, opened: ListingDraft, draft: ListingDraft, isCleared: boolean): string | null => {
    const isKept = updateListings((list) => {
      const current = list.find((listing) => listing.id === id);
      // Already moved in another tab: what is there now was entered for the new property.
      const isMoving = current !== undefined && current.propertyId !== draft.propertyId;
      return updateListing(list, id, { ...(isCleared && isMoving && withoutPropertyFigures(current)), ...editedDetails(opened, draft) }, new Date());
    });
    if (!isKept) return NOT_KEPT;
    setStatus({ text: `The listing was saved.${isCleared ? " What was entered for the old property was removed." : ""}${fileProperty(draft)}`, isShown: true });
    return null;
  };

  /** One change made in place. `change` is given the listing as it is now. */
  const patch = (id: string, change: (current: Listing) => ListingChange, message: string): string | null => {
    const isKept = updateListings((list) => {
      const current = list.find((listing) => listing.id === id);
      return current ? updateListing(list, id, change(current), new Date()) : [...list];
    });
    if (!isKept) return NOT_KEPT;
    setStatus({ text: message, isShown: false });
    return null;
  };

  const remove = (listing: Listing, isWithoutCopy: boolean): Removal => {
    const title = recordOf(listing.propertyId)?.title;
    const removal = removeRecord("listing", listing.id, isWithoutCopy);
    if (removal === "noRoom") return removal;
    if (removal === "refused") {
      setStatus({ text: NOT_KEPT, isShown: true });
      return removal;
    }
    setStatus({ text: `${afterRemoval(`The listing${title ? ` for ${title}` : ""}`, removal)} The property and the client are still saved.`, isShown: true });
    setChosenListingId(null);
    return removal;
  };

  return { listings, clients, status, clearStatus: () => setStatus(NO_STATUS), say: (text: string) => setStatus({ text, isShown: true }), add, save, patch, remove };
}

export type ListingDesk = ReturnType<typeof useListingDesk>;
/** Changes the listing on screen. Returns what went wrong, or null. */
export type PatchListing = (change: (current: Listing) => ListingChange, message: string) => string | null;
