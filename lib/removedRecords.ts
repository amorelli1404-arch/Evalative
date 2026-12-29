/**
 * lib/removedRecords.ts
 *
 * Clients, listings and valuations that were removed, for 30 days, and the
 * rules for bringing one back into a list that has changed since.
 *
 * Outside an agency the copies are kept here, in this browser, one set per
 * signed-in account. The name they are stored under is not one the agency
 * shares (lib/agency/sharedKeys.ts), so they never leave this browser. An
 * agency's own removed records stay on the server and are only read.
 */

import type { WorkspaceStorage } from "./agency/workspaceStorage";
import { MAX_CLIENT_NAME_LENGTH, clientErrors, clientOfProperty, parseClients, type Client, type IsSamePerson } from "./clients";
import { listingErrors, parseListing, type Listing } from "./listings";
import { MAX_VALUATIONS, parseValuation, type Valuation } from "./valuations";

export interface Removable {
  client: Client;
  listing: Listing;
  valuation: Valuation;
}
export type RemovableKind = keyof Removable;

/** One record with what it is, so that checking `kind` says what `data` holds. */
export type RemovableRecord = { [Kind in RemovableKind]: { kind: Kind; data: Removable[Kind] } }[RemovableKind];
export type RemovedRecord = RemovableRecord & {
  id: string;
  /** ISO time. */
  removedAt: string;
  /** Who removed it, in an agency; null when that is not known. */
  removedBy: string | null;
};

export const KEEP_DAYS = 30;
export const MAX_REMOVED = 200;
const MS_PER_DAY = 86_400_000;

type Store = WorkspaceStorage;

export const removedKey = (accountId: string | null): string => `evalative.removed.v1:${encodeURIComponent(accountId ?? "guest")}`;

function readRecord(kind: unknown, data: unknown): RemovableRecord | null {
  if (kind === "client") {
    const [client = null] = parseClients(JSON.stringify([data]));
    return client === null ? null : { kind, data: client };
  }
  if (kind === "listing") {
    const listing = parseListing(data);
    return listing === null ? null : { kind, data: listing };
  }
  if (kind === "valuation") {
    const valuation = parseValuation(data);
    return valuation === null ? null : { kind, data: valuation };
  }
  return null;
}

/** A removed record from this browser or the server, checked like any stored record. Null when it cannot be read. */
export function readRemovedRecord(raw: { kind?: unknown; data?: unknown; removedAt?: unknown; removedBy?: unknown }): RemovedRecord | null {
  const record = readRecord(raw.kind, raw.data);
  if (record === null || typeof raw.removedAt !== "string" || Number.isNaN(Date.parse(raw.removedAt))) return null;
  return { ...record, id: record.data.id, removedAt: raw.removedAt, removedBy: typeof raw.removedBy === "string" && raw.removedBy !== "" ? raw.removedBy : null };
}

const isRecent = (record: RemovedRecord, now: Date): boolean => Date.parse(record.removedAt) > now.getTime() - KEEP_DAYS * MS_PER_DAY;
const isSame = (record: RemovedRecord, kind: RemovableKind, id: string): boolean => record.kind === kind && record.id === id;

function write(store: Store, accountId: string | null, records: readonly RemovedRecord[]): boolean {
  try {
    if (records.length === 0) store.removeItem(removedKey(accountId));
    else store.setItem(removedKey(accountId), JSON.stringify(records));
    return true;
  } catch {
    return false;
  }
}

/** What is still kept, newest first. Whatever is past its 30 days, or cannot be read, is deleted here. */
export function readRemoved(store: Store, accountId: string | null, now: Date): RemovedRecord[] {
  try {
    const text = store.getItem(removedKey(accountId));
    if (text === null) return [];
    const kept = parseStored(text).filter((record) => isRecent(record, now));
    if (JSON.stringify(kept) !== text) write(store, accountId, kept);
    return kept;
  } catch {
    // Storage is blocked: nothing was kept.
    return [];
  }
}

