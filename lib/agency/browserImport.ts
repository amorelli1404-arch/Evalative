/**
 * lib/agency/browserImport.ts
 *
 * The work somebody kept in this browser before they joined an agency, as
 * records to bring into it. Only their own: lists are kept per account, and
 * figures only for the properties and clients on those lists. Typed-in
 * properties and tasks from before they were kept per account can be
 * somebody else's; then the person says which are theirs (ownLists.ts).
 *
 * Bringing work in never changes the browser's copy. Removing that copy is a
 * step of its own, and takes only what has arrived as it is here.
 */

import { clientsKey, parseClients } from "../clients";
import { readLocalProperties } from "../localPortfolio";
import { DECISIONS_NAME, WATCHED_AREAS_NAME } from "../opportunityDecisions";
import { SETTINGS_NAME } from "../opportunitySettings";
import { MONTHLY_REPORTS_KEY } from "../personalSlots";
import { SCENARIOS_STORAGE_KEY, clearScenarios } from "../scenarioCompare";
import { VALUATION_HISTORY_STORAGE_KEY } from "../valuationHistory";
import type { NewRecord } from "../api/agency";
import { canonical, type RecordData } from "./merge";
import { unsureItems, type UnsureItem } from "./ownLists";
import { LISTS, clientSlotKeys, mapRecordKey, parseObjects, propertySlotKeys, sharedValueOf, slotRecord, type RecordKind } from "./sharedKeys";
import type { WorkspaceStorage } from "./workspaceStorage";

export interface BrowserRecord extends NewRecord {
  /** The stored value it came from. Null when that holds other people's work, or the sample's, as well. */
  storedIn: string | null;
  /** The property whose saved scenarios these are. They share one stored value with everybody's, so they are taken out of it by property. */
  scenariosOf?: string;
}

export interface BrowserWork {
  records: BrowserRecord[];
  unsure: UnsureItem[];
}

export interface BrowserWorkOptions {
  accountId: string;
  agencyId: string;
  /** Homes this account looked up; they live on the server already, their figures do not. */
  lookedUpIds: readonly string[];
  /** Another account has worked in this browser too. */
  isBrowserShared: boolean;
  /** Which of the unsure items the person says are theirs. */
  chosenIds: ReadonlySet<string>;
}

const readText = (store: WorkspaceStorage, key: string): string | null => {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
};

const readObject = (text: string | null): RecordData => {
  try {
    const parsed: unknown = JSON.parse(text ?? "null");
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as RecordData) : {};
  } catch {
    return {};
  }
};

/** What may be taken from the lists every account in this browser shares. */
function isOwn(name: string, item: RecordData, options: BrowserWorkOptions, propertyIds: ReadonlySet<string>): boolean {
  if (name === MONTHLY_REPORTS_KEY) return item.accountId === options.accountId;
  if (name === VALUATION_HISTORY_STORAGE_KEY) return propertyIds.has(String(item.propertyId));
  return true;
}

function listRecords(store: WorkspaceStorage, options: BrowserWorkOptions, propertyIds: ReadonlySet<string>): BrowserRecord[] {
  return LISTS.flatMap((list): BrowserRecord[] => {
    const key = list.isPerAccount ? `${list.name}:${encodeURIComponent(options.accountId)}` : list.name;
    const all = list.parse(readText(store, key) ?? "[]") as RecordData[];
    const own = all.filter((item) => isOwn(list.name, item, options, propertyIds));
    // A monthly report belongs to the agency from here on, whoever opens the workspace first that month.
    const items = list.name === MONTHLY_REPORTS_KEY ? own.map((item) => ({ ...item, accountId: options.agencyId })) : own;
    const storedIn = own.length === all.length ? key : null;
    return items.map((data) => ({ kind: list.kind, key: list.idOf(data), data, storedIn }));
  });
}

const homeOfPart = (part: string): string => part.slice("property:".length);

