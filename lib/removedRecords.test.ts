import { describe, expect, test } from "vitest";
import { EMPTY_CLIENT, type Client } from "./clients";
import { EMPTY_LISTING, addListing, type Listing } from "./listings";
import { forgetRemoved, keepRemoved, readRemoved, removedKey, restoreClient, restoreListing } from "./removedRecords";

const NOW = new Date("2026-12-27T10:00:00Z");
const daysLater = (days: number) => new Date(NOW.getTime() + days * 86_400_000);
const client = (id: string, name: string, propertyIds: string[] = []): Client => ({ ...EMPTY_CLIENT, id, name, propertyIds, addedAt: NOW.toISOString() });
const listing = (id: string, propertyId: string): Listing => addListing([], { ...EMPTY_LISTING, propertyId, stage: "active" }, id, NOW)[0];

/** A browser that refuses a value longer than `room`. */
function fakeStore(room = Infinity) {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { if (value.length > room) throw new Error("full"); map.set(key, value); },
    removeItem: (key: string) => void map.delete(key),
  };
}

describe("removed records", () => {
  test("a copy is kept for 30 days in its own account, and is deleted after that", () => {
    const store = fakeStore();
    expect(keepRemoved(store, "ann", { kind: "client", data: client("one", "Rivera") }, NOW)).toBe(true);
    expect(keepRemoved(store, "ann", { kind: "listing", data: listing("two", "home-1") }, daysLater(20))).toBe(true);
    expect(readRemoved(store, "ann", daysLater(29)).map(({ kind, id }) => [kind, id])).toEqual([["listing", "two"], ["client", "one"]]);
    expect(readRemoved(store, "ben", daysLater(29))).toEqual([]);

    expect(readRemoved(store, "ann", daysLater(31)).map(({ id }) => id)).toEqual(["two"]);
    expect(store.map.get(removedKey("ann"))).not.toContain("Rivera");
    expect(forgetRemoved(store, "ann", "listing", "two", daysLater(31))).toBe(true);
    expect(store.map.size).toBe(0);
  });

  test("a full browser gives up its oldest copy, and says when even that is not enough", () => {
    const one = client("one", "Rivera");
    const measure = fakeStore();
    keepRemoved(measure, null, { kind: "client", data: one }, NOW);
    const store = fakeStore((measure.map.get(removedKey(null)) ?? "").length + 5);
    expect(keepRemoved(store, null, { kind: "client", data: one }, NOW)).toBe(true);
    expect(keepRemoved(store, null, { kind: "client", data: client("two", "Stone") }, NOW)).toBe(true);
    expect(readRemoved(store, null, NOW).map(({ id }) => id)).toEqual(["two"]);
    expect(keepRemoved(store, null, { kind: "client", data: { ...one, notes: "x".repeat(500) } }, NOW)).toBe(false);
  });

  test("a client comes back beside whoever has their name or property now", () => {
    const list = [client("new", "rivera", ["home-1"])];
    const result = restoreClient(list, client("one", "Rivera", ["home-1", "home-2"]));
    expect(result).toMatchObject({ list: [list[0], { id: "one", name: "Rivera (restored)", propertyIds: ["home-2"] }] });
    expect("note" in result && result.note).toContain("Rivera (restored)");
    expect(restoreClient(list, client("new", "Rivera"))).toHaveProperty("problem");
  });

  test("a listing does not come back while its property has another open one", () => {
    const old = listing("one", "home-1");
    expect(restoreListing([listing("two", "home-1")], old, "2026-12-27")).toEqual({ problem: "This property already has an open listing. Close or remove that one first." });
    expect(restoreListing([{ ...listing("two", "home-1"), stage: "closed" }], old, "2026-12-27")).toMatchObject({ list: [{ id: "two" }, { id: "one" }], note: null });
  });
});
