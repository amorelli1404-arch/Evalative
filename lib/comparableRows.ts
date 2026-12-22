/**
 * lib/comparableRows.ts
 *
 * One row shape for every table of comparable listings, whatever the
 * listing came from: the market-data response (ComparableSale) or the
 * estimator's own list (CompProperty, which carries the include switch).
 *
 * Two kinds of "nothing" are kept apart. A field that is `undefined` is
 * one the source never carries, so the table leaves the column out. A
 * field that is `null` is one the source carries but this listing did not
 * report, so the cell reads as not reported. Neither is ever turned into
 * a number.
 */

import { similarityPercent } from "./comparableRelevance";
import { amountPerSqft } from "./mapListings";

export interface ComparableRow {
  /** Stable for the life of the list. Sale listings use the map's ids ("sale-0"). */
  id: string;
  address: string;
  askingPrice: number | null;
  sqft: number | null;
  /** Asking price divided by floor area; null when either is missing. */
  pricePerSqft: number | null;
  distanceMiles: number | null;
  daysOnMarket: number | null;
  /** ISO date the listing went up. */
  listedDate: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  /** The data provider's similarity score, 0-100. */
  similarityPercent?: number | null;
  /** Whether the reader counts the listing in their estimate. Only sources with that choice set it. */
  isIncluded?: boolean;
  /** Whether the listing has coordinates, so it can be found on a map. Only set by sources that carry coordinates. */
  isOnMap?: boolean;
}

/** The optional fields: a column for one appears only when at least one row carries it. */
export type OptionalComparableField = "bedrooms" | "bathrooms" | "similarityPercent";

export interface ComparableSaleSource {
  formatted_address: string;
  listing_price: number | null;
  distance_miles: number | null;
  square_footage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  days_on_market: number | null;
  listed_date: string | null;
  correlation: number | null;
  latitude: number | null;
  longitude: number | null;
}

export interface EstimatorComparableSource {
  id: string;
  addressLabel: string;
  salePrice: number;
  sqft: number;
  daysOnMarket: number | null;
  distanceMiles: number | null;
  /** The listed date, or an empty string when none was reported. */
  saleDate: string;
  included: boolean;
}

const usable = (value: number | null): number | null => (value !== null && Number.isFinite(value) ? value : null);
/** A count that cannot be negative, e.g. days on the market. */
const countOrNull = (value: number | null): number | null => (value !== null && Number.isFinite(value) && value >= 0 ? value : null);
const positive = (value: number | null): number | null => (value !== null && Number.isFinite(value) && value > 0 ? value : null);

/** Rows for the listings of a market-data response, in the order they arrived. Ids match the map's ("sale-0"). */
export function rowsFromComparableSales(comparables: readonly ComparableSaleSource[]): ComparableRow[] {
  return comparables.map((comparable, index) => {
    const askingPrice = usable(comparable.listing_price);
    const sqft = positive(comparable.square_footage);
    return {
      id: `sale-${index}`,
      address: comparable.formatted_address,
      askingPrice,
      sqft,
      pricePerSqft: amountPerSqft(askingPrice, sqft),
      distanceMiles: countOrNull(comparable.distance_miles),
      daysOnMarket: countOrNull(comparable.days_on_market),
      listedDate: comparable.listed_date,
      bedrooms: usable(comparable.bedrooms),
      bathrooms: usable(comparable.bathrooms),
      similarityPercent: similarityPercent(comparable.correlation),
      isOnMap: comparable.latitude !== null && comparable.longitude !== null,
    };
  });
}

/** Rows for the estimator's comparables, keeping each one's include switch. A size of zero means no size was reported. */
export function rowsFromEstimatorComparables(comparables: readonly EstimatorComparableSource[]): ComparableRow[] {
  return comparables.map((comparable) => {
    const askingPrice = usable(comparable.salePrice);
    const sqft = positive(comparable.sqft);
    return {
      id: comparable.id,
      address: comparable.addressLabel,
      askingPrice,
      sqft,
      pricePerSqft: amountPerSqft(askingPrice, sqft),
      distanceMiles: countOrNull(comparable.distanceMiles),
      daysOnMarket: countOrNull(comparable.daysOnMarket),
      listedDate: comparable.saleDate.trim() === "" ? null : comparable.saleDate,
      isIncluded: comparable.included,
    };
  });
}

/** Whether any row carries the field at all (reported or not), which is what earns it a column. */
export function hasComparableField(rows: readonly ComparableRow[], field: OptionalComparableField): boolean {
  return rows.some((row) => row[field] !== undefined);
}

/**
 * A sortable number for a listed date: larger is more recent. Null when the
 * date is missing or unreadable, so those rows sort last.
 */
export function listedDateSortValue(listedDate: string | null): number | null {
  if (listedDate === null) return null;
  const time = new Date(listedDate).getTime();
  return Number.isNaN(time) ? null : time;
}

/** Nearest first; a listing with no distance reported comes last. */
export function nearestFirst(rows: readonly ComparableRow[]): ComparableRow[] {
  const distance = (row: ComparableRow) => row.distanceMiles ?? Number.MAX_VALUE;
  return [...rows].sort((a, b) => distance(a) - distance(b));
}

/** One line on a listing: how far, its rooms and size, and how long it has been up. */
export function describeListing(row: ComparableRow): string {
  return [
    row.distanceMiles === null ? "Distance not reported" : `${row.distanceMiles.toFixed(1)} mi away`,
    formatBedsBaths(row.bedrooms, row.bathrooms),
    row.sqft === null ? null : `${row.sqft.toLocaleString("en-US")} sq ft`,
    row.daysOnMarket === null ? null : `${row.daysOnMarket} ${row.daysOnMarket === 1 ? "day" : "days"} on the market`,
  ].filter(Boolean).join(" · ");
}

/** "3 bd · 2 ba", with whichever part was reported; null when neither was. */
export function formatBedsBaths(bedrooms: number | null | undefined, bathrooms: number | null | undefined): string | null {
  const parts = [
    bedrooms !== null && bedrooms !== undefined ? `${bedrooms} bd` : null,
    bathrooms !== null && bathrooms !== undefined ? `${bathrooms} ba` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(" · ") : null;
}
