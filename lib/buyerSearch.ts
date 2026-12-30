/**
 * lib/buyerSearch.ts
 *
 * What clients are looking for (lib/buyerWishes.ts) held against the homes in
 * the imported files. lib/buyerMatch.ts does the same for the agency's own
 * listings. Homes are matched by price, area, size, rooms and type alone.
 *
 * Something a file does not say about a home rules nothing out: it is named
 * as not given instead.
 */

import { wishLines } from "./buyerMatch";
import type { BuyerWishes } from "./buyerWishes";
import type { Client } from "./clients";
import { areaKey, areasOfProperty, type MarketRecord } from "./marketRecords";

export interface Buyer {
  client: Client;
  search: BuyerWishes;
  areas: string[];
}

/** The open clients who have said where they are looking, whatever else they do with the agency: a seller often buys too. */
export const buyersOf = (clients: readonly Client[]): Buyer[] =>
  clients.flatMap((client): Buyer[] => (client.stage === "closed" || client.buying === undefined || client.buying.areas.length === 0 ? [] : [{ client, search: client.buying, areas: client.buying.areas }]));

/** Whether a wanted area is the one a file names: the same ZIP code, or the same town with or without its state. */
export const isSameArea = (wanted: string, area: string): boolean => areaKey(wanted) === areaKey(area) || areasOfProperty({ title: "", locality: wanted }, [area]).length > 0;

type Home = Pick<MarketRecord, "area" | "price" | "sqft" | "bedrooms" | "bathrooms" | "propertyType">;
const isAtLeast = (value: number | null | undefined, wanted: number | null): boolean => wanted === null || value === undefined || value === null || value >= wanted;

export const isInPrice = (value: number, { minPrice, maxPrice }: Pick<BuyerWishes, "minPrice" | "maxPrice">): boolean => (minPrice === null || value >= minPrice) && (maxPrice === null || value <= maxPrice);

export const matchesBuyer = (home: Home, { search, areas }: Pick<Buyer, "search" | "areas">): boolean =>
  isInPrice(home.price, search) && isAtLeast(home.bedrooms, search.minBedrooms) && isAtLeast(home.bathrooms, search.minBathrooms) && isAtLeast(home.sqft, search.minSqft)
  && (search.propertyTypes.length === 0 || home.propertyType === undefined || search.propertyTypes.includes(home.propertyType))
  && areas.some((wanted) => isSameArea(wanted, home.area));

/** What was asked for and the file does not say: "bedrooms, property type". */
export const notGiven = (home: Home, { minBedrooms, minBathrooms, minSqft, propertyTypes }: BuyerWishes): string[] => [
  ...(minBedrooms !== null && home.bedrooms === undefined ? ["bedrooms"] : []),
  ...(minBathrooms !== null && home.bathrooms === undefined ? ["bathrooms"] : []),
  ...(minSqft !== null && home.sqft === null ? ["size"] : []),
  ...(propertyTypes.length > 0 && home.propertyType === undefined ? ["property type"] : []),
];

const dollars = (value: number): string => `$${value.toLocaleString("en-US")}`;
export const priceText = (minPrice: number | null, maxPrice: number | null): string | null =>
  minPrice !== null && maxPrice !== null ? `${dollars(minPrice)} to ${dollars(maxPrice)}` : maxPrice !== null ? `up to ${dollars(maxPrice)}` : minPrice !== null ? `from ${dollars(minPrice)}` : null;

/** "up to $450,000, Austin or 78701, bedrooms: at least 3", in the words of the client's page. */
export const searchText = (search: BuyerWishes): string =>
  wishLines(search).map(({ key, label, wanted }) => (key === "bedrooms" || key === "bathrooms" ? `${wanted} ${label.toLowerCase()}` : wanted)).join(", ");
