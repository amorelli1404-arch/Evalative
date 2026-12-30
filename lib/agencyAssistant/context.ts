/** lib/agencyAssistant/context.ts: the records an answer may use, exactly those the person can already see, and the words for figures and days. */

import { formatAsOf } from "../sourceMeta";
import type { DecidedOpportunity } from "../agencyOpportunities";
import type { AffordabilityProfile } from "../affordability";
import type { Lead } from "../api/leads";
import type { Client } from "../clients";
import type { Listing, TypicalDays } from "../listings";
import type { MarketRecord } from "../marketRecords";
import type { PropertyRecord } from "../propertyRecords";
import type { Valuation } from "../valuations";

export interface AssistantRecords {
  /** YYYY-MM-DD where the agent is. */
  today: string;
  clients: readonly Client[];
  listings: readonly Listing[];
  valuations: readonly Valuation[];
  marketRecords: readonly MarketRecord[];
  properties: readonly PropertyRecord[];
  opportunities: readonly DecidedOpportunity[];
  typicalOf: (listing: Listing) => TypicalDays | null;
  staleAfterDays: number;
  affordabilityOf: (clientId: string) => AffordabilityProfile;
  /** Null when they could not be read, which is not the same as none. */
  leads: readonly Lead[] | null;
  /** The areas the agency watches; none means all of them. */
  areas: readonly string[] | null;
  /** The agency keeps its agents' work apart, so counts are of what this person sees. */
  isPartial: boolean;
}

export const money = (value: number): string => `$${Math.round(value).toLocaleString("en-US")}`;
export const day = (value: string): string => formatAsOf(value) ?? value;
export const countOf = (count: number, one: string, many = `${one}s`): string => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

export const propertyOf = ({ properties }: AssistantRecords, id: string | null): PropertyRecord | null => (id === null ? null : properties.find((property) => property.id === id) ?? null);
export const clientOf = ({ clients }: AssistantRecords, id: string | null): Client | null => (id === null ? null : clients.find((client) => client.id === id) ?? null);
export const NO_PROPERTY = "Property not available";
export const titleOf = (records: AssistantRecords, id: string | null): string => propertyOf(records, id)?.title ?? NO_PROPERTY;
