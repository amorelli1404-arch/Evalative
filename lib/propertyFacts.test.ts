import { describe, expect, test } from "vitest";
import {
  EMPTY_FACTS_DRAFT,
  FACT_LIMITS,
  PROPERTY_FACTS_STORAGE_KEY,
  askingPriceProvenance,
  clearPropertyFacts,
  describeFacts,
  draftFromFacts,
  listingHostname,
  livingAreaProvenance,
  mergeFacts,
  normalizeListingUrl,
  parseStoredFacts,
  propertyFactsStorageKey,
  readPropertyFacts,
  validateFactsDraft,
  writePropertyFacts,
  type EnteredFacts,
  type FactsDraft,
} from "./propertyFacts";

const YEAR = 2026;

function memoryStore(initial: Record<string, string> = {}) {
  const values = new Map<string, string>(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

const blockedStore = {
  getItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("blocked"); },
  removeItem: () => { throw new Error("blocked"); },
};

function draft(fields: Partial<FactsDraft>): FactsDraft {
  return { ...EMPTY_FACTS_DRAFT, ...fields };
}

describe("listing link", () => {
  test("accepts http and https addresses and returns them as the browser reads them", () => {
    expect(normalizeListingUrl("https://www.example.com/listing/42?ref=a")).toBe("https://www.example.com/listing/42?ref=a");
    expect(normalizeListingUrl("  HTTP://Example.com  ")).toBe("http://example.com/");
  });

  test.each([
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "  javascript:alert(1)",
    "java\tscript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "data:text/html;base64,PHNjcmlwdD4=",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "ftp://example.com/listing",
    "mailto:agent@example.com",
    "blob:https://example.com/1234",
  ])("rejects %s", (url) => {
    expect(normalizeListingUrl(url)).toBeNull();
    expect(listingHostname(url)).toBeNull();
  });

  test("rejects text that is not a full address", () => {
    expect(normalizeListingUrl("example.com/listing")).toBeNull();
    expect(normalizeListingUrl("//example.com")).toBeNull();
    expect(normalizeListingUrl("")).toBeNull();
    expect(normalizeListingUrl("   ")).toBeNull();
    expect(normalizeListingUrl("https://")).toBeNull();
  });

  test("rejects values that are not text", () => {
    expect(normalizeListingUrl(null)).toBeNull();
    expect(normalizeListingUrl(42)).toBeNull();
    expect(normalizeListingUrl({ href: "https://example.com" })).toBeNull();
  });

  test("rejects an address that carries a username or password", () => {
    expect(normalizeListingUrl("https://trusted.example@evil.example/")).toBeNull();
    expect(normalizeListingUrl("https://user:pass@example.com/")).toBeNull();
  });

  test("rejects an address longer than the limit and accepts one at the limit", () => {
    const base = "https://example.com/";
    const atLimit = base + "a".repeat(FACT_LIMITS.maxListingUrlLength - base.length);
    expect(normalizeListingUrl(atLimit)).toBe(atLimit);
    expect(normalizeListingUrl(`${atLimit}a`)).toBeNull();
  });

  test("shows the hostname without www", () => {
    expect(listingHostname("https://www.example.com/listing/42")).toBe("example.com");
    expect(listingHostname("https://homes.example.org:8443/x")).toBe("homes.example.org");
  });
});

describe("validating the form", () => {
  test("reads a fully filled form into a record", () => {
    const result = validateFactsDraft(
      draft({ propertyType: "Condo", bedrooms: "3", bathrooms: "2.5", yearBuilt: "1998", lotSizeSqft: "6,500", listingUrl: "https://example.com/l/1" }),
      YEAR,
    );

    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.facts).toEqual({ propertyType: "Condo", bedrooms: 3, bathrooms: 2.5, yearBuilt: 1998, lotSizeSqft: 6500, listingUrl: "https://example.com/l/1" });
  });

  test("leaves empty fields out instead of reading them as zero", () => {
    const result = validateFactsDraft(draft({ bedrooms: "  ", yearBuilt: "2001" }), YEAR);

    expect(result.isValid).toBe(true);
    expect(result.facts).toEqual({ yearBuilt: 2001 });
    expect("bedrooms" in result.facts).toBe(false);
  });

  test("accepts zero bedrooms as a real answer", () => {
    expect(validateFactsDraft(draft({ bedrooms: "0" }), YEAR).facts).toEqual({ bedrooms: 0 });
  });

  test("keeps a purchase price typed with separators and refuses zero", () => {
    expect(validateFactsDraft(draft({ purchasePrice: "$310,000" }), YEAR).facts).toEqual({ purchasePrice: 310000 });
    expect(validateFactsDraft(draft({ purchasePrice: "0" }), YEAR).facts?.purchasePrice).toBeUndefined();
  });

  test.each(["-1", "21", "2.5", "three", "1e1", "0x3"])("rejects %s bedrooms", (bedrooms) => {
    const result = validateFactsDraft(draft({ bedrooms }), YEAR);
    expect(result.isValid).toBe(false);
    expect(result.errors.bedrooms).toMatch(/whole number of bedrooms from 0 to 20/);
    expect(result.facts).toEqual({});
  });

  test.each(["0", "0.5", "2", "2.5", "20"])("accepts %s bathrooms", (bathrooms) => {
    expect(validateFactsDraft(draft({ bathrooms }), YEAR).facts).toEqual({ bathrooms: Number(bathrooms) });
  });

  test.each(["2.25", "1.75", "20.5", "-0.5", "a few"])("rejects %s bathrooms", (bathrooms) => {
    const result = validateFactsDraft(draft({ bathrooms }), YEAR);
    expect(result.errors.bathrooms).toMatch(/in halves/);
    expect(result.isValid).toBe(false);
  });

  test("accepts a year built from 1700 to the current year and rejects either side", () => {
    expect(validateFactsDraft(draft({ yearBuilt: "1700" }), YEAR).isValid).toBe(true);
    expect(validateFactsDraft(draft({ yearBuilt: String(YEAR) }), YEAR).isValid).toBe(true);
    expect(validateFactsDraft(draft({ yearBuilt: "1699" }), YEAR).errors.yearBuilt).toBe("Enter a year from 1700 to 2026.");
    expect(validateFactsDraft(draft({ yearBuilt: String(YEAR + 1) }), YEAR).isValid).toBe(false);
    expect(validateFactsDraft(draft({ yearBuilt: "1998.5" }), YEAR).isValid).toBe(false);
  });

  test("judges the year built against the year it is given, not the clock", () => {
    expect(validateFactsDraft(draft({ yearBuilt: "2030" }), 2030).isValid).toBe(true);
    expect(validateFactsDraft(draft({ yearBuilt: "2030" }), 2029).isValid).toBe(false);
  });

  test("rejects a lot size of zero, below zero or beyond the limit", () => {
    expect(validateFactsDraft(draft({ lotSizeSqft: "0" }), YEAR).isValid).toBe(false);
    expect(validateFactsDraft(draft({ lotSizeSqft: "-200" }), YEAR).isValid).toBe(false);
    expect(validateFactsDraft(draft({ lotSizeSqft: String(FACT_LIMITS.maxLotSizeSqft + 1) }), YEAR).isValid).toBe(false);
    expect(validateFactsDraft(draft({ lotSizeSqft: "0.5" }), YEAR).facts).toEqual({ lotSizeSqft: 0.5 });
  });

  test("rejects a property type that is not on the list", () => {
    const result = validateFactsDraft(draft({ propertyType: "Castle" }), YEAR);
    expect(result.errors.propertyType).toBe("Choose a property type from the list.");
  });

  test("rejects javascript: and data: listing links with a message", () => {
    for (const listingUrl of ["javascript:alert(1)", "data:text/html,<b>x</b>"]) {
      const result = validateFactsDraft(draft({ listingUrl }), YEAR);
      expect(result.isValid).toBe(false);
      expect(result.errors.listingUrl).toMatch(/http:\/\/ or https:\/\//);
      expect(result.facts).toEqual({});
    }
  });

  test("keeps the valid fields and reports only the broken ones", () => {
    const result = validateFactsDraft(draft({ bedrooms: "3", bathrooms: "2.3" }), YEAR);
    expect(result.facts).toEqual({ bedrooms: 3 });
    expect(Object.keys(result.errors)).toEqual(["bathrooms"]);
  });

  test("does not change the draft it is given", () => {
    const input = Object.freeze(draft({ bedrooms: "3", listingUrl: " https://example.com " }));
    expect(() => validateFactsDraft(input, YEAR)).not.toThrow();
    expect(input).toEqual(draft({ bedrooms: "3", listingUrl: " https://example.com " }));
  });

  test("turns a saved record back into form text", () => {
    expect(draftFromFacts({ bedrooms: 0, bathrooms: 1.5, propertyType: "Land" })).toEqual(draft({ bedrooms: "0", bathrooms: "1.5", propertyType: "Land" }));
    expect(draftFromFacts({})).toEqual(EMPTY_FACTS_DRAFT);
  });
});

describe("reading a saved record", () => {
  test.each([null, undefined, "", "{oops", "null", "42", '"text"', "[1,2,3]", "true"])("reads %s as an empty record without throwing", (raw) => {
    expect(parseStoredFacts(raw, YEAR)).toEqual({});
  });

  test("ignores fields it does not know", () => {
    expect(parseStoredFacts('{"bedrooms":3,"homeValue":900000,"__proto__":{"polluted":true}}', YEAR)).toEqual({ bedrooms: 3 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("drops each broken field and keeps the good ones", () => {
    const raw = JSON.stringify({ propertyType: "Castle", bedrooms: "3", bathrooms: 2.5, yearBuilt: 1600, lotSizeSqft: -1, listingUrl: "javascript:alert(1)" });
    expect(parseStoredFacts(raw, YEAR)).toEqual({ bathrooms: 2.5 });
  });

  test("drops a stored data: link even though it is a string", () => {
    expect(parseStoredFacts('{"listingUrl":"data:text/html,x","yearBuilt":1990}', YEAR)).toEqual({ yearBuilt: 1990 });
  });

  test("drops null and non-finite numbers rather than reading them as zero", () => {
    expect(parseStoredFacts('{"bedrooms":null,"lotSizeSqft":1e999}', YEAR)).toEqual({});
  });
});

describe("storage", () => {
  test("follows the dashboard's key naming, one key per property", () => {
    expect(PROPERTY_FACTS_STORAGE_KEY).toBe("evalative.dashboard.propertyFacts.v1");
    expect(propertyFactsStorageKey("a:b c")).toBe("evalative.dashboard.propertyFacts.v1:a%3Ab%20c");
  });

  test("gives the sample property no key", () => {
    expect(propertyFactsStorageKey(null)).toBeNull();
    expect(propertyFactsStorageKey(undefined)).toBeNull();
    expect(propertyFactsStorageKey("")).toBeNull();
  });

  test("saves a record for one property and reads it back for that property only", () => {
    const store = memoryStore();
    const facts: EnteredFacts = { bedrooms: 4, listingUrl: "https://example.com/l/9" };

    const saved = writePropertyFacts(store, "a", facts, YEAR);

    expect(saved).toBe(true);
    expect(readPropertyFacts(store, "a", YEAR)).toEqual(facts);
    expect(readPropertyFacts(store, "b", YEAR)).toEqual({});
  });

  test("refuses to save anything for the sample property", () => {
    const store = memoryStore();

    const saved = writePropertyFacts(store, null, { bedrooms: 4 }, YEAR);

    expect(saved).toBe(false);
    expect(store.values.size).toBe(0);
    expect(readPropertyFacts(store, null, YEAR)).toEqual({});
    expect(clearPropertyFacts(store, null)).toBe(false);
  });

  test("never writes a field that breaks the rules", () => {
    const store = memoryStore();
    const unsafe = { bedrooms: 2, listingUrl: "javascript:alert(1)" } as EnteredFacts;

    writePropertyFacts(store, "a", unsafe, YEAR);

    expect(store.values.get(propertyFactsStorageKey("a") as string)).toBe('{"bedrooms":2}');
  });

  test("removes the entry when the record is empty or cleared", () => {
    const store = memoryStore();
    writePropertyFacts(store, "a", { bedrooms: 2 }, YEAR);
    writePropertyFacts(store, "b", { bedrooms: 5 }, YEAR);

    writePropertyFacts(store, "a", {}, YEAR);
    const cleared = clearPropertyFacts(store, "b");

    expect(cleared).toBe(true);
    expect(store.values.size).toBe(0);
  });

  test("reads as empty and reports failure when storage is blocked", () => {
    expect(readPropertyFacts(blockedStore, "a", YEAR)).toEqual({});
    expect(writePropertyFacts(blockedStore, "a", { bedrooms: 1 }, YEAR)).toBe(false);
    expect(clearPropertyFacts(blockedStore, "a")).toBe(false);
  });

  test("reads another writer's value under the key as an empty record", () => {
    const store = memoryStore({ [propertyFactsStorageKey("a") as string]: "<html>not ours</html>" });
    expect(readPropertyFacts(store, "a", YEAR)).toEqual({});
  });

  test("does not change the record it is given", () => {
    const facts = Object.freeze({ bedrooms: 3, bathrooms: 2 });
    expect(() => writePropertyFacts(memoryStore(), "a", facts, YEAR)).not.toThrow();
    expect(facts).toEqual({ bedrooms: 3, bathrooms: 2 });
  });
});

describe("merging loaded and entered facts", () => {
  test("marks a fact the update supplied as loaded", () => {
    const merged = mergeFacts({ bedrooms: 3, propertyType: "Single Family" }, {});
    expect(merged.bedrooms).toEqual({ value: 3, provenance: "synced" });
    expect(merged.propertyType).toEqual({ value: "Single Family", provenance: "synced" });
  });

  test("uses an entered fact where the update supplied nothing", () => {
    const merged = mergeFacts({ bedrooms: null, yearBuilt: undefined }, { bedrooms: 4, yearBuilt: 1975, lotSizeSqft: 7200 });
    expect(merged.bedrooms).toEqual({ value: 4, provenance: "entered" });
    expect(merged.yearBuilt).toEqual({ value: 1975, provenance: "entered" });
    expect(merged.lotSizeSqft).toEqual({ value: 7200, provenance: "entered" });
  });

  test("lets a loaded value win over an entered one", () => {
    const merged = mergeFacts({ bedrooms: 3, bathrooms: 2, propertyType: "Condo" }, { bedrooms: 5, bathrooms: 4.5, propertyType: "Townhouse" });
    expect(merged.bedrooms).toEqual({ value: 3, provenance: "synced" });
    expect(merged.bathrooms).toEqual({ value: 2, provenance: "synced" });
    expect(merged.propertyType).toEqual({ value: "Condo", provenance: "synced" });
  });

  test("keeps a loaded zero rather than treating it as missing", () => {
    expect(mergeFacts({ bedrooms: 0 }, { bedrooms: 2 }).bedrooms).toEqual({ value: 0, provenance: "synced" });
  });

  test("reports a fact nobody supplied as missing with no value, not zero", () => {
    const merged = mergeFacts({}, {});
    for (const fact of Object.values(merged)) expect(fact).toEqual({ value: null, provenance: "missing" });
  });

  test("treats blank loaded text and non-finite loaded numbers as not supplied", () => {
    const merged = mergeFacts({ propertyType: "   ", bedrooms: Number.NaN }, { propertyType: "Condo", bedrooms: 2 });
    expect(merged.propertyType).toEqual({ value: "Condo", provenance: "entered" });
    expect(merged.bedrooms).toEqual({ value: 2, provenance: "entered" });
  });

  test("does not change either input", () => {
    const synced = Object.freeze({ bedrooms: 3 });
    const entered = Object.freeze({ bedrooms: 5, yearBuilt: 1990 });
    mergeFacts(synced, entered);
    expect(synced).toEqual({ bedrooms: 3 });
    expect(entered).toEqual({ bedrooms: 5, yearBuilt: 1990 });
  });
});

describe("describing facts for the header", () => {
  test("writes the known facts in reading order and leaves missing ones out", () => {
    const lines = describeFacts(mergeFacts({ bedrooms: 3, bathrooms: 2 }, { propertyType: "Townhouse", lotSizeSqft: 6500 }));
    expect(lines).toEqual([
      { key: "propertyType", text: "Townhouse", provenance: "entered" },
      { key: "bedrooms", text: "3 bd", provenance: "synced" },
      { key: "bathrooms", text: "2 ba", provenance: "synced" },
      { key: "lotSizeSqft", text: "Lot 6,500 sq ft", provenance: "entered" },
    ]);
  });

  test("words the sample property's facts exactly as the header always has", () => {
    const lines = describeFacts(mergeFacts({ propertyType: "Single-family home", bedrooms: 3, bathrooms: 2, yearBuilt: 1998 }, {}));
    expect(lines.map((line) => line.text)).toEqual(["Single-family home", "3 bd", "2 ba", "Built 1998"]);
  });

  test("returns nothing when nothing is known", () => {
    expect(describeFacts(mergeFacts({}, {}))).toEqual([]);
  });
});

describe("where the asking price came from", () => {
  test("is the user's entry when no flag is set", () => {
    expect(askingPriceProvenance({ isSampleData: false, isStartingPrice: false, isPriceFromValuation: false })).toEqual({ kind: "entered" });
  });

  test("is an estimate when it was filled in from the valuation", () => {
    expect(askingPriceProvenance({ isSampleData: false, isStartingPrice: false, isPriceFromValuation: true })).toEqual({ kind: "estimate", label: "Filled from valuation" });
  });

  test("is a figure while it is still the starting figure", () => {
    expect(askingPriceProvenance({ isSampleData: false, isStartingPrice: true, isPriceFromValuation: false })).toEqual({ kind: "assumption", label: "Starting figure" });
  });

  test("is a sample figure for the sample property whatever else is set", () => {
    expect(askingPriceProvenance({ isSampleData: true, isStartingPrice: true, isPriceFromValuation: true })).toEqual({ kind: "assumption", label: "Sample figure" });
  });
});

describe("where the living area came from", () => {
  test("is loaded when the figure in use is the one the update supplied", () => {
    expect(livingAreaProvenance({ isSampleData: false, isStartingArea: false, syncedSqft: 1850, usedSqft: 1850 })).toEqual({ kind: "synced" });
  });

  test("is the user's entry when it differs from the update or the update supplied none", () => {
    expect(livingAreaProvenance({ isSampleData: false, isStartingArea: false, syncedSqft: 1850, usedSqft: 2000 })).toEqual({ kind: "entered" });
    expect(livingAreaProvenance({ isSampleData: false, isStartingArea: false, syncedSqft: null, usedSqft: 2000 })).toEqual({ kind: "entered" });
  });

  test("has no tag for the sample property or while the size is not known", () => {
    expect(livingAreaProvenance({ isSampleData: true, isStartingArea: false, syncedSqft: null, usedSqft: 1900 })).toBeNull();
    expect(livingAreaProvenance({ isSampleData: false, isStartingArea: true, syncedSqft: null, usedSqft: 1900 })).toBeNull();
  });
});
