/**
 * lib/listingCosts.ts
 *
 * The costs of a sale that were entered on a home's listing already, for its
 * valuation. They are brought over when the agent asks for it. The commission
 * never is: it is agreed with the client and entered by hand each time.
 */

import type { Listing } from "./listings";
import { COST_LABELS, type NetSheetCosts } from "./netSheet";
import type { ValuationContent } from "./valuations";

const CARRIED = ["mortgagePayoff", "closingCosts", "otherCosts"] as const satisfies readonly (keyof NetSheetCosts)[];

export interface ListedCost {
  key: (typeof CARRIED)[number];
  label: string;
  amount: number;
  /** What the valuation has now. */
  before: number | null;
}

/** The open listing of the valued property, not another client's. The one changed last where there are several. */
export function listingOfValuation(listings: readonly Listing[], { propertyId, clientId }: Pick<ValuationContent, "propertyId" | "clientId">): Listing | null {
  if (propertyId === null) return null;
  const own = listings.filter((listing) => listing.propertyId === propertyId && listing.stage !== "closed" && (clientId === null || listing.clientId === null || listing.clientId === clientId));
  return [...own].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
}

/** What the listing has and the valuation has not, or has otherwise. */
export const costsFromListing = (listed: NetSheetCosts, valued: NetSheetCosts): ListedCost[] =>
  CARRIED.flatMap((key) => { const amount = listed[key]; return amount === null || amount === valued[key] ? [] : [{ key, label: COST_LABELS[key], amount, before: valued[key] }]; });

export const withListedCosts = (costs: NetSheetCosts, listed: readonly ListedCost[]): NetSheetCosts =>
  ({ ...costs, ...Object.fromEntries(listed.map(({ key, amount }) => [key, amount])) });
