/**
 * lib/buyerSearch.ts
 *
 * What a buyer is looking for, as the agent typed it in: areas, price, rooms
 * and the kind of home. Nothing about the buyer or about who lives in an area
 * is asked for or used, and a search is only ever compared with homes.
 *
 * Something a file does not say about a home rules nothing out: it is named
 * as not given instead.
 */

import type { Client } from "./clients";
import { amount, asRecord, asText, price, tidy } from "./listings";
import { MAX_AREA_LENGTH, areaKey, areaName, areasOfProperty, type MarketRecord } from "./marketRecords";
import { PROPERTY_TYPES, asPropertyType, type PropertyType } from "./propertyTypes";

const MAX_AREAS = 20;
const MAX_WANTED_ROOMS = 10;

export interface BuyerSearch {
  /** ZIP codes or towns, as an agent writes them in one line: "78701, Austin". */
  areas: string;
  minPrice: number | null;
  maxPrice: number | null;
  /** At least this many. */
  bedrooms: number | null;
  bathrooms: number | null;
  propertyType: PropertyType | null;
}

export const EMPTY_SEARCH: BuyerSearch = { areas: "", minPrice: null, maxPrice: null, bedrooms: null, bathrooms: null, propertyType: null };

/** "Austin, TX" is one town, "Austin, Dallas" are two: a state goes with the town before it. A semicolon always parts them. */
export function wantedAreas(text: string): string[] {
  const names = text.split(";").flatMap((part) => part.split(",").reduce<string[]>((list, piece) => {
    const isState = /^\s*[A-Z]{2}(\s+\d{5})?\s*$/.test(piece) && list.length > 0;
    return isState ? [...list.slice(0, -1), `${list[list.length - 1]}, ${piece.trim()}`] : [...list, piece];
  }, [])).map((name) => areaName(name).slice(0, MAX_AREA_LENGTH)).filter((name) => name !== "");
  return Array.from(new Map(names.map((name) => [areaKey(name), name])).values()).slice(0, MAX_AREAS);
}

/** Null for a search that says nothing. */
export function parseSearch(raw: unknown): BuyerSearch | null {
  const r = asRecord(raw);
  const search: BuyerSearch = {
    areas: tidy(asText(r.areas), MAX_AREAS * MAX_AREA_LENGTH), minPrice: price(r.minPrice), maxPrice: price(r.maxPrice),
    bedrooms: amount(r.bedrooms, MAX_WANTED_ROOMS, 1), bathrooms: amount(r.bathrooms, MAX_WANTED_ROOMS, 1), propertyType: asPropertyType(r.propertyType),
  };
  return Object.values(search).every((value) => value === null || value === "") ? null : search;
}

export const searchError = ({ minPrice, maxPrice }: BuyerSearch): string | null => (minPrice !== null && maxPrice !== null && minPrice > maxPrice ? "The lowest price is above the highest price." : null);

export interface Buyer {
  client: Client;
  search: BuyerSearch;
  areas: string[];
}

/** The open clients who want to buy or invest and have said where. */
export const buyersOf = (clients: readonly Client[]): Buyer[] => clients.flatMap((client): Buyer[] => {
  const { goal, stage, search } = client;
  if ((goal !== "buy" && goal !== "invest") || stage === "closed" || !search) return [];
  const areas = wantedAreas(search.areas);
  return areas.length === 0 ? [] : [{ client, search, areas }];
});

/** Whether a wanted area is the one a file names: the same ZIP code, or the same town with or without its state. */
export const isSameArea = (wanted: string, area: string): boolean => areaKey(wanted) === areaKey(area) || areasOfProperty({ title: "", locality: wanted }, [area]).length > 0;

type Home = Pick<MarketRecord, "area" | "price" | "bedrooms" | "bathrooms" | "propertyType">;
const isAtLeast = (value: number | undefined, wanted: number | null): boolean => wanted === null || value === undefined || value >= wanted;

export const isInPrice = (value: number, { minPrice, maxPrice }: BuyerSearch): boolean => (minPrice === null || value >= minPrice) && (maxPrice === null || value <= maxPrice);

export const matchesBuyer = (home: Home, { search, areas }: Pick<Buyer, "search" | "areas">): boolean =>
  isInPrice(home.price, search) && isAtLeast(home.bedrooms, search.bedrooms) && isAtLeast(home.bathrooms, search.bathrooms)
  && (search.propertyType === null || home.propertyType === undefined || home.propertyType === search.propertyType)
  && areas.some((wanted) => isSameArea(wanted, home.area));

/** What was asked for and the file does not say: "bedrooms, property type". */
export const notGiven = (home: Home, { bedrooms, bathrooms, propertyType }: BuyerSearch): string[] => [
  ...(bedrooms !== null && home.bedrooms === undefined ? ["bedrooms"] : []),
  ...(bathrooms !== null && home.bathrooms === undefined ? ["bathrooms"] : []),
  ...(propertyType !== null && home.propertyType === undefined ? ["property type"] : []),
];

const dollars = (value: number): string => `$${value.toLocaleString("en-US")}`;
export const priceText = (minPrice: number | null, maxPrice: number | null): string | null =>
  minPrice !== null && maxPrice !== null ? `${dollars(minPrice)} to ${dollars(maxPrice)}` : maxPrice !== null ? `up to ${dollars(maxPrice)}` : minPrice !== null ? `from ${dollars(minPrice)}` : null;

/** "Austin or 78701, up to $450,000, 3 bedrooms or more" */
export function searchText({ areas, minPrice, maxPrice, bedrooms, bathrooms, propertyType }: BuyerSearch): string {
  const rooms = (count: number | null, what: string): string | null => (count === null ? null : `${count} ${what}${count === 1 ? "" : "s"} or more`);
  return [wantedAreas(areas).join(" or ") || null, priceText(minPrice, maxPrice), rooms(bedrooms, "bedroom"), rooms(bathrooms, "bathroom"), propertyType === null ? null : PROPERTY_TYPES[propertyType].toLowerCase()].filter((part) => part !== null).join(", ");
}