/** Those of a property in `keptIds` stay in the browser, as the property itself does. */
function scenarioRecords(store: WorkspaceStorage, propertyIds: ReadonlySet<string>, keptIds: readonly string[]): BrowserRecord[] {
  const value = sharedValueOf(SCENARIOS_STORAGE_KEY);
  if (value?.shape !== "map") return [];
  return Object.entries(readObject(readText(store, SCENARIOS_STORAGE_KEY)))
    .filter(([part, saved]) => value.isShared(part) && propertyIds.has(homeOfPart(part)) && Array.isArray(saved) && saved.length > 0)
    .map(([part, saved]) => ({
      kind: value.kind, key: mapRecordKey(value, part), data: { value: saved }, storedIn: null,
      ...(keptIds.includes(homeOfPart(part)) ? {} : { scenariosOf: homeOfPart(part) }),
    }));
}

function slotRecords(store: WorkspaceStorage, keys: readonly string[], isKept: boolean): BrowserRecord[] {
  return keys.flatMap((key) => {
    const value = sharedValueOf(key);
    const text = readText(store, key);
    return value?.shape === "slot" && text !== null ? [{ ...slotRecord(value, key), data: { text }, storedIn: isKept ? null : key }] : [];
  });
}

export function readBrowserWork(store: WorkspaceStorage, options: BrowserWorkOptions): BrowserWork {
  const reader = { getItem: (key: string) => readText(store, key) };
  const unsure = options.isBrowserShared ? unsureItems(reader, options.accountId).asked : [];
  const chosen = unsure.filter(({ id }) => options.chosenIds.has(id));
  const local = readLocalProperties(reader, options.accountId).map((property) => property.id);
  const chosenHomes = chosen.filter(({ kind }) => kind === "property").map(({ id }) => id);
  const propertyIds = new Set([...local, ...chosenHomes, ...options.lookedUpIds]);
  const clientIds = parseClients(readText(store, clientsKey(options.accountId))).map((client) => client.id);
  const listed = chosen.map(({ id, kind, data }): BrowserRecord => ({ kind, key: encodeURIComponent(id), data, storedIn: null }));
  // A property that stays on the browser's list keeps its figures there too.
  const typedIn = slotRecords(store, chosenHomes.flatMap(propertySlotKeys), true);
  const slots = slotRecords(store, [...local.flatMap(propertySlotKeys), ...options.lookedUpIds.flatMap(propertySlotKeys), ...clientIds.flatMap(clientSlotKeys)], false);
  return { records: [...listRecords(store, options, propertyIds), ...listed, ...scenarioRecords(store, propertyIds, chosenHomes), ...typedIn, ...slots], unsure };
}

// --------------------------------------------------------------- what arrived
/** Not in the agency yet; there as it is here; or there in a version of its own, so this one was not brought in. */
export type Arrival = "waiting" | "arrived" | "apart";

const recordId = ({ kind, key }: NewRecord): string => `${kind}/${key}`;

/** A short text that changes when the record does. */
function fingerprint(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    a = Math.imul(a ^ text.charCodeAt(index), 0x9e3779b1);
    b = Math.imul(b ^ text.charCodeAt(index), 0x5f356495);
  }
  return `${text.length}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

/** Remembered for a record once it arrived, because colleagues change it from then on. */
export const receiptOf = (record: NewRecord): string => `${recordId(record)}#${fingerprint(canonical(record.data))}`;

export const isMonthly = (record: NewRecord): boolean => record.key.startsWith(`${MONTHLY_REPORTS_KEY}~`);
const isListedApart = ({ key }: NewRecord): boolean => [DECISIONS_NAME, WATCHED_AREAS_NAME, SETTINGS_NAME].some((name) => key.startsWith(`${name}~`));
const homesOf = (data: RecordData | null | undefined): RecordData[] => (Array.isArray(data?.homes) ? (data.homes as RecordData[]) : []);
const missingHomes = (held: RecordData | null, mine: RecordData): RecordData[] => {
  const ids = new Set(homesOf(held).map((home) => home.id));
  return homesOf(mine).filter((home) => !ids.has(home.id));
};

const reportsIn = (text: string | null): RecordData[] => parseObjects(text ?? "[]") as RecordData[];
/** The agency's report of the month this record is about; undefined when it has none. */
export const monthIn = (text: string | null, record: NewRecord): RecordData | undefined => reportsIn(text).find((report) => report.month === record.data.month);
/** The stored reports with this one in place of the one of its month. */
export const withMonth = (text: string | null, report: RecordData): string => JSON.stringify([...reportsIn(text).filter((other) => other.month !== report.month), report]);

