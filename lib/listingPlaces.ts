/**
 * lib/listingPlaces.ts
 *
 * Where the open listings are on the map: at the place the lookup gave, else
 * where the agent pointed. No address is sent anywhere to find one, and a home
 * without a place is listed as such, never put somewhere by guess.
 */

import { isOpenListing, type Listing, type MapPlace } from "./listings";
import type { PropertyRecord } from "./propertyRecords";

/** 0, 0 lies in the ocean: it is what an empty place looks like. */
const isPoint = (latitude: number | null | undefined, longitude: number | null | undefined): boolean =>
  typeof latitude === "number" && typeof longitude === "number" && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 && !(latitude === 0 && longitude === 0);

const pointOf = (from: { latitude?: number | null; longitude?: number | null } | null | undefined): MapPlace | null =>
  from && isPoint(from.latitude, from.longitude) ? { latitude: from.latitude as number, longitude: from.longitude as number } : null;

export interface PlacedListing {
  listing: Listing;
  point: MapPlace;
  /** The agent pointed at it, so the agent can move it. */
  isByAgent: boolean;
}

export interface ListingPlaces {
  placed: PlacedListing[];
  withoutPlace: Listing[];
}

type Located = Pick<PropertyRecord, "latitude" | "longitude">;

export function listingPlaces(listings: readonly Listing[], recordOf: (propertyId: string) => Located | null): ListingPlaces {
  const all = listings.filter(isOpenListing).map((listing) => {
    const known = pointOf(recordOf(listing.propertyId));
    return { listing, point: known ?? pointOf(listing.place), isByAgent: known === null };
  });
  return {
    placed: all.flatMap(({ point, ...rest }) => (point === null ? [] : [{ ...rest, point }])),
    withoutPlace: all.flatMap(({ listing, point }) => (point === null ? [listing] : [])),
  };
}
