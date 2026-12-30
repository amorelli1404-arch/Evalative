/**
 * lib/buyerWishes.ts
 *
 * What a client said they are looking for: price, areas by name, size, rooms
 * and type of home, and the day it was noted. Nothing else is asked, and
 * nothing about the people: homes are matched by these alone.
 */

import { readPropertyType, type PropertyType } from "./propertyTypes";
import { amount, asRecord, asText, isDay, price, tidy } from "./readParts";

export interface BuyerWishes {
  minPrice: number | null;
  maxPrice: number | null;
  /** ZIP codes or towns the client named. */
  areas: string[];
  minBedrooms: number | null;
  minBathrooms: number | null;
  minSqft: number | null;
  propertyTypes: PropertyType[];
  /** YYYY-MM-DD */
  notedOn: string;
}

export const MAX_WISH_AREAS = 12;
export const MAX_WISH_AREA_LENGTH = 60;
const MAX_ROOMS = 20;
const MAX_SQFT = 1_000_000;

export const EMPTY_WISHES: Omit<BuyerWishes, "notedOn"> = { minPrice: null, maxPrice: null, areas: [], minBedrooms: null, minBathrooms: null, minSqft: null, propertyTypes: [] };

/** Nothing to look for homes by. */
export const isWithoutWishes = ({ minPrice, maxPrice, areas, minBedrooms, minBathrooms, minSqft, propertyTypes }: Omit<BuyerWishes, "notedOn">): boolean =>
  [minPrice, maxPrice, minBedrooms, minBathrooms, minSqft].every((value) => value === null) && areas.length === 0 && propertyTypes.length === 0;

const unique = <T>(items: readonly T[]): T[] => Array.from(new Set(items));

/** Undefined when there are none, or they cannot be read. */
export function parseWishes(raw: unknown): BuyerWishes | undefined {
  const r = asRecord(raw);
  if (!isDay(r.notedOn)) return undefined;
  const wishes: BuyerWishes = {
    minPrice: price(r.minPrice), maxPrice: price(r.maxPrice),
    areas: Array.isArray(r.areas) ? unique(r.areas.map((area) => tidy(asText(area), MAX_WISH_AREA_LENGTH)).filter((area) => area !== "")).slice(0, MAX_WISH_AREAS) : [],
    minBedrooms: amount(r.minBedrooms, MAX_ROOMS), minBathrooms: amount(r.minBathrooms, MAX_ROOMS), minSqft: amount(r.minSqft, MAX_SQFT, 1),
    propertyTypes: Array.isArray(r.propertyTypes) ? unique(r.propertyTypes.flatMap((type) => readPropertyType(asText(type)) ?? [])) : [],
    notedOn: r.notedOn,
  };
  return isWithoutWishes(wishes) ? undefined : wishes;
}
