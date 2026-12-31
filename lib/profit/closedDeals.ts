/**
 * lib/profit/closedDeals.ts
 *
 * Deals the workspace knows have closed and the owner has not entered: closed
 * listings, and homes past clients bought. Only the address, the day and the
 * agent are taken over. A list price is not what a home sold for, so no price is.
 */

import type { Client } from "../clients";
import { isSoldListing, type Listing } from "../listings";
import { isSameHome } from "../sameHome";
import type { AgentRef, ProfitDeal } from "./types";

export interface ClosedDeal {
  sourceKey: string;
  address: string;
  closedOn: string;
  agent: AgentRef;
  /** Where it comes from. */
  from: "listing" | "client";
}

export interface KnownWork {
  listings: readonly Listing[];
  clients: readonly Client[];
  team: readonly AgentRef[];
  /** The address of a listing's property, or null when it is not known. */
  addressOf: (propertyId: string) => string | null;
}

/** Somebody of the team by their name, or the name alone. */
export function agentNamed(name: string, team: readonly AgentRef[]): AgentRef {
  const known = team.filter((person) => person.name.trim().toLowerCase() === name.trim().toLowerCase());
  return known.length === 1 ? known[0] : { id: null, name: name.trim() };
}

export const isSameDeal = (a: Pick<ProfitDeal, "address" | "closedOn">, b: Pick<ProfitDeal, "address" | "closedOn">): boolean =>
  a.closedOn === b.closedOn && isSameHome({ title: a.address, locality: "" }, { title: b.address, locality: "" });

/** The last closed first. */
export function dealsToEnter({ listings, clients, team, addressOf }: KnownWork, entered: readonly ProfitDeal[], today: string): ClosedDeal[] {
  const sold = listings.flatMap((listing): ClosedDeal[] => {
    const address = addressOf(listing.propertyId);
    if (!isSoldListing(listing) || listing.closesOn === null || address === null) return [];
    return [{ sourceKey: `listing:${listing.id}`, address, closedOn: listing.closesOn, agent: agentNamed(listing.agent, team), from: "listing" }];
  });
  const bought = clients.flatMap(({ pastDeals = [] }) => pastDeals.map((deal): ClosedDeal => ({ sourceKey: `past:${deal.id}`, address: deal.address, closedOn: deal.closedOn, agent: agentNamed(deal.agent, team), from: "client" })));
  const keys = new Set(entered.map(({ sourceKey }) => sourceKey));
  return [...sold, ...bought]
    .filter((deal) => deal.closedOn <= today && deal.sourceKey.length <= 120 && !keys.has(deal.sourceKey) && !entered.some((one) => isSameDeal(one, deal)))
    .sort((a, b) => b.closedOn.localeCompare(a.closedOn) || a.address.localeCompare(b.address));
}
