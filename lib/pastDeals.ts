/**
 * lib/pastDeals.ts
 *
 * The homes a client bought with the agency, as its own records have them:
 * the address, the closing date and the agent. They are kept on the client
 * (lib/clients.ts) and carry their address, so an old deal does not add a
 * property without any figures to All properties.
 */

import { asRecord, asText, isDay, tidy } from "./listings";
import { MAX_ADDRESS_LENGTH, MAX_AGENT_LENGTH, MAX_LOCALITY_LENGTH } from "./valuations";

/** As many as one file can hold, for a client who buys to invest. */
export const MAX_DEALS = 500;

export interface PastDeal {
  id: string;
  address: string;
  /** City, state and ZIP code; empty when the file had none. */
  locality: string;
  /** YYYY-MM-DD */
  closedOn: string;
  /** Who worked on it; empty when it is not known. */
  agent: string;
}

/** The home a deal is about, as addresses are compared. */
export const homeOfDeal = ({ address, locality }: Pick<PastDeal, "address" | "locality">): { title: string; locality: string } => ({ title: address, locality });

function parseDeal(raw: unknown): PastDeal | null {
  const r = asRecord(raw);
  const id = asText(r.id);
  const address = tidy(asText(r.address), MAX_ADDRESS_LENGTH);
  if (id === "" || address === "" || !isDay(r.closedOn)) return null;
  return { id, address, locality: tidy(asText(r.locality), MAX_LOCALITY_LENGTH), closedOn: r.closedOn, agent: tidy(asText(r.agent), MAX_AGENT_LENGTH) };
}

export function parsePastDeals(raw: unknown): PastDeal[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.map(parseDeal).filter((deal): deal is PastDeal => deal !== null && !seen.has(deal.id) && Boolean(seen.add(deal.id))).slice(0, MAX_DEALS);
}
