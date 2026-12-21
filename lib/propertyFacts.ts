/**
 * lib/propertyFacts.ts
 *
 * Facts about a property that the user records by hand because the sync did
 * not supply them: property type, bedrooms, bathrooms, year built, lot size,
 * what they paid for it, and a link to the listing kept as a reference only.
 *
 * They are remembered in this browser, one record per connected property,
 * and never sent anywhere. The sample property (no id) has no record and
 * cannot be given one. A synced value always wins over an entered one, and
 * every fact carries where it came from so the header can say so.
 *
 * Everything here is pure or takes the storage object as an argument; no
 * function touches `window`, and nothing here fetches the listing link.
 */

import { z } from "zod";

export const PROPERTY_FACTS_STORAGE_KEY = "evalative.dashboard.propertyFacts.v1";

export const PROPERTY_TYPE_OPTIONS = [
  "Single-family home",
  "Condo",
  "Townhouse",
  "Multi-family",
  "Manufactured home",
  "Land",
  "Other",
] as const;

export const FACT_LIMITS = {
  minRooms: 0,
  maxRooms: 20,
  bathroomStep: 0.5,
  minYearBuilt: 1700,
  /** 1,000 acres in square feet: far above any home lot, low enough to catch a slipped digit. */
  maxLotSizeSqft: 43_560_000,
  /** Far above any single home; catches a slipped digit. */
  maxPurchasePrice: 1_000_000_000,
  maxListingUrlLength: 2048,
} as const;

const ALLOWED_URL_PROTOCOLS = ["http:", "https:"];

/**
 * The link as the browser understands it, or null unless it is a plain
 * http(s) address. The protocol is read from the parsed URL, so
 * "javascript:", "data:" and spellings the parser normalizes into them are
 * all refused; addresses carrying a username or password are refused too,
 * since the hostname shown would not be the whole story.
 */
export function normalizeListingUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (text === "" || text.length > FACT_LIMITS.maxListingUrlLength) return null;
  try {
    const url = new URL(text);
    if (!ALLOWED_URL_PROTOCOLS.includes(url.protocol)) return null;
    if (url.hostname === "" || url.username !== "" || url.password !== "") return null;
    return url.href.length > FACT_LIMITS.maxListingUrlLength ? null : url.href;
  } catch {
    return null;
  }
}

/** The site a listing link points at, without "www.", for display. Null when the link is not a safe http(s) address. */
export function listingHostname(raw: unknown): string | null {
  const href = normalizeListingUrl(raw);
  return href === null ? null : new URL(href).hostname.replace(/^www\./, "");
}

/** The stored record. `currentYear` is passed in so the schema stays pure. */
export function enteredFactsSchema(currentYear: number) {
  return z.object({
    propertyType: z.enum(PROPERTY_TYPE_OPTIONS).optional(),
    bedrooms: z.number().int().min(FACT_LIMITS.minRooms).max(FACT_LIMITS.maxRooms).optional(),
    bathrooms: z.number().min(FACT_LIMITS.minRooms).max(FACT_LIMITS.maxRooms).multipleOf(FACT_LIMITS.bathroomStep).optional(),
    yearBuilt: z.number().int().min(FACT_LIMITS.minYearBuilt).max(currentYear).optional(),
    lotSizeSqft: z.number().positive().max(FACT_LIMITS.maxLotSizeSqft).optional(),
    purchasePrice: z.number().positive().max(FACT_LIMITS.maxPurchasePrice).optional(),
    listingUrl: z.string().max(FACT_LIMITS.maxListingUrlLength).refine((value) => normalizeListingUrl(value) === value, "Not a plain http(s) address").optional(),
  });
}

export type EnteredFacts = z.infer<ReturnType<typeof enteredFactsSchema>>;
export type EnteredFactKey = keyof EnteredFacts;

