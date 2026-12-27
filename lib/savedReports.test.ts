import { describe, expect, test } from "vitest";
import { propertyReportVersionsKey } from "./propertySlots";
import { EMPTY_REPORT_LAYOUT } from "./reportLayout";
import type { PersonalisedReport } from "./reportPersonalisation";
import { listSavedReports, reportView } from "./savedReports";

const PROPERTIES = [{ id: "local-1", title: "12 Oak St" }, { id: "acc-1", title: "9 Elm Ave" }];

const REPORT: PersonalisedReport = { title: "Report on 12 Oak St", fileName: "r", generatedOn: "Jun 1, 2026", isDemo: false, banner: null, disclaimer: "Estimate only.", sections: [{ id: "overview", number: 1, title: "Property overview", demoTag: null, startsNewPage: false, rows: [], chart: null, tables: [], lists: [], notes: [] }], personalisation: { preparedBy: [], website: null, notes: [] } };

function saved(version: number, savedAt: string, title = REPORT.title) {
  return { version, savedAt, report: { ...REPORT, title }, layout: EMPTY_REPORT_LAYOUT };
}

function store(slots: [string, unknown[]][]) {
  const values = new Map(slots.map(([id, versions]) => [propertyReportVersionsKey(id), JSON.stringify(versions)]));
  return { getItem: (key: string) => values.get(key) ?? null };
}

describe("listSavedReports", () => {
  test("lists the reports of every property, newest first", () => {
    const reports = listSavedReports(store([["local-1", [saved(1, "2026-05-01T00:00:00Z"), saved(2, "2026-06-01T00:00:00Z")]], ["acc-1", [saved(4, "2026-04-01T00:00:00Z")]]]), PROPERTIES);

    expect(reports.map((report) => [report.propertyId, report.propertyTitle, report.version])).toEqual([["local-1", "12 Oak St", 2], ["local-1", "12 Oak St", 1], ["acc-1", "9 Elm Ave", 4]]);
    expect(reports.every((report) => report.kind === "property")).toBe(true);
  });

  test("lists each report once, under its own key, when a property is given twice", () => {
    const reports = listSavedReports(store([["local-1", [saved(1, "2026-05-01T00:00:00Z")]], ["acc-1", [saved(1, "2026-05-01T00:00:00Z")]]]), [...PROPERTIES, PROPERTIES[0]]);

    expect(reports).toHaveLength(2);
    expect(new Set(reports.map((report) => report.key)).size).toBe(2);
  });

  test("names a report whose stored title is empty", () => {
    const [first] = listSavedReports(store([["acc-1", [saved(1, "2026-05-01T00:00:00Z", "  ")]]]), PROPERTIES);

    expect(first.title).toBe("Property report");
  });

  test("orders by time, not by how the date is written", () => {
    const reports = listSavedReports(store([["local-1", [saved(1, "2026-06-01T02:00:00+05:00")]], ["acc-1", [saved(1, "2026-05-31T23:00:00Z")]]]), PROPERTIES);

    expect(reports.map((report) => report.propertyId)).toEqual(["acc-1", "local-1"]);
  });

  test("is empty when the browser blocks storage", () => {
    expect(listSavedReports({ getItem: () => { throw new Error("blocked"); } }, PROPERTIES)).toEqual([]);
  });
});

test("a property report opens in the view that holds its versions", () => {
  expect(reportView("property")).toBe("export");
});
