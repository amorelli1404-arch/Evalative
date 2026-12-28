import { describe, expect, test } from "vitest";
import { propertyReportVersionsKey } from "./propertySlots";
import { EMPTY_REPORT_LAYOUT, withSectionHidden } from "./reportLayout";
import type { PersonalisedReport } from "./reportPersonalisation";
import { MAX_PROPERTY_REPORTS, listPropertyReports, savePropertyReport, versionFileName, type PropertyReportEntry } from "./reportVersions";

const NOW = new Date("2026-12-21T15:00:00.000Z");

const REPORT: PersonalisedReport = {
  title: "Evalative report - 12 Main St.",
  fileName: "evalative-report-12-main-st-2026-12-21",
  generatedOn: "Dec 21, 2026",
  isDemo: false,
  banner: null,
  disclaimer: "Estimate only.",
  sections: [
    { id: "overview", number: 1, title: "Property overview", demoTag: null, startsNewPage: false, rows: [{ label: "Property", value: "12 Main St.", note: "Entered by you." }], chart: null, tables: [], lists: [], notes: ["A note."] },
    {
      id: "valuation", number: 2, title: "Estimated valuation", demoTag: null, startsNewPage: false,
      rows: [{ label: "Estimated value", value: "$440,000" }],
      chart: { estimate: { value: 440000, text: "Estimate $440,000" }, asking: { value: 425000, text: "Asking $425,000" }, range: { low: 420000, high: 460000, text: "Range" }, description: "Chart" },
      tables: [{ caption: "Listings", columns: ["Address", "Price"], rows: [["1 A St", "$418,000"]] }],
      lists: [{ title: "Limits", items: ["One"] }],
      notes: [],
    },
  ],
  personalisation: { preparedBy: ["Jo Reyes", "https://example.com"], website: "https://example.com", notes: ["Roof is new."] },
};
/** What copies saved before the kitchen plan was dropped can hold. */
const KITCHEN = { scope: "Partial renovation", items: ["Quartz countertop"], low: "$10,000", expected: "$15,000", high: "$20,000", weeks: "3 to 6 weeks", notes: ["National prices."], priceTag: "National provisional prices" };
const ENTRY: PropertyReportEntry = { report: REPORT, layout: withSectionHidden(EMPTY_REPORT_LAYOUT, "market", true) };

function memoryStore() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
}

/** A store holding one good version and whatever `change` makes of a second. */
function withDamaged(change: (saved: any) => unknown) {
  const store = memoryStore();
  const saved = savePropertyReport(store, "a", ENTRY, NOW);
  const damaged = change(JSON.parse(JSON.stringify({ ...saved, version: 2 })));
  store.setItem(propertyReportVersionsKey("a"), JSON.stringify([saved, damaged]));
  return store;
}

describe("savePropertyReport", () => {
  test("gives back exactly what was saved", () => {
    const store = memoryStore();

    const saved = savePropertyReport(store, "a", ENTRY, NOW);

    expect(saved).toEqual({ version: 1, savedAt: NOW.toISOString(), ...ENTRY });
    expect(listPropertyReports(store, "a")).toEqual([saved]);
  });

  test("keeps the newest five and goes on counting", () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_PROPERTY_REPORTS + 2; i += 1) savePropertyReport(store, "a", ENTRY, NOW);

    expect(listPropertyReports(store, "a").map((saved) => saved.version)).toEqual([7, 6, 5, 4, 3]);
    expect(savePropertyReport(store, "a", ENTRY, NOW)?.version).toBe(8);
  });

  test("keeps two homes apart", () => {
    const store = memoryStore();
    savePropertyReport(store, "a", ENTRY, NOW);

    expect(listPropertyReports(store, "b")).toEqual([]);
    expect(savePropertyReport(store, "b", ENTRY, NOW)?.version).toBe(1);
  });

  test("returns null when the browser refuses, and for no home at all", () => {
    const full = { getItem: () => null, setItem: () => { throw new Error("quota"); } };

    expect(savePropertyReport(full, "a", ENTRY, NOW)).toBeNull();
    expect(savePropertyReport(memoryStore(), "", ENTRY, NOW)).toBeNull();
  });
});

describe("listPropertyReports", () => {
  test("is empty when nothing readable is stored", () => {
    const store = memoryStore();
    store.setItem(propertyReportVersionsKey("a"), "{oops");

    expect(listPropertyReports(store, "a")).toEqual([]);
    expect(listPropertyReports({ ...store, getItem: () => { throw new Error("blocked"); } }, "a")).toEqual([]);
  });

  test.each<[string, (saved: any) => unknown]>([
    ["null", () => null],
    ["no version number", (saved) => ({ ...saved, version: "2" })],
    ["an unreadable date", (saved) => ({ ...saved, savedAt: "yesterday" })],
    ["no parts", (saved) => ({ ...saved, report: { ...saved.report, sections: [] } })],
    ["a first part that is not the overview", (saved) => ({ ...saved, report: { ...saved.report, sections: [saved.report.sections[1]] } })],
    ["rows that are not a list", (saved) => ({ ...saved, report: { ...saved.report, sections: [{ ...saved.report.sections[0], rows: "x" }] } })],
    ["notes that are not text", (saved) => ({ ...saved, report: { ...saved.report, sections: [{ ...saved.report.sections[0], notes: [{}] }] } })],
    ["a table without rows", (saved) => ({ ...saved, report: { ...saved.report, sections: [{ ...saved.report.sections[0], tables: [{ caption: "x", columns: [] }] }] } })],
    ["a list without items", (saved) => ({ ...saved, report: { ...saved.report, sections: [{ ...saved.report.sections[0], lists: [{ title: "x" }] }] } })],
    ["no details", (saved) => ({ ...saved, report: { ...saved.report, personalisation: undefined } })],
  ])("drops an entry with %s and keeps the good one", (_, change) => {
    expect(listPropertyReports(withDamaged(change), "a").map((saved) => saved.version)).toEqual([1]);
  });

  test.each([["a kitchen plan", KITCHEN], ["a damaged kitchen plan", { scope: "x" }]])("opens a copy that holds %s, and leaves it stored", (_, kitchen) => {
    const store = withDamaged((saved) => ({ ...saved, kitchen }));

    savePropertyReport(store, "a", ENTRY, NOW);

    const second = listPropertyReports(store, "a").find((saved) => saved.version === 2);
    expect(second).toMatchObject({ report: REPORT, kitchen });
  });

  test("never lets a stored layout hide a locked part", () => {
    const store = withDamaged((saved) => ({ ...saved, layout: { hidden: ["confidence", "market"] } }));

    expect(listPropertyReports(store, "a")[0].layout).toEqual({ hidden: ["market"], sectionNotes: {} });
  });

  test("never links an address that is not an ordinary web address", () => {
    const store = withDamaged((saved) => ({ ...saved, report: { ...saved.report, personalisation: { ...saved.report.personalisation, website: "javascript:alert(1)" } } }));

    expect(listPropertyReports(store, "a")[0].report.personalisation.website).toBeNull();
  });
});

test("a printed version is named after its number", () => {
  const saved = savePropertyReport(memoryStore(), "a", ENTRY, NOW);

  expect(saved && versionFileName(saved)).toBe("evalative-report-12-main-st-2026-12-21-version-1");
});
