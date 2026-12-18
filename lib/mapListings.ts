/**
 * lib/mapListings.ts
 *
 * One list of everything the market map can show: the comparable sale
 * listings and the rental listings, nearest first. Each entry keeps a stable
 * id so the list and the map can point at the same listing. A listing
 * RentCast returned no coordinates for stays in the list with no position --
 * it is never placed on the map at a guessed location.
 */

export interface ListingSource {
  formatted_address: string;
  distance_miles: number | null;
  square_footage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  latitude: number | null;
  longitude: number | null;
}

export type ListingKind = "sale" | "rental";
export type ListingFilter = "all" | ListingKind;

export interface MapListing {
  /** `${kind}-${index in its source list}`. */
  id: string;
  kind: ListingKind;
  address: string;
  /** Listing price for a sale, monthly rent for a rental. */
  amount: number | null;
  distanceMiles: number | null;
  sqft: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  position: { latitude: number; longitude: number } | null;
}

function toListing(source: ListingSource, kind: ListingKind, index: number, amount: number | null): MapListing {
  return {
    id: `${kind}-${index}`,
    kind,
    address: source.formatted_address,
    amount,
    distanceMiles: source.distance_miles,
    sqft: source.square_footage,
    bedrooms: source.bedrooms,
    bathrooms: source.bathrooms,
    position: source.latitude !== null && source.longitude !== null ? { latitude: source.latitude, longitude: source.longitude } : null,
  };
}

export function buildMapListings(
  sales: (ListingSource & { listing_price: number | null })[],
  rentals: (ListingSource & { listing_rent: number | null })[],
): MapListing[] {
  const all = [
    ...sales.map((s, i) => toListing(s, "sale", i, s.listing_price)),
    ...rentals.map((r, i) => toListing(r, "rental", i, r.listing_rent)),
  ];
  return all.sort((a, b) => {
    if (a.distanceMiles === null && b.distanceMiles === null) return 0;
    if (a.distanceMiles === null) return 1;
    if (b.distanceMiles === null) return -1;
    return a.distanceMiles - b.distanceMiles;
  });
}

export function filterMapListings(listings: MapListing[], filter: ListingFilter): MapListing[] {
  return filter === "all" ? listings : listings.filter((listing) => listing.kind === filter);
}
