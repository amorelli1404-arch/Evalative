import { describe, expect, test } from "vitest";
import type { UpdateEntry } from "./intelligenceFeed";
import { VISIT_GAP_MS, continueVisit, countNewSince, homeIntro, homeVisitKey, parseVisit, recordVisitNow } from "./homeIntro";

const NOW = new Date("2026-12-22T09:00:00Z");
const BASE = { records: [], isAccountUnavailable: false, newCount: 0, previousAt: null };
const LAST_WEEK = "2026-12-15T12:00:00.000Z";

const entry = (kind: string, asOf: string | null): UpdateEntry =>
  (kind === "notification" ? { type: "notification", key: kind, asOf, notification: {} } : { type: "feed", key: kind, asOf, item: { kind } }) as unknown as UpdateEntry;

describe("homeIntro", () => {
  test("says what is there: none, one by name, or how many", () => {
    expect(homeIntro(BASE)).toContain("Add your first property");
    expect(homeIntro({ ...BASE, records: [{ title: "12 Oak St" }] })).toBe("You have one property here, 12 Oak St.");
    expect(homeIntro({ ...BASE, records: [{ title: "a" }, { title: "b" }] })).toBe("You have 2 properties here.");
  });

  test("mentions changes only when there are some and an earlier visit to count from", () => {
    const records = [{ title: "a" }, { title: "b" }];
    expect(homeIntro({ ...BASE, records, newCount: 1, previousAt: LAST_WEEK })).toBe("You have 2 properties here, with 1 change recorded since your last visit on Dec 15, 2026.");
    expect(homeIntro({ ...BASE, records, newCount: 3, previousAt: null })).toBe("You have 2 properties here.");
    expect(homeIntro({ ...BASE, records, newCount: 0, previousAt: LAST_WEEK })).toBe("You have 2 properties here.");
  });

  test("never reads an account that failed to load as an empty one", () => {
    expect(homeIntro({ ...BASE, isAccountUnavailable: true })).toContain("could not be loaded");
    expect(homeIntro({ ...BASE, isAccountUnavailable: true, records: [{ title: "a" }] })).toContain("Only the properties kept in this browser");
  });
});

describe("countNewSince", () => {
  test("counts dated changes after the visit, not saved work or undated items", () => {
    const entries = [entry("value", "2026-12-20"), entry("notification", "2026-12-21"), entry("rent", "2026-12-01"), entry("market", null), entry("scenario", "2026-12-21"), entry("report", "2026-12-21")];
    expect(countNewSince(entries, LAST_WEEK)).toBe(2);
    expect(countNewSince(entries, null)).toBe(0);
    expect(countNewSince([entry("value", "soon")], LAST_WEEK)).toBe(0);
  });
});

describe("visits", () => {
  test("a quick return is the same visit; a later one remembers the last", () => {
    const first = continueVisit(null, NOW);
    expect(first).toEqual({ previousAt: null, lastSeenAt: NOW.toISOString() });
    const soon = continueVisit(first, new Date(NOW.getTime() + VISIT_GAP_MS));
    expect(soon.previousAt).toBeNull();
    expect(continueVisit(soon, new Date(NOW.getTime() + VISIT_GAP_MS * 3)).previousAt).toBe(soon.lastSeenAt);
  });

  test("damaged and blocked storage give no earlier visit", () => {
    expect(parseVisit("{")).toBeNull();
    expect(parseVisit('{"lastSeenAt":"soon"}')).toBeNull();
    expect(parseVisit(`{"lastSeenAt":"${LAST_WEEK}","previousAt":7}`)).toEqual({ previousAt: null, lastSeenAt: LAST_WEEK });
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => undefined };
    expect(recordVisitNow(blocked, null, NOW).previousAt).toBeNull();
  });

  test("each account has its own", () => {
    const data = new Map<string, string>([[homeVisitKey("user_a"), JSON.stringify({ previousAt: null, lastSeenAt: LAST_WEEK })]]);
    const store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
    expect(recordVisitNow(store, "user_a", NOW).previousAt).toBe(LAST_WEEK);
    expect(recordVisitNow(store, "user_b", NOW).previousAt).toBeNull();
  });
});
