import { describe, expect, test } from "vitest";
import { compareMonthlyReports } from "./compare";
import { SECTION_TITLES, buildMonthlyDocument, type MonthlyDocument } from "./document";
import { tasksBeforeSending } from "./sections";
import { home, monthReport } from "./testSupport";
import type { HomeSnapshot } from "./types";

const changesOf = (before: HomeSnapshot, after: HomeSnapshot) => compareMonthlyReports(monthReport("2026-11", [before]), monthReport("2026-12", [after]));
const entered = (amount: number) => ({ amount, basis: "entered", asOf: null });
const estimate = (amount: number) => ({ amount, basis: "estimate", asOf: "2026-12-10" });
const documentOf = (homes: HomeSnapshot[], previous: HomeSnapshot[] | null = null, isCurrentMonth = true) =>
  buildMonthlyDocument({ report: monthReport("2026-12", homes), previous: previous && monthReport("2026-11", previous), clientName: "Dana", preparedBy: ["Sam Lee, Lee Realty"], isCurrentMonth });
const section = (doc: MonthlyDocument, title: (typeof SECTION_TITLES)[number]) => doc.sections[SECTION_TITLES.indexOf(title)];

describe("compareMonthlyReports", () => {
  test("an edited price is somebody's change, never a market movement", () => {
    const { changes } = changesOf(home("local-1"), home("local-1", { value: entered(320000), equity: 64000 }));

    expect(changes.map((change) => change.text)).toEqual(["The entered price was changed from $300,000 to $320,000.", "Equity on the entered figures went from $60,000 to $64,000."]);
  });

  test("an estimate's move gives the amount, the share and both figures", () => {
    const { changes } = changesOf(home("a"), home("a", { value: estimate(306000), monthlyRent: 1900 }));

    expect(changes.map((change) => change.text)).toEqual([
      "The estimated value is up $6,000 (+2.0%), from $300,000 to $306,000.",
      "The rent estimate is down $100 (−5.0%), from $2,000 a month to $1,900 a month.",
    ]);
  });

  test("an estimate and an entered price are not compared", () => {
    const before = { ...home("a"), value: { amount: 250000, basis: "entered" as const, asOf: null } };

    const comparison = changesOf(before, home("a", { equity: 90000 }));

    expect(comparison.changes).toEqual([]);
    expect(comparison.notCompared[0]).toContain("not compared");
    expect(comparison.isUnchanged).toBe(false);
  });

  test("a figure that appears or goes is said as such, not as a move from zero", () => {
    const texts = changesOf(home("local-1", { value: null, monthlyRent: null }), home("local-1", { monthlyCashFlow: null })).changes.map((change) => change.text);

    expect(texts).toEqual(["A price was entered: $300,000.", "A rent was entered: $2,000 a month.", "Cash flow on the entered figures can no longer be worked out."]);
  });

  test("less than a dollar is no change", () => {
    expect(changesOf(home("a"), home("a", { equity: 60000.3 })).isUnchanged).toBe(true);
  });
});

