/**
 * lib/agency/sharedKeys.ts
 *
 * Which of the dashboard's stored values belong to the agency, and how each
 * becomes records on the server. Everything not named here (the open
 * property, the arrangement of the screen, the profile, the sample's
 * figures) stays with the person, in their browser.
 *
 *   list  one value holding many things: every client is a record of its own,
 *         so two people working on two clients never meet
 *   map   one value holding a part per property: a record per part
 *   slot  one value per property or client: one record
 */

import { AFFORDABILITY_STORAGE_KEY } from "../affordability";
import { parseClients } from "../clients";
import { FOLLOW_UPS_KEY, parseFollowUps } from "../followUps";
import { LOCAL_PORTFOLIO_KEY, parseLocalProperties } from "../localPortfolio";
import { MONTHLY_HOMES_NAME } from "../monthlyReport/homeRecords";
import { parseListings } from "../listings";
import { parseMarketRecords } from "../marketRecords";
import { DECISIONS_NAME, WATCHED_AREAS_NAME, parseDecisions, parseWatchedAreas } from "../opportunityDecisions";
import { SETTINGS_NAME, parseSettings } from "../opportunitySettings";
import { ENTERED_VALUES_NAME, MONTHLY_REPORTS_KEY } from "../personalSlots";
import { SCENARIOS_STORAGE_KEY } from "../scenarioCompare";
import { VALUATION_HISTORY_STORAGE_KEY } from "../valuationHistory";
import { parseValuations } from "../valuations";
import type { RecordData } from "./merge";

