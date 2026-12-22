import { describe, expect, test } from "vitest";
import { reportVersionsKey } from "./contractorReport";
import { EMPTY_REPORT_LAYOUT } from "./reportLayout";
import type { PersonalisedReport } from "./reportPersonalisation";
import { savePropertyReport } from "./reportVersions";
import { listSavedReports, reportView } from "./savedReports";

const HOMES = [{ id: "local-1", title: "12 Oak St" }, { id: "acc-1", title: "9 Elm Ave" }];

function saved(version: number, savedAt: string, title: unknown = "Kitchen renovation") {
  return { version, savedAt, report: { kind: "kitchen", title, packages: [], reference: {}, cost: {} } };
}

function store(slots: [string | null, unknown[]][]) {
  const values = new Map(slots.map(([id, versions]) => [reportVersionsKey(id), JSON.stringify(versions)]));
  return { getItem: (key: string) => values.get(key) ?? null, setItem: () => undefined };
}

describe("listSavedReports", () => {
  test("lists reports of browser-kept homes, account homes and no home, newest first", () => {
    const reports = listSavedReports(
      store([[null, [saved(1, "2026-03-01T00:00:00Z")]], ["local-1", [saved(1, "2026-05-01T00:00:00Z"), saved(2, "2026-06-01T00:00:00Z")]], ["acc-1", [saved(4, "2026-04-01T00:00:00Z")]]]),
      HOMES,
    );

    expect(reports.map((report) => [report.propertyId, report.propertyTitle, report.version])).toEqual([
      ["local-1", "12 Oak St", 2], ["local-1", "12 Oak St", 1], ["acc-1", "9 Elm Ave", 4], [null, null, 1],
    ]);
    expect(reports.every((report) => report.kind === "contractor")).toBe(true);
  });

  test("lists each report once, under its own key, when a home is given twice", () => {
    const reports = listSavedReports(store([["local-1", [saved(1, "2026-05-01T00:00:00Z")]], ["acc-1", [saved(1, "2026-05-01T00:00:00Z")]]]), [...HOMES, HOMES[0]]);

    expect(reports).toHaveLength(2);
    expect(new Set(reports.map((report) => report.key)).size).toBe(2);
  });

  test("names a report whose stored title is missing", () => {
    const [first, second] = listSavedReports(store([[null, [saved(1, "2026-05-01T00:00:00Z", 7), saved(2, "2026-06-01T00:00:00Z", "  ")]]]), []);

    expect([first.title, second.title]).toEqual(["Contractor report", "Contractor report"]);
  });

  test("orders by time, not by how the date is written", () => {
    const reports = listSavedReports(store([["local-1", [saved(1, "2026-06-01T02:00:00+05:00")]], ["acc-1", [saved(1, "2026-05-31T23:00:00Z")]]]), HOMES);

    expect(reports.map((report) => report.propertyId)).toEqual(["acc-1", "local-1"]);
  });

  test("is empty when the browser blocks storage", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => undefined };

    expect(listSavedReports(blocked, HOMES)).toEqual([]);
  });
});

test("lists property reports beside contractor reports of the same home, under different keys", () => {
  const values = new Map([[reportVersionsKey("local-1"), JSON.stringify([saved(1, "2026-05-01T00:00:00Z")])]]);
  const kept = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
  const report: PersonalisedReport = { title: "Report on 12 Oak St", fileName: "r", generatedOn: "Jun 1, 2026", isDemo: false, banner: null, disclaimer: "Estimate only.", sections: [{ id: "overview", number: 1, title: "Property overview", demoTag: null, startsNewPage: false, rows: [], chart: null, tables: [], lists: [], notes: [] }], personalisation: { preparedBy: [], website: null, notes: [] } };
  expect(savePropertyReport(kept, "local-1", { report, layout: EMPTY_REPORT_LAYOUT, kitchen: null }, new Date("2026-06-01T00:00:00Z"))).not.toBeNull();

  const reports = listSavedReports(kept, HOMES);

  expect(reports.map((entry) => [entry.kind, entry.title, entry.version])).toEqual([["property", "Report on 12 Oak St", 1], ["contractor", "Kitchen renovation", 1]]);
  expect(new Set(reports.map((entry) => entry.key)).size).toBe(2);
});

test("each kind of report opens in the view that holds it", () => {
  expect(reportView("contractor")).toBe("kitchen");
  expect(reportView("property")).toBe("export");
});
