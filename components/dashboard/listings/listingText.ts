/**
 * components/dashboard/listings/listingText.ts
 *
 * Dates, days and percentages of a listing in words, so every card says them
 * the same way.
 */

import { isLocalId } from "../../../lib/localPortfolio";

/** What stands for a property that is not on hand. One in the account that did not load is not gone, and neither is one that a colleague may have (`canBeElsewhere`). */
export function missingTitle(propertyId: string, state: { isLoading: boolean; isAccountUnavailable: boolean }, canBeElsewhere = false): string {
  if (state.isLoading) return "Loading the property";
  if (state.isAccountUnavailable && !isLocalId(propertyId)) return "Property not loaded";
  return canBeElsewhere ? "Property not available" : "Property no longer saved";
}

/** "Dec 3, 2026" for a stored YYYY-MM-DD. */
export const dayText = (day: string): string => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export const daysText = (days: number): string => `${days.toLocaleString("en-US")} ${days === 1 ? "day" : "days"}`;

export const sqftText = (sqft: number): string => `${sqft.toLocaleString("en-US")} sq ft`;

/** A smaller difference reads as none at one decimal. */
const SAME_PERCENT = 0.05;

/** "2.1% above the middle price": the difference in words, so a minus sign cannot be missed. */
export function percentAgainst(percent: number, what: string): string {
  if (Math.abs(percent) < SAME_PERCENT) return `The same as ${what}`;
  return `${Math.abs(percent).toFixed(1)}% ${percent > 0 ? "above" : "below"} ${what}`;
}
