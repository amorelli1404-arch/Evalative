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
import { parseValuations, type Valuation } from "./valuations";

export interface AgencyRecords {
  clients: Client[];
  listings: Listing[];
  valuations: Valuation[];
  marketRecords: MarketRecord[];
}

export interface AgencyRepository {
  read(accountId: string | null): AgencyRecords;
  /** False when it could not be stored; nothing was changed then. */
  writeClients(accountId: string | null, clients: readonly Client[]): boolean;
  writeListings(accountId: string | null, listings: readonly Listing[]): boolean;
  writeValuations(accountId: string | null, valuations: readonly Valuation[]): boolean;
  writeMarketRecords(accountId: string | null, records: readonly MarketRecord[]): boolean;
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
  read: (accountId) => ({ clients: parseClients(readText(clientsKey(accountId))), listings: parseListings(readText(listingsKey(accountId))), valuations: parseValuations(readText(valuationsKey(accountId))), marketRecords: parseMarketRecords(readText(marketRecordsKey(accountId))) }),
  writeClients: (accountId, clients) => writeJson(clientsKey(accountId), clients),
  writeListings: (accountId, listings) => writeJson(listingsKey(accountId), listings),
  writeValuations: (accountId, valuations) => writeJson(valuationsKey(accountId), valuations),
  writeMarketRecords: (accountId, records) => writeJson(marketRecordsKey(accountId), records),
  readAffordability: (clientId) => readProfile(workspaceStorage, clientId),
  writeAffordability: (clientId, profile) => writeProfile(workspaceStorage, profile, clientId),
  removeAffordability: (clientId) => removeProfile(workspaceStorage, clientId),
  subscribe: (accountId, onChange) => {
    const keys = [clientsKey(accountId), listingsKey(accountId), valuationsKey(accountId), marketRecordsKey(accountId)];
    return onStoredChange((key) => keys.includes(key), onChange);
  },
};