export const RECORD_KINDS = ["client", "listing", "valuation", "market_record", "task", "property", "property_work", "client_work", "report"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export interface RecordName {
  kind: RecordKind;
  key: string;
}

export interface ListValue {
  shape: "list";
  kind: RecordKind;
  /** The stored value's name, or its start where each account has its own. */
  name: string;
  isPerAccount: boolean;
  /** What the screens see of the stored text. What they cannot read they must not delete either. */
  parse: (text: string) => object[];
  idOf: (item: RecordData) => string;
}

export interface MapValue {
  shape: "map";
  kind: RecordKind;
  name: string;
  /** The parts that belong to a property of the agency; the others stay in this browser. */
  isShared: (part: string) => boolean;
}

export interface SlotValue {
  shape: "slot";
  kind: RecordKind;
  name: string;
}

export type SharedValue = ListValue | MapValue | SlotValue;

export const parseObjects = (text: string): object[] => {
  try {
    const stored: unknown = JSON.parse(text);
    return Array.isArray(stored) ? stored.filter((item): item is object => typeof item === "object" && item !== null) : [];
  } catch {
    return [];
  }
};
const ownId = (item: RecordData): string => encodeURIComponent(String(item.id ?? ""));
/** For lists that share a kind: the name in front tells whose record it is. */
const namedId = (name: string): ListValue["idOf"] => (item) => `${name}~${ownId(item)}`;
const accountList = (kind: RecordKind, name: string, parse: ListValue["parse"]): ListValue => ({ shape: "list", kind, name, isPerAccount: true, parse, idOf: ownId });

export const LISTS: readonly ListValue[] = [
  accountList("client", "evalative.clients.v1", parseClients),
  accountList("listing", "evalative.listings.v1", parseListings),
  accountList("valuation", "evalative.valuations.v1", parseValuations),
  accountList("market_record", "evalative.market.v1", parseMarketRecords),
  accountList("task", FOLLOW_UPS_KEY, parseFollowUps),
  accountList("property", LOCAL_PORTFOLIO_KEY, (text) => parseLocalProperties(text)),
  { ...accountList("report", DECISIONS_NAME, parseDecisions), idOf: namedId(DECISIONS_NAME) },
  { ...accountList("report", WATCHED_AREAS_NAME, parseWatchedAreas), idOf: namedId(WATCHED_AREAS_NAME) },
  { ...accountList("report", SETTINGS_NAME, parseSettings), idOf: namedId(SETTINGS_NAME) },
  // One entry per property and date, the same whoever's browser saw it.
  { shape: "list", kind: "property_work", name: VALUATION_HISTORY_STORAGE_KEY, isPerAccount: false, parse: parseObjects, idOf: (item) => `${VALUATION_HISTORY_STORAGE_KEY}~${encodeURIComponent(`${String(item.propertyId)}~${String(item.asOf)}`)}` },
  { shape: "list", kind: "report", name: MONTHLY_REPORTS_KEY, isPerAccount: false, parse: parseObjects, idOf: (item) => `${MONTHLY_REPORTS_KEY}~${encodeURIComponent(String(item.month))}` },
];

const MAPS: readonly MapValue[] = [
  { shape: "map", kind: "property_work", name: SCENARIOS_STORAGE_KEY, isShared: (part) => part.startsWith("property:") },
];

const PROPERTY_SLOTS = [
  "evalative.dashboard.assumptions.v1", "evalative.dashboard.liveFigures.v1", "evalative.dashboard.excludedComps.v1", "evalative.dashboard.propertyFacts.v1",
  "evalative.home.confirmedFigures.v1", "evalative.home.checkedFigures.v1", "evalative.renovation.plan.v1", "evalative.renovation.settings.v1",
  "evalative.report.notes.v1", "evalative.report.layout.v1", "evalative.monitoring.enteredValues.v1",
] as const;

const SLOTS: readonly SlotValue[] = [
  ...PROPERTY_SLOTS.map((name): SlotValue => ({ shape: "slot", kind: "property_work", name })),
  { shape: "slot", kind: "client_work", name: AFFORDABILITY_STORAGE_KEY },
  { shape: "slot", kind: "report", name: "evalative.propertyReport.v1" },
];

/** The home's own record of its months; the screens read them as one report per month (monthlyReport/homeRecords.ts). */
export const monthlyHomeRecord = (homeId: string): RecordName => ({ kind: "report", key: `${MONTHLY_HOMES_NAME}~${encodeURIComponent(homeId)}` });
export const isMonthlyHome = ({ kind, key }: RecordName): boolean => kind === "report" && key.startsWith(`${MONTHLY_HOMES_NAME}~`);
/** Kept by the dashboard itself, a home at a time: its prices over time and its month. Thousands at once in a big agency. */
export const isKeptByItself = (record: RecordName): boolean => isMonthlyHome(record) || record.key.startsWith(`${ENTERED_VALUES_NAME}:`);

/** What a slot is called when it is the sample's, or nobody's in particular. */
const PERSONAL_SUFFIXES: readonly string[] = ["", "sample"];

const FIXED = [...LISTS, ...MAPS];
/** The shared value kept under this name; null when it is the person's own. */
export function sharedValueOf(storageKey: string): SharedValue | null {
  const fixed = FIXED.find((value) => (value.shape === "list" && value.isPerAccount ? storageKey.startsWith(`${value.name}:`) : storageKey === value.name));
  if (fixed) return fixed;
  const slot = SLOTS.find((value) => storageKey.startsWith(`${value.name}:`));
  return slot && !PERSONAL_SUFFIXES.includes(storageKey.slice(slot.name.length + 1)) ? slot : null;
}

/** A slot's record is named after the slot. Ids in it are encoded already, or made of plain characters. */
export const slotRecord = (value: SlotValue, storageKey: string): RecordName => ({ kind: value.kind, key: storageKey });
export const mapRecordKey = (value: MapValue, part: string): string => `${value.name}~${encodeURIComponent(part)}`;
/** Null for a name this dashboard would not have written. Such a record is left out: it must not stop the others from being read, nor stand in for one of them. */
export function partOfMapKey(value: MapValue, key: string): string | null {
  try {
    const part = decodeURIComponent(key.slice(value.name.length + 1));
    return mapRecordKey(value, part) === key ? part : null;
  } catch {
    return null;
  }
}

/** Whether a record is one of this value's. Kinds with a list of their own hold nothing else. */
export function isRecordOf(value: ListValue | MapValue, { kind, key }: RecordName): boolean {
  if (kind !== value.kind) return false;
  return kind === "property_work" || kind === "report" ? key.startsWith(`${value.name}~`) : true;
}

/** A record as the screens read it: what an older one lacks is filled in. Fields they do not know stay. */
export function asRead(record: RecordName, data: RecordData): RecordData {
  const list = LISTS.find((candidate) => isRecordOf(candidate, record));
  const [read] = list?.parse(JSON.stringify([data])) ?? [];
  return { ...data, ...read };
}

/** The stored value a record is shown in, for telling the screens what changed. */
export function storageKeyOf(record: RecordName, accountId: string): string {
  if (isMonthlyHome(record)) return MONTHLY_REPORTS_KEY;
  const value = [...LISTS, ...MAPS].find((candidate) => isRecordOf(candidate, record));
  if (!value) return record.key;
  return value.shape === "list" && value.isPerAccount ? `${value.name}:${encodeURIComponent(accountId)}` : value.name;
}

/** The names of one property's slots, for bringing its work into the agency. */
export function propertySlotKeys(propertyId: string): string[] {
  // Two of them were named after the plain id.
  const isPlain = (name: string) => name === "evalative.report.notes.v1" || name === "evalative.renovation.plan.v1" || name === "evalative.renovation.settings.v1";
  return [...PROPERTY_SLOTS, "evalative.propertyReport.v1"].map((name) => `${name}:${isPlain(name) ? propertyId : encodeURIComponent(propertyId)}`);
}
export const clientSlotKeys = (clientId: string): string[] => [`${AFFORDABILITY_STORAGE_KEY}:${encodeURIComponent(clientId)}`];
