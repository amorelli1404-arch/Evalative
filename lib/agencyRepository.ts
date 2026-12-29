/**
 * lib/agencyRepository.ts
 *
 * The one place the agency's records are read and written: clients, listings,
 * valuations, market records and each buyer client's affordability figures. They are kept in this browser,
 * one set per signed-in account, or for somebody who works in an agency in
 * the agency's records (lib/agency/workspaceStorage.ts).
 *
 * Reading never fails: what cannot be read is empty. Writing says whether it
 * worked, so nothing is shown as saved that was not.
 */

import { onStoredChange, workspaceStorage } from "./agency/workspaceStorage";
import { readProfile, removeProfile, writeProfile, type AffordabilityProfile } from "./affordability";
import { clientsKey, parseClients, type Client } from "./clients";
import { parseListings, type Listing } from "./listings";
import { parseMarketRecords, type MarketRecord } from "./marketRecords";
import { DECISIONS_NAME, WATCHED_AREAS_NAME, parseDecisions, parseWatchedAreas, type OpportunityDecision, type WatchedArea } from "./opportunityDecisions";
import { SETTINGS_NAME, parseSettings, type OpportunitySettings } from "./opportunitySettings";
import { parseValuations, type Valuation } from "./valuations";

export interface AgencyRecords {
  clients: Client[];
  listings: Listing[];
  valuations: Valuation[];
  marketRecords: MarketRecord[];
  /** What was decided about the opportunities: whose they are, which are saved or dismissed. */
  decisions: OpportunityDecision[];
  watchedAreas: WatchedArea[];
  /** One record, once the agency has set anything. */
  opportunitySettings: OpportunitySettings[];
}

export interface AgencyRepository {
  read(accountId: string | null): AgencyRecords;
  /** False when it could not be stored; nothing was changed then. */
  writeClients(accountId: string | null, clients: readonly Client[]): boolean;
  writeListings(accountId: string | null, listings: readonly Listing[]): boolean;
  writeValuations(accountId: string | null, valuations: readonly Valuation[]): boolean;
  writeMarketRecords(accountId: string | null, records: readonly MarketRecord[]): boolean;
  writeDecisions(accountId: string | null, decisions: readonly OpportunityDecision[]): boolean;
  writeWatchedAreas(accountId: string | null, areas: readonly WatchedArea[]): boolean;
  writeOpportunitySettings(accountId: string | null, settings: readonly OpportunitySettings[]): boolean;
  /** One client's income, debts and cash; a null client is a check for nobody in particular. */
  readAffordability(clientId: string | null): AffordabilityProfile;
  writeAffordability(clientId: string | null, profile: AffordabilityProfile): boolean;
  /** Goes with the client it belongs to. */
  removeAffordability(clientId: string): boolean;
  /** Calls back when another tab or a colleague changed this account's records. Returns the way to stop. */
  subscribe(accountId: string | null, onChange: () => void): () => void;
}

export const listingsKey = (accountId: string | null): string => `evalative.listings.v1:${encodeURIComponent(accountId ?? "guest")}`;
export const valuationsKey = (accountId: string | null): string => `evalative.valuations.v1:${encodeURIComponent(accountId ?? "guest")}`;
export const marketRecordsKey = (accountId: string | null): string => `evalative.market.v1:${encodeURIComponent(accountId ?? "guest")}`;
export const decisionsKey = (accountId: string | null): string => `${DECISIONS_NAME}:${encodeURIComponent(accountId ?? "guest")}`;
export const settingsKey = (accountId: string | null): string => `${SETTINGS_NAME}:${encodeURIComponent(accountId ?? "guest")}`;
export const watchedAreasKey = (accountId: string | null): string => `${WATCHED_AREAS_NAME}:${encodeURIComponent(accountId ?? "guest")}`;

const readText = (key: string): string | null => {
  try {
    return workspaceStorage.getItem(key);
  } catch {
    // Storage is blocked: there is nothing to show.
    return null;
  }
};

const writeJson = (key: string, value: unknown): boolean => {
  try {
    workspaceStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

export const browserAgencyRepository: AgencyRepository = {
  read: (accountId) => ({
    clients: parseClients(readText(clientsKey(accountId))),
    listings: parseListings(readText(listingsKey(accountId))),
    valuations: parseValuations(readText(valuationsKey(accountId))),
    marketRecords: parseMarketRecords(readText(marketRecordsKey(accountId))),
    decisions: parseDecisions(readText(decisionsKey(accountId))),
    watchedAreas: parseWatchedAreas(readText(watchedAreasKey(accountId))),
    opportunitySettings: parseSettings(readText(settingsKey(accountId))),
  }),
  writeClients: (accountId, clients) => writeJson(clientsKey(accountId), clients),
  writeListings: (accountId, listings) => writeJson(listingsKey(accountId), listings),
  writeValuations: (accountId, valuations) => writeJson(valuationsKey(accountId), valuations),
  writeMarketRecords: (accountId, records) => writeJson(marketRecordsKey(accountId), records),
  writeDecisions: (accountId, decisions) => writeJson(decisionsKey(accountId), decisions),
  writeWatchedAreas: (accountId, areas) => writeJson(watchedAreasKey(accountId), areas),
  writeOpportunitySettings: (accountId, settings) => writeJson(settingsKey(accountId), settings),
  readAffordability: (clientId) => readProfile(workspaceStorage, clientId),
  writeAffordability: (clientId, profile) => writeProfile(workspaceStorage, profile, clientId),
  removeAffordability: (clientId) => removeProfile(workspaceStorage, clientId),
  subscribe: (accountId, onChange) => {
    const keys = [clientsKey(accountId), listingsKey(accountId), valuationsKey(accountId), marketRecordsKey(accountId), decisionsKey(accountId), watchedAreasKey(accountId), settingsKey(accountId)];
    return onStoredChange((key) => keys.includes(key), onChange);
  },
};
