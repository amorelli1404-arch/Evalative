import { describe, expect, test } from "vitest";
import { MONTHLY_REPORTS_KEY } from "../personalSlots";
import { MAX_MONTHS_KEPT, monthOf, parseMonthlyReports, readMonthlyReports, removeHomeFromMonthlyReports, reportsOf, upsertMonthlyReport } from "./store";
import { blockedStore, home, memoryStore, monthReport } from "./testSupport";
import type { MonthlyReport } from "./types";

const DEC = new Date(2026, 11, 14, 12);
const update = (homes: ReturnType<typeof home>[], accountId: string | null = null, now = DEC) => ({ accountId, homes, isAccountComplete: true, now });
const stored = (reports: unknown) => memoryStore({ [MONTHLY_REPORTS_KEY]: JSON.stringify(reports) });

describe("reading what was stored", () => {
  test("anything unusable is dropped, and the rest kept", () => {
    const good = monthReport("2026-11", [home("local-1")]);

    expect(parseMonthlyReports(null)).toEqual([]);
    expect(parseMonthlyReports("{oops")).toEqual([]);
    expect(parseMonthlyReports('{"a":1}')).toEqual([]);
    expect(parseMonthlyReports(JSON.stringify([good, null, 4, { ...good, month: "2026-13" }, { ...good, month: "2026-10", homes: [] }, good]))).toEqual([good]);
  });

  test("a damaged figure reads as missing, not as a number", () => {
    const damaged = { ...monthReport("2026-11", []), homes: [{ ...home("local-1"), monthlyRent: "2000", equity: null, value: { amount: -5, basis: "entered" }, scenarios: [{ name: "x" }] }] };

    expect(parseMonthlyReports(JSON.stringify([damaged]))[0].homes[0]).toMatchObject({ monthlyRent: null, value: null, scenarios: [] });
  });

  test("a browser-kept home never carries an estimate, and a home without an id is refused", () => {
    const wrong = { ...home("local-1"), value: { amount: 300000, basis: "estimate", asOf: null } };
    const report = { ...monthReport("2026-11", []), homes: [wrong, { ...home("local-2"), id: "" }, { ...home("a"), status: "own" }] };

    const [parsed] = parseMonthlyReports(JSON.stringify([report]));

    expect(parsed.homes).toHaveLength(1);
    expect(parsed.homes[0].value).toBeNull();
  });

  test("blocked storage reads as none", () => {
    expect(readMonthlyReports(blockedStore)).toEqual([]);
  });
});

describe("upsertMonthlyReport", () => {
  test("an agency with many homes keeps them all, and nothing is saved again when nothing changed", () => {
    const homes = Array.from({ length: 250 }, (_, index) => home(`h${index}`));
    const read = parseMonthlyReports(JSON.stringify(upsertMonthlyReport([], update(homes))));

    expect(read[0].homes).toHaveLength(250);
    expect(upsertMonthlyReport(read, update(homes))).toBe(read);
  });

  test("replaces the current month and leaves the input untouched", () => {
    const before = [monthReport("2026-11", [home("a")]), monthReport("2026-12", [home("a")])];
    const copy = JSON.stringify(before);

    const after = upsertMonthlyReport(before, update([home("a", { monthlyRent: 2100 })]));

    expect(reportsOf(after, null).map((report) => [report.month, report.homes[0].monthlyRent])).toEqual([["2026-12", 2100], ["2026-11", 2000]]);
    expect(JSON.stringify(before)).toBe(copy);
  });

  test("a clock set back does not write into a closed month", () => {
    const reports = [monthReport("2027-01", [home("a")])];

    expect(upsertMonthlyReport(reports, update([home("a", { monthlyRent: 1 })]))).toBe(reports);
  });

  test("keeps the newest months of each account", () => {
    const months = Array.from({ length: MAX_MONTHS_KEPT }, (_, i) => monthOf(new Date(2024, 11 + i, 1)));
    const reports: MonthlyReport[] = [...months.map((month) => monthReport(month, [home("a")], "user_1")), monthReport("2020-01", [home("b")], "user_2")];

    const after = upsertMonthlyReport(reports, update([home("a")], "user_1"));

    expect(reportsOf(after, "user_1")).toHaveLength(MAX_MONTHS_KEPT);
    expect(reportsOf(after, "user_1")[0].month).toBe("2026-12");
    expect(after.some((report) => report.month === months[0])).toBe(false);
    expect(reportsOf(after, "user_2")).toHaveLength(1);
  });

  test("the month goes when its last home does", () => {
    expect(upsertMonthlyReport([monthReport("2026-12", [home("a")])], update([]))).toEqual([]);
  });

  test("advice worked out from an earlier value is not kept beside a new one", () => {
    const advised = home("a", { advice: { opportunities: [], nextStep: "Check the similar homes." } });
    const [report] = upsertMonthlyReport([monthReport("2026-12", [advised])], update([home("a", { value: { amount: 310000, basis: "estimate", asOf: "2026-12-13" } })]));

    expect(report.homes[0].advice).toBeNull();
  });
});

describe("removeHomeFromMonthlyReports", () => {
  test("removes the home from every month and account, and drops a month left empty", () => {
    const store = stored([monthReport("2026-10", [home("local-1")]), monthReport("2026-11", [home("local-1"), home("a")]), monthReport("2026-11", [home("local-1"), home("b")], "user_1")]);

    expect(removeHomeFromMonthlyReports(store, "local-1")).toBe(true);

    expect(readMonthlyReports(store).map((report) => report.homes.map((entry) => entry.id))).toEqual([["a"], ["b"]]);
  });

  test("does not write when there is nothing to remove, and says when it could not", () => {
    const store = stored([monthReport("2026-10", [home("a")])]);

    expect(removeHomeFromMonthlyReports(store, "local-9")).toBe(true);
    expect(store.writes).toBe(0);
    expect(removeHomeFromMonthlyReports(memoryStore(), "local-9")).toBe(true);
    expect(removeHomeFromMonthlyReports(store, "")).toBe(false);
    expect(removeHomeFromMonthlyReports(blockedStore, "a")).toBe(false);
  });
});