describe("buildMonthlyDocument", () => {
  test("has the ten sections in order, for the client, under the month's name", () => {
    const doc = documentOf([home("a")]);

    expect(doc.sections.map((entry) => entry.title)).toEqual([...SECTION_TITLES]);
    expect(doc.sections[9].number).toBe("10");
    expect(doc).toMatchObject({ monthName: "December 2026", preparedFor: "Dana", preparedBy: ["Sam Lee, Lee Realty"], fileName: "Client update Dana December 2026" });
    expect(doc.preparation).toContain("Figures as recorded on Dec 14, 2026");
  });

  test("never adds an estimate to an entered price", () => {
    expect(documentOf([home("a"), home("b"), home("local-1")]).figures).toEqual([
      { label: "Properties", value: "3" }, { label: "Estimated values, total", value: "$600,000" }, { label: "Entered price", value: "$300,000" },
    ]);
  });

  test("says where each value comes from", () => {
    const rows = section(documentOf([home("a"), home("local-1"), home("local-2", { value: null, startingFigures: ["price"] })]), "Latest value").tables[0].rows;

    expect(rows.map((row) => row.slice(1))).toEqual([
      ["$300,000", "Computer estimate, as of Dec 10, 2026"], ["$300,000", "Entered price"], ["Not entered", "No price entered yet"],
    ]);
  });

  test("says plainly that nothing changed, or that there is nothing to compare with", () => {
    expect(section(documentOf([home("a")], [home("a")]), "Changes since the previous update").lines).toEqual(["Nothing changed. Value, rent, equity and cash flow are the same as in the November 2026 update."]);
    expect(section(documentOf([home("a")]), "Changes since the previous update").lines).toEqual(["There is no earlier update to compare this one with."]);
  });

  test("names properties that joined or left between the two months", () => {
    const { lines } = section(documentOf([home("a"), home("b")], [home("a"), home("c")]), "Changes since the previous update");

    expect(lines.join(" ")).toMatch(/not the earlier one: b St\. .*not this one: c St\./);
  });

  test("a section without data is one line, with no table", () => {
    const doc = documentOf([home("local-1")]);

    (["Comparable listings", "Local market", "Rental market", "Renovation and saved scenarios", "Opportunities"] as const).forEach((title) => {
      expect(section(doc, title)).toMatchObject({ lines: [expect.any(String)], tables: [], lists: [] });
    });
  });

  test("market parts carry their source and date", () => {
    const full = home("a", {
      comparables: { source: "RentCast valuation response", asOf: "2026-12-10", total: 8, rows: [{ address: "1 Comp St", askingPrice: null, sqft: 1500, distanceMiles: 0.2 }] },
      market: { zipCode: "78704", month: "2026-11-01", medianAskingPrice: 728000, medianAskingPriceYearChange: -8.89, medianDaysOnMarket: 88, homesForSale: null, isSmallSample: true, source: "Market data: Realtor.com Economic Research" },
      rental: { estimate: { monthlyRent: 2150, asOf: "2026-12-05" }, listings: null, source: "RentCast" },
      mortgageRate: { percent: 6.21, weekEnding: "2026-12-17", source: "Source: Freddie Mac" },
    });
    const doc = documentOf([full, home("b")]);

    expect(section(doc, "Comparable listings").tables[0].rows[0]).toEqual(["1 Comp St", "Not reported", "1,500 sq ft", "0.2 mi"]);
    expect(section(doc, "Comparable listings").notes[0]).toContain("1 of 8 listings, nearest first. Source: RentCast valuation response, as of Dec 10, 2026.");
    expect(section(doc, "Local market").notes[0]).toBe("78704: figures for November 2026. Few properties were listed, so read them with care. Market data: Realtor.com Economic Research.");
    expect(section(doc, "Rental market").lists[0].items).toEqual([{ text: "Rent estimate: $2,150 a month, as of Dec 5, 2026.", detail: null }]);
    expect(section(doc, "Financial updates").lines[0]).toBe("The average 30-year mortgage rate was 6.21%, as of Dec 17, 2026.");
  });

  test("only an unfinished month asks for a property to be opened, and never on the paper", () => {
    expect(tasksBeforeSending([home("a")], true)).toEqual(["Open a St to add comparables, market data and points to discuss."]);
    expect(tasksBeforeSending([home("a")], false)).toEqual([]);
    expect(section(documentOf([home("a")]), "Points to discuss").notes).toEqual([]);
  });

  test("uses no em dash anywhere", () => {
    const doc = documentOf([home("a", { value: null, monthlyRent: null, equity: null, monthlyCashFlow: null }), home("local-1")], [home("a")]);

    expect(JSON.stringify(doc)).not.toMatch(/—|null a month|NaN/);
  });
});
