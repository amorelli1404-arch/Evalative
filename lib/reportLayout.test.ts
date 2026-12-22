import { describe, expect, test } from "vitest";
import { REPORT_OWN_TAG, REPORT_DEMO_TAG, REPORT_SECTION_ORDER, REPORT_SECTION_TITLES, type ReportDocument, type ReportSection } from "./reportDocument";
import { reportLayoutKey } from "./propertySlots";
import {
  EMPTY_REPORT_LAYOUT,
  LOCKED_SECTIONS,
  SECTION_NOTE_MAX_LENGTH,
  coverFigures,
  isLockedSection,
  omittedLine,
  parseReportLayout,
  readReportLayout,
  sectionNote,
  visibleSections,
  withSectionHidden,
  withSectionNote,
  writeReportLayout,
} from "./reportLayout";

function reportSection(id: ReportSection["id"], demoTag: string | null): ReportSection {
  const rows = id === "valuation" ? [{ label: "Estimated value", value: "$440,000" }, { label: "Asking price", value: "$425,000" }] : id === "verdict" ? [{ label: "Verdict", value: "Hold" }] : [];
  return { id, number: REPORT_SECTION_ORDER.indexOf(id) + 1, title: REPORT_SECTION_TITLES[id], demoTag, startsNewPage: false, rows, chart: null, tables: [], lists: [], notes: [] };
}

function report(over: Partial<ReportDocument> = {}, demoTag: string | null = null): ReportDocument {
  return { title: "Report", fileName: "report", generatedOn: "Dec 21, 2026", isDemo: false, banner: null, disclaimer: "Estimate only.", sections: REPORT_SECTION_ORDER.map((id) => reportSection(id, demoTag)), ...over };
}

function memoryStore(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
}

describe("parseReportLayout", () => {
  test("starts with every part printed, no notes and no kitchen plan", () => {
    expect(parseReportLayout(null)).toEqual({ hidden: [], sectionNotes: {}, includeKitchen: false });
  });

  test.each(["{oops", "[]", "7", "null", '"text"', '{"hidden":"market","sectionNotes":[1],"includeKitchen":"yes"}'])("reads %s as an untouched layout", (raw) => {
    expect(parseReportLayout(raw)).toEqual(EMPTY_REPORT_LAYOUT);
  });

  test("never hides a locked part, even when stored data says so", () => {
    const layout = parseReportLayout(JSON.stringify({ hidden: [...LOCKED_SECTIONS, "market"] }));

    expect(layout.hidden).toEqual(["market"]);
  });

  test("drops unknown and repeated ids, and notes that are not text", () => {
    const layout = parseReportLayout(JSON.stringify({ hidden: ["risk", "horoscope", "risk", 4, "market"], sectionNotes: { risk: "Checked with my lender.", horoscope: "x", market: 4, rental: "  " } }));

    expect(layout.hidden).toEqual(["market", "risk"]);
    expect(layout.sectionNotes).toEqual({ risk: "Checked with my lender." });
  });

  test("cuts a stored note to the length the form allows", () => {
    const layout = parseReportLayout(JSON.stringify({ sectionNotes: { risk: "a".repeat(SECTION_NOTE_MAX_LENGTH + 50) } }));

    expect(layout.sectionNotes.risk).toHaveLength(SECTION_NOTE_MAX_LENGTH);
  });
});