function parseStored(text: string): RemovedRecord[] {
  try {
    const stored: unknown = JSON.parse(text);
    if (!Array.isArray(stored)) return [];
    return stored.map((item: unknown) => (typeof item === "object" && item !== null ? readRemovedRecord(item) : null)).filter((record): record is RemovedRecord => record !== null);
  } catch {
    return [];
  }
}

/** Keeps a record that was just removed. False when this browser has no room for it: then it cannot be brought back. */
export function keepRemoved(store: Store, accountId: string | null, record: RemovableRecord, now: Date): boolean {
  const { id } = record.data;
  const others = readRemoved(store, accountId, now).filter((kept) => !isSame(kept, record.kind, id));
  const kept: RemovedRecord[] = [{ ...record, id, removedAt: now.toISOString(), removedBy: null }, ...others].slice(0, MAX_REMOVED);
  // The oldest makes room for it, once.
  return write(store, accountId, kept) || (kept.length > 1 && write(store, accountId, kept.slice(0, -1)));
}

/** Deletes the kept copy: it was brought back, or is not wanted any more. */
export function forgetRemoved(store: Store, accountId: string | null, kind: RemovableKind, id: string, now: Date): boolean {
  return write(store, accountId, readRemoved(store, accountId, now).filter((kept) => !isSame(kept, kind, id)));
}

// ---------------------------------------------------------------------------
// Bringing one back
// ---------------------------------------------------------------------------

/** The list with the record in it again and what changed about it, or why it cannot go back. */
export type Restored<T> = { list: T[]; note: string | null } | { problem: string };

const IS_BACK = { problem: "This one is back already." } as const;
const hasId = (list: readonly { id: string }[], id: string): boolean => list.some((item) => item.id === id);

/** "Rivera (restored)", shortened to fit, and numbered when that is taken as well. */
function freeName(name: string, isTaken: (name: string) => boolean): string {
  if (!isTaken(name)) return name;
  for (let count = 1; ; count += 1) {
    const ending = count === 1 ? " (restored)" : ` (restored ${count})`;
    const next = `${name.slice(0, MAX_CLIENT_NAME_LENGTH - ending.length).trimEnd()}${ending}`;
    if (!isTaken(next)) return next;
  }
}

/**
 * Same id, so listings and valuations that still point at the client find them again.
 * `isSamePerson`: whose names count (lib/clients.ts).
 */
export function restoreClient(list: readonly Client[], client: Client, isSamePerson?: IsSamePerson): Restored<Client> {
  if (hasId(list, client.id)) return IS_BACK;
  const full = clientErrors(list, client, null).list;
  if (full !== undefined) return { problem: full };
  const name = freeName(client.name, (wanted) => clientErrors(list, { ...client, name: wanted }, client.id, isSamePerson).name !== undefined);
  // A property belongs to one client at a time, and who has it now keeps it.
  const propertyIds = client.propertyIds.filter((id) => clientOfProperty(list, id) === null);
  const notes = [
    name === client.name ? null : `Another client is called ${client.name}, so this one is now "${name}".`,
    propertyIds.length === client.propertyIds.length ? null : "A property that is with another client now stays there.",
  ].filter((note) => note !== null);
  return { list: [...list, { ...client, name, propertyIds }], note: notes.length === 0 ? null : notes.join(" ") };
}

/** `today` is the agent's own day. */
export function restoreListing(list: readonly Listing[], listing: Listing, today: string): Restored<Listing> {
  if (hasId(list, listing.id)) return IS_BACK;
  const errors = listingErrors(list, listing, null, today);
  if (errors.list !== undefined) return { problem: errors.list };
  if (errors.propertyId !== undefined) return { problem: `${errors.propertyId} Close or remove that one first.` };
  return { list: [...list, listing], note: null };
}

export function restoreValuation(list: readonly Valuation[], valuation: Valuation): Restored<Valuation> {
  if (hasId(list, valuation.id)) return IS_BACK;
  if (list.length >= MAX_VALUATIONS) return { problem: `You can keep up to ${MAX_VALUATIONS.toLocaleString("en-US")} valuations. Remove one to bring this one back.` };
  return { list: [...list, valuation], note: null };
}
