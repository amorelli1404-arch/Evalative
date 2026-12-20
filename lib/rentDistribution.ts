/**
 * lib/rentDistribution.ts
 *
 * The rental comparables' advertised rents as a distribution: one dot per
 * listing that reports a rent, and where a given rent (the reader's own
 * assumption, or the sourced estimate) sits among them.
 *
 * A listing with no rent is left out, never counted as zero. Inputs are
 * never mutated.
 */

import { median } from "./chartScale";

/** Fewer advertised rents than this is a list, not a spread. */
export const MIN_RENTS_FOR_DISTRIBUTION = 3;

const PERCENT = 100;

export interface RentListing {
  formatted_address: string;
  listing_rent: number | null;
  square_footage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  distance_miles: number | null;
}

export interface RentDot {
  id: string;
  /** The listing's address. */
  label: string;
  /** Beds, baths, size and distance, where the listing reports them. */
  detail?: string;
  /** Advertised monthly rent, in dollars. */
  value: number;
}

function listingDetail(listing: RentListing): string | undefined {
  const parts = [
    listing.bedrooms !== null ? `${listing.bedrooms} bed` : null,
    listing.bathrooms !== null ? `${listing.bathrooms} bath` : null,
    listing.square_footage !== null && listing.square_footage > 0 ? `${listing.square_footage.toLocaleString("en-US")} sq ft` : null,
    listing.distance_miles !== null ? `${listing.distance_miles.toFixed(1)} mi away` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(" · ") : undefined;
}

/** One dot per listing with a positive advertised rent, in the order given. */
export function rentDistributionDots(listings: readonly RentListing[]): RentDot[] {
  return listings.flatMap((listing, index) => {
    const rent = listing.listing_rent;
    if (rent === null || !Number.isFinite(rent) || rent <= 0) return [];
    return [{ id: `rent-${index}`, label: listing.formatted_address, detail: listingDetail(listing), value: rent }];
  });
}

export function hasEnoughRents(count: number, minimum: number = MIN_RENTS_FOR_DISTRIBUTION): boolean {
  return count >= minimum;
}

export interface RentPosition {
  /** Advertised rents counted. */
  total: number;
  /** How many advertised rents are lower than the subject's. */
  belowCount: number;
  /** How many are higher. */
  aboveCount: number;
  medianRent: number;
  /** The subject's rent against the median, in percent: positive is above. */
  percentVsMedian: number;
}

/** Where `subjectRent` sits among the advertised rents. Null without a positive rent on both sides. */
export function rentPosition(rents: readonly number[], subjectRent: number | null): RentPosition | null {
  const medianRent = median([...rents]);
  if (medianRent === null || medianRent <= 0 || subjectRent === null || !Number.isFinite(subjectRent) || subjectRent <= 0) return null;
  return {
    total: rents.length,
    belowCount: rents.filter((rent) => rent < subjectRent).length,
    aboveCount: rents.filter((rent) => rent > subjectRent).length,
    medianRent,
    percentVsMedian: ((subjectRent - medianRent) / medianRent) * PERCENT,
  };
}