export const ENTERED_FACT_KEYS: readonly EnteredFactKey[] = ["propertyType", "bedrooms", "bathrooms", "yearBuilt", "lotSizeSqft", "purchasePrice", "listingUrl"];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Keeps each field that passes its own rule and drops the rest, so one bad field never costs the others. */
function pickValidFacts(candidate: unknown, currentYear: number): EnteredFacts {
  if (!isPlainObject(candidate)) return {};
  const schema = enteredFactsSchema(currentYear);
  const picked = ENTERED_FACT_KEYS.reduce<Record<string, unknown>>((kept, key) => {
    if (!Object.prototype.hasOwnProperty.call(candidate, key)) return kept;
    const field = schema.shape[key].safeParse(candidate[key]);
    return field.success && field.data !== undefined ? { ...kept, [key]: field.data } : kept;
  }, {});
  const record = schema.safeParse(picked);
  return record.success ? record.data : {};
}

/** Reads a saved record. Anything that is not JSON, not an object, or written by someone else reads as an empty record. */
export function parseStoredFacts(raw: string | null | undefined, currentYear: number): EnteredFacts {
  if (!raw) return {};
  try {
    return pickValidFacts(JSON.parse(raw), currentYear);
  } catch {
    return {};
  }
}

/** The storage key for one connected property; null for the sample property, which has no record. */
export function propertyFactsStorageKey(propertyId: string | null | undefined): string | null {
  return propertyId ? `${PROPERTY_FACTS_STORAGE_KEY}:${encodeURIComponent(propertyId)}` : null;
}

export interface FactStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The record saved for a property; empty for the sample property, when nothing is saved, or when storage is blocked. */
export function readPropertyFacts(store: FactStore, propertyId: string | null | undefined, currentYear: number): EnteredFacts {
  const key = propertyFactsStorageKey(propertyId);
  if (key === null) return {};
  try {
    return parseStoredFacts(store.getItem(key), currentYear);
  } catch {
    return {};
  }
}

/**
 * Saves a property's record, keeping only fields that pass the rules; an
 * empty record removes the entry. Returns false for the sample property and
 * when storage refused the write.
 */
export function writePropertyFacts(store: FactStore, propertyId: string | null | undefined, facts: EnteredFacts, currentYear: number): boolean {
  const key = propertyFactsStorageKey(propertyId);
  if (key === null) return false;
  const valid = pickValidFacts(facts, currentYear);
  try {
    if (Object.keys(valid).length === 0) store.removeItem(key);
    else store.setItem(key, JSON.stringify(valid));
    return true;
  } catch {
    return false;
  }
}

