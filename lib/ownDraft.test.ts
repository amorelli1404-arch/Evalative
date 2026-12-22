import { describe, expect, test } from "vitest";
import type { LocalProperty } from "./localPortfolio";
import { clearOwnDraft, ownDraftKey, readOwnDraft, withMemoryFallback, writeOwnDraft, type DraftStore } from "./ownDraft";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";

const home = (id: string, savedAt = "2026-12-21T20:00:00.000Z"): LocalProperty => ({ id, name: id, location: "", assumptions: { ...DEFAULT_ASSUMPTIONS }, savedAt });
const A = home("local-a");
const EDITED = { ...DEFAULT_ASSUMPTIONS, monthlyRent: 3210 };

function memory(): DraftStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); },
    removeItem: (key) => { data.delete(key); },
  };
}

const refuse = (): never => {
  throw new Error("blocked");
};

describe("unsaved changes to a browser-kept property", () => {
  test("come back for the same property and no other", () => {
    const store = memory();

    expect(writeOwnDraft(store, A, EDITED)).toBe(true);

    expect(readOwnDraft(store, A)).toEqual(EDITED);
    expect(readOwnDraft(store, home("local-b"))).toBeNull();
  });

  test("are ignored once the property has been saved again", () => {
    const store = memory();
    writeOwnDraft(store, A, EDITED);

    expect(readOwnDraft(store, home("local-a", "2026-12-22T09:00:00.000Z"))).toBeNull();
  });

  test("are removed when the figures equal the saved ones", () => {
    const store = memory();
    writeOwnDraft(store, A, EDITED);

    expect(writeOwnDraft(store, A, { ...A.assumptions })).toBe(true);

    expect(store.data.size).toBe(0);
  });

  test("are held inside the allowed range and dropped when damaged", () => {
    const store = memory();
    writeOwnDraft(store, A, { ...EDITED, interestRatePercent: 90 });

    expect(readOwnDraft(store, A, { limits: { interestRatePercent: { min: 0, max: 30 } } })?.interestRatePercent).toBe(30);
    ["{oops", "[]", "null", JSON.stringify({ basedOnSavedAt: A.savedAt, assumptions: 7 })].forEach((raw) => {
      store.setItem(ownDraftKey(A.id), raw);
      expect(readOwnDraft(store, A)).toBeNull();
    });
  });

  test("can be cleared", () => {
    const store = memory();
    writeOwnDraft(store, A, EDITED);

    expect(clearOwnDraft(store, A.id)).toBe(true);

    expect(readOwnDraft(store, A)).toBeNull();
  });

  test("blocked storage returns null or false and never throws", () => {
    const blocked: DraftStore = { getItem: refuse, setItem: refuse, removeItem: refuse };

    expect(readOwnDraft(blocked, A)).toBeNull();
    expect(writeOwnDraft(blocked, A, EDITED)).toBe(false);
    expect(clearOwnDraft(blocked, A.id)).toBe(false);
  });
});

describe("withMemoryFallback", () => {
  test("keeps a refused draft for this visit, ahead of an older stored one", () => {
    const store = memory();
    writeOwnDraft(store, A, { ...EDITED, monthlyRent: 1 });
    const fallback = withMemoryFallback({ ...store, setItem: refuse });

    expect(writeOwnDraft(fallback, A, EDITED)).toBe(true);
    expect(readOwnDraft(fallback, A)).toEqual(EDITED);

    clearOwnDraft(fallback, A.id);
    expect(readOwnDraft(fallback, A)).toBeNull();
  });

  test("uses the browser's storage while it works", () => {
    const store = memory();

    writeOwnDraft(withMemoryFallback(store), A, EDITED);

    expect(readOwnDraft(store, A)).toEqual(EDITED);
  });
});