describe("changing the layout", () => {
  test("hides and shows a part without changing the layout it was given", () => {
    const hidden = withSectionHidden(EMPTY_REPORT_LAYOUT, "market", true);

    expect(hidden.hidden).toEqual(["market"]);
    expect(EMPTY_REPORT_LAYOUT.hidden).toEqual([]);
    expect(withSectionHidden(hidden, "market", false).hidden).toEqual([]);
  });

  test.each(LOCKED_SECTIONS.map((id) => [id]))("refuses to hide %s", (id) => {
    expect(isLockedSection(id)).toBe(true);
    expect(withSectionHidden(EMPTY_REPORT_LAYOUT, id, true).hidden).toEqual([]);
  });

  test("keeps a note as typed, prints it trimmed, and drops it when cleared", () => {
    const typed = withSectionNote(EMPTY_REPORT_LAYOUT, "risk", "Roof is new ");

    expect(typed.sectionNotes.risk).toBe("Roof is new ");
    expect(sectionNote(typed, "risk")).toBe("Roof is new");
    expect(withSectionNote(typed, "risk", "").sectionNotes).toEqual({});
    expect(sectionNote(EMPTY_REPORT_LAYOUT, "risk")).toBeNull();
  });
});

describe("visibleSections and omittedLine", () => {
  test("leaves the report itself and its cover figures untouched", () => {
    const original = report();
    const before = JSON.stringify(original);
    const layout = withSectionHidden(withSectionHidden(EMPTY_REPORT_LAYOUT, "valuation", true), "verdict", true);

    const shown = visibleSections(original, layout);

    expect(shown).toHaveLength(12);
    expect(shown.map((section) => section.id)).not.toContain("valuation");
    expect(JSON.stringify(original)).toBe(before);
    expect(coverFigures(original)).toEqual([
      { label: "Estimated value", value: "$440,000" },
      { label: "Asking price", value: "$425,000" },
      { label: "Verdict", value: "Hold" },
    ]);
  });

  test("keeps the original numbers, so references between parts stay true", () => {
    const shown = visibleSections(report(), withSectionHidden(EMPTY_REPORT_LAYOUT, "comparables", true));

    expect(shown.map((section) => section.number)).toEqual([1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  });

  test("prints a locked part whatever the layout holds", () => {
    const shown = visibleSections(report(), { hidden: [...REPORT_SECTION_ORDER], sectionNotes: {}, includeKitchen: false });

    expect(shown.map((section) => section.id)).toEqual(["overview", "confidence", "sources"]);
  });

  test("names every part left out, and says nothing when none is", () => {
    const layout = withSectionHidden(withSectionHidden(EMPTY_REPORT_LAYOUT, "market", true), "comparables", true);

    expect(omittedLine(layout)).toBe("Left out by the person who prepared this report: part 4 (Comparable evidence), part 8 (Local market conditions).");
    expect(omittedLine(EMPTY_REPORT_LAYOUT)).toBeNull();
    expect(omittedLine({ ...EMPTY_REPORT_LAYOUT, hidden: ["overview"] })).toBeNull();
  });
});

describe("coverFigures", () => {
  test("says the estimate rests on sample comparables for a home kept in this browser", () => {
    expect(coverFigures(report({ isDemo: true }, REPORT_OWN_TAG))[0].label).toBe("Estimated value (sample comparables)");
  });

  test("keeps the plain label for the sample and for a synced home", () => {
    expect(coverFigures(report({ isDemo: true }, REPORT_DEMO_TAG))[0].label).toBe("Estimated value");
    expect(coverFigures(report())[0].label).toBe("Estimated value");
  });
});

describe("keeping the layout", () => {
  test("is kept per home, the sample included", () => {
    const store = memoryStore();
    const layout = withSectionHidden(EMPTY_REPORT_LAYOUT, "market", true);

    expect(writeReportLayout(store, "a", layout)).toBe(true);

    expect(store.getItem(reportLayoutKey("a"))).not.toBeNull();
    expect(readReportLayout(store, "a")).toEqual(layout);
    expect(readReportLayout(store, "b")).toEqual(EMPTY_REPORT_LAYOUT);
    expect(readReportLayout(store, null)).toEqual(EMPTY_REPORT_LAYOUT);
  });

  test("copes with a browser that blocks storage", () => {
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };

    expect(readReportLayout(blocked, "a")).toEqual(EMPTY_REPORT_LAYOUT);
    expect(writeReportLayout(blocked, "a", EMPTY_REPORT_LAYOUT)).toBe(false);
  });
});