/** Removes a property's record. Returns false for the sample property and when storage refused. */
export function clearPropertyFacts(store: FactStore, propertyId: string | null | undefined): boolean {
  const key = propertyFactsStorageKey(propertyId);
  if (key === null) return false;
  try {
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------------------
 * The form: text as typed in, checked into a record.
 * ------------------------------------------------------------------ */

/** What the form holds while it is being typed in: text, with "" meaning "not entered". */
export type FactsDraft = Record<EnteredFactKey, string>;

export const EMPTY_FACTS_DRAFT: FactsDraft = { propertyType: "", bedrooms: "", bathrooms: "", yearBuilt: "", lotSizeSqft: "", purchasePrice: "", listingUrl: "" };

export function draftFromFacts(facts: EnteredFacts): FactsDraft {
  return ENTERED_FACT_KEYS.reduce<FactsDraft>((draft, key) => {
    const value = facts[key];
    return value === undefined ? draft : { ...draft, [key]: String(value) };
  }, EMPTY_FACTS_DRAFT);
}

export type FactErrors = Partial<Record<EnteredFactKey, string>>;

export interface FactsValidation {
  /** The fields that were filled in and passed. Empty fields are left out, never read as zero. */
  facts: EnteredFacts;
  errors: FactErrors;
  isValid: boolean;
}

const PLAIN_NUMBER = /^\d+(\.\d+)?$/;

/** A typed figure as a number; a leading dollar sign and thousands separators are allowed. Null when it is not a plain, non-negative number. */
function parseFigure(text: string): number | null {
  const cleaned = text.trim().replace(/^\$/, "").replace(/,/g, "");
  return PLAIN_NUMBER.test(cleaned) ? Number(cleaned) : null;
}

export function factErrorMessages(currentYear: number): Record<EnteredFactKey, string> {
  return {
    propertyType: "Choose a property type from the list.",
    bedrooms: `Enter a whole number of bedrooms from ${FACT_LIMITS.minRooms} to ${FACT_LIMITS.maxRooms}.`,
    bathrooms: `Enter bathrooms from ${FACT_LIMITS.minRooms} to ${FACT_LIMITS.maxRooms}, in halves (for example 2.5).`,
    yearBuilt: `Enter a year from ${FACT_LIMITS.minYearBuilt} to ${currentYear}.`,
    lotSizeSqft: `Enter a lot size above 0 and up to ${FACT_LIMITS.maxLotSizeSqft.toLocaleString("en-US")} sq ft.`,
    purchasePrice: `Enter what you paid, above $0 and up to $${FACT_LIMITS.maxPurchasePrice.toLocaleString("en-US")}.`,
    listingUrl: `Enter a full web address starting with http:// or https://, ${FACT_LIMITS.maxListingUrlLength.toLocaleString("en-US")} characters at most.`,
  };
}

/** The value a filled-in field stands for, before the rules are applied. Undefined when the text cannot be read at all. */
function readDraftField(key: EnteredFactKey, text: string): unknown {
  if (key === "propertyType") return text;
  if (key === "listingUrl") return normalizeListingUrl(text) ?? undefined;
  return parseFigure(text) ?? undefined;
}

/** Checks the form. Empty fields are simply not entered; a filled field that breaks its rule gets a message. */
export function validateFactsDraft(draft: FactsDraft, currentYear: number): FactsValidation {
  const schema = enteredFactsSchema(currentYear);
  const messages = factErrorMessages(currentYear);
  const checked = ENTERED_FACT_KEYS.reduce<{ facts: Record<string, unknown>; errors: FactErrors }>((result, key) => {
    const text = draft[key].trim();
    if (text === "") return result;
    const value = readDraftField(key, text);
    const field = value === undefined ? null : schema.shape[key].safeParse(value);
    if (field === null || !field.success) return { ...result, errors: { ...result.errors, [key]: messages[key] } };
    return { ...result, facts: { ...result.facts, [key]: field.data } };
  }, { facts: {}, errors: {} });
  const record = schema.safeParse(checked.facts);
  return { facts: record.success ? record.data : {}, errors: checked.errors, isValid: Object.keys(checked.errors).length === 0 };
}

/* ---------------------------------------------------------------------
 * Provenance: synced, entered or missing.
 * ------------------------------------------------------------------ */

export type FactProvenance = "synced" | "entered" | "missing";

export interface MergedFact<T> {
  value: T | null;
  provenance: FactProvenance;
}

/** What the sync supplied. Null, undefined, blank text and non-finite numbers all mean "not supplied". */
export interface SyncedFacts {
  propertyType?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  yearBuilt?: number | null;
  lotSizeSqft?: number | null;
}

export interface MergedFacts {
  propertyType: MergedFact<string>;
  bedrooms: MergedFact<number>;
  bathrooms: MergedFact<number>;
  yearBuilt: MergedFact<number>;
  lotSizeSqft: MergedFact<number>;
}

function hasValue<T extends string | number>(value: T | null | undefined): value is T {
  if (typeof value === "string") return value.trim() !== "";
  return typeof value === "number" && Number.isFinite(value);
}

function mergeFact<T extends string | number>(synced: T | null | undefined, entered: T | null | undefined): MergedFact<T> {
  if (hasValue(synced)) return { value: synced, provenance: "synced" };
  if (hasValue(entered)) return { value: entered, provenance: "entered" };
  return { value: null, provenance: "missing" };
}

/** Each fact with where it came from. A synced value always wins; a missing fact is null, never zero. */
export function mergeFacts(synced: SyncedFacts, entered: EnteredFacts): MergedFacts {
  return {
    propertyType: mergeFact<string>(synced.propertyType, entered.propertyType),
    bedrooms: mergeFact(synced.bedrooms, entered.bedrooms),
    bathrooms: mergeFact(synced.bathrooms, entered.bathrooms),
    yearBuilt: mergeFact(synced.yearBuilt, entered.yearBuilt),
    lotSizeSqft: mergeFact(synced.lotSizeSqft, entered.lotSizeSqft),
  };
}

export type MergedFactKey = keyof MergedFacts;

export interface FactLine {
  key: MergedFactKey;
  text: string;
  provenance: Exclude<FactProvenance, "missing">;
}

const FACT_TEXT: { [K in MergedFactKey]: (value: NonNullable<MergedFacts[K]["value"]>) => string } = {
  propertyType: (value) => value,
  bedrooms: (value) => `${value} bd`,
  bathrooms: (value) => `${value} ba`,
  yearBuilt: (value) => `Built ${value}`,
  lotSizeSqft: (value) => `Lot ${value.toLocaleString("en-US")} sq ft`,
};

function factLine<K extends MergedFactKey>(key: K, facts: MergedFacts): FactLine | null {
  const fact = facts[key];
  if (fact.value === null || fact.provenance === "missing") return null;
  const format = FACT_TEXT[key] as (value: string | number) => string;
  return { key, text: format(fact.value), provenance: fact.provenance };
}

/** The known facts as short phrases for the header ("3 bd", "Built 1998"), in reading order. Missing facts are left out. */
export function describeFacts(facts: MergedFacts): FactLine[] {
  const order: MergedFactKey[] = ["propertyType", "bedrooms", "bathrooms", "yearBuilt", "lotSizeSqft"];
  return order.map((key) => factLine(key, facts)).filter((line): line is FactLine => line !== null);
}

/* ---------------------------------------------------------------------
 * Where the headline asking price came from.
 * ------------------------------------------------------------------ */

export type FigureProvenanceKind = "synced" | "entered" | "assumption" | "estimate";

export interface FigureProvenance {
  kind: FigureProvenanceKind;
  /** Wording that is more exact than the kind's own name, when there is one. */
  label?: string;
}

export interface AskingPriceFlags {
  isSampleData: boolean;
  isStartingPrice: boolean;
  isPriceFromValuation: boolean;
}

/** The asking price is the user's own figure unless it is still a sample figure, the untouched starting figure, or the valuation that was filled in. */
export function askingPriceProvenance(flags: AskingPriceFlags): FigureProvenance {
  if (flags.isSampleData) return { kind: "assumption", label: "Sample figure" };
  if (flags.isPriceFromValuation) return { kind: "estimate", label: "Filled from valuation" };
  if (flags.isStartingPrice) return { kind: "assumption", label: "Starting figure" };
  return { kind: "entered" };
}

export interface LivingAreaFlags {
  isSampleData: boolean;
  isStartingArea: boolean;
  /** The living area the sync supplied, if any. */
  syncedSqft: number | null | undefined;
  /** The living area the workspace is using. */
  usedSqft: number;
}

/** Where the living area in use came from; null when it is a sample figure or not known yet, which the header already says in words. */
export function livingAreaProvenance(flags: LivingAreaFlags): FigureProvenance | null {
  if (flags.isSampleData || flags.isStartingArea) return null;
  return hasValue(flags.syncedSqft) && flags.syncedSqft === flags.usedSqft ? { kind: "synced" } : { kind: "entered" };
}