/** The agency's report of a month with this browser's homes added; the ones it has stay as they are. */
export function withOwnHomes(record: NewRecord, held: RecordData | null): RecordData {
  return held === null ? record.data : { ...held, homes: [...homesOf(held), ...missingHomes(held, record.data)] };
}

/** `held` is the record as the agency has it: null when it was removed there, undefined when it never had it. */
export function arrivalOf(record: NewRecord, held: RecordData | null | undefined, receipts: ReadonlySet<string>): Arrival {
  // The agency has no month without homes. One that was brought in and emptied there since is not brought in again.
  if (isMonthly(record) && receipts.has(receiptOf(record))) return "arrived";
  if (held === undefined) return "waiting";
  if (canonical(held) === canonical(record.data) || receipts.has(receiptOf(record))) return "arrived";
  // A dated value is the same in every browser that recorded it.
  if (record.key.startsWith(`${VALUATION_HISTORY_STORAGE_KEY}~`)) return "arrived";
  // One report a month for the whole agency: this one's homes go into it.
  if (isMonthly(record)) return held !== null && missingHomes(held, record.data).length === 0 ? "arrived" : "waiting";
  return "apart";
}

/** The stored values of which every record has arrived. */
export function removableKeys(records: readonly BrowserRecord[], arrivals: readonly Arrival[]): string[] {
  const kept = new Set(records.filter((_, index) => arrivals[index] !== "arrived").map((record) => record.storedIn));
  return Array.from(new Set(records.flatMap(({ storedIn }) => (storedIn === null || kept.has(storedIn) ? [] : [storedIn]))));
}

/** The properties of which the saved scenarios have arrived. */
export const removableScenarios = (records: readonly BrowserRecord[], arrivals: readonly Arrival[]): string[] =>
  records.flatMap(({ scenariosOf }, index) => (scenariosOf === undefined || arrivals[index] !== "arrived" ? [] : [scenariosOf]));

const COUNTED: readonly { kind: RecordKind; one: string; many: string }[] = [
  { kind: "client", one: "client", many: "clients" },
  { kind: "listing", one: "listing", many: "listings" },
  { kind: "valuation", one: "valuation", many: "valuations" },
  { kind: "property", one: "property", many: "properties" },
  { kind: "task", one: "task", many: "tasks" },
  { kind: "market_record", one: "market record", many: "market records" },
  { kind: "report", one: "set of reports", many: "sets of reports" },
];

/** "3 clients, 1 listing and 2 tasks", for the person to check before they bring them in. */
export function describeWork(records: readonly NewRecord[]): string {
  const parts = COUNTED.flatMap(({ kind, one, many }) => {
    // What was decided about an opportunity, and the areas watched, go along unnamed.
    const count = records.filter((record) => record.kind === kind && !isListedApart(record)).length;
    return count === 0 ? [] : [`${count.toLocaleString("en-US")} ${count === 1 ? one : many}`];
  });
  if (parts.length === 0) return "the figures and notes you entered for your properties";
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** In pieces the server accepts: at most 200 records and about 2 MB. */
export function inBatches(records: readonly NewRecord[]): NewRecord[][] {
  const MAX_RECORDS = 200;
  const MAX_CHARS = 2_000_000;
  return records.reduce<{ batches: NewRecord[][]; size: number }>(({ batches, size }, record) => {
    const length = JSON.stringify(record.data).length;
    const last = batches[batches.length - 1];
    if (last !== undefined && last.length < MAX_RECORDS && size + length <= MAX_CHARS) return { batches: [...batches.slice(0, -1), [...last, record]], size: size + length };
    return { batches: [...batches, [record]], size: length };
  }, { batches: [], size: 0 }).batches;
}

/** Takes the copy out of this browser. What it shares a value with (another account's reports, other scenarios) stays. */
export function removeBrowserWork(store: WorkspaceStorage, keys: readonly string[], scenariosOf: readonly string[] = []): boolean {
  try {
    // First: without the lists, nothing would tell any more whose scenarios these are.
    if (!scenariosOf.every((propertyId) => clearScenarios(store, propertyId))) return false;
    keys.forEach((key) => store.removeItem(key));
    return true;
  } catch {
    return false;
  }
}
