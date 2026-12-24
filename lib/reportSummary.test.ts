import { describe, expect, test } from "vitest";
import { DEFAULT_ASSUMPTIONS, calculateFinancing, toFinancingInputs, toInvestmentScenarioInputs, type PropertyAssumptions } from "./premiumTypes";
import { buildReportDocument, type ReportInput, type ReportSectionId, PRICE_FROM_VALUATION_NOTE, STARTING_PRICE_NOTE } from "./reportDocument";
import { EMPTY_REPORT_LAYOUT } from "./reportLayout";
import { projectHorizons } from "./riskScenarios";
import { classifyAssumptions, computeScenarioOutcome } from "./scenarioCompare";
import { summariseReport } from "./reportSummary";
import { calculateAcquisitionCosts, calculateYieldMetrics } from "./workspaceAnalytics";

const VALUATION: ReportInput["valuation"] = { estimatedValue: 440000, rangeLow: 420000, rangeHigh: 460000, askingPrice: 425000, deltaPercent: 3.5, sourceLabel: "Computer estimate from RentCast", asOf: "2026-12-01" };

function input(over: Partial<ReportInput> = {}, assumptions: PropertyAssumptions = DEFAULT_ASSUMPTIONS): ReportInput {
  const acquisition = calculateAcquisitionCosts({
    purchasePrice: assumptions.homeValue,
    downPaymentPercent: assumptions.downPaymentPercent,
    closingCostPercent: assumptions.closingCostPercent,
    renovationBudget: assumptions.renovationBudget,
  });
  return {
    generatedOn: new Date(2026, 11, 19),
    isDemo: false,
    property: { addressLine: "12 Main St.", locality: "Austin, TX 78704", bedrooms: 1, bathrooms: 2.5, livingAreaSqft: 1900, yearBuilt: null, dataStatus: "Live data loaded" },
    valuation: VALUATION,
    confidence: { reliabilityLabel: "Medium", reliabilityDetail: "Between 50% and 80%.", confidence: 0.72, isCapped: false, capReason: null, limitations: ["One.", "Two.", "Three.", "Four.", "Five."] },
    comparables: {
      rows: [{ address: "1 A St", price: 418000, sqft: 1850, distanceMiles: 0.24, daysOnMarket: 14, listedDate: "2026-12-05", included: true, relevance: null }],
      impliedLow: 410000,
      impliedHigh: 452000,
      sourceNote: "Source: RentCast.",
    },
    financials: { monthlyRent: assumptions.monthlyRent, acquisition, financing: calculateFinancing(toFinancingInputs(assumptions)), yields: calculateYieldMetrics(toFinancingInputs(assumptions), acquisition.totalAcquisitionCost) },
    rental: { rentEstimate: null, comparables: null },
    market: null,
    sources: [{ id: "valuation", provider: "RentCast", asOf: "2026-12-01" }],
    scenarios: { columns: [{ name: "Current model", outcome: computeScenarioOutcome(assumptions) }], note: null },
    projection: projectHorizons(toInvestmentScenarioInputs(assumptions)),
    risk: { gradeLabel: "Moderate", reasons: [], scenarios: [] },
    assumptions,
    assumptionProvenance: classifyAssumptions(assumptions, { isSynced: true, marketValue: assumptions.homeValue, marketRatePercent: null, livingAreaSqft: null }),
    verdict: { ratingLabel: "Investigate", ratingLine: "Workable, but not compelling.", score: 54.4, factors: [], positives: ["Value above asking."], risks: ["Rent does not cover the costs."], changes: ["Purchase price of $410,000 or less would read as Buy."] },
    ...over,
  };
}

const summary = (over: Partial<ReportInput> = {}, hidden: ReportSectionId[] = []) => summariseReport(buildReportDocument(input(over)), { ...EMPTY_REPORT_LAYOUT, hidden });
const labels = (figures: { label: string }[]) => figures.map((figure) => figure.label);

describe("summariseReport", () => {
  test("names the property, its facts, the data status and the date of the valuation", () => {
    const page = summary();

    expect(page).toMatchObject({ property: "12 Main St.", location: "Austin, TX 78704", dataStatus: "Live data loaded", valuationAsOf: "Dec 1, 2026" });
    // The year was not reported, so it is left out rather than shown as a dash.
    expect(page.facts).toBe("1 bedroom · 2.5 bathrooms · 1,900 sq ft");
  });

  test("repeats the verdict, reasons and figures exactly as the parts print them", () => {
    const doc = buildReportDocument(input());
    const page = summariseReport(doc, EMPTY_REPORT_LAYOUT);
    const text = JSON.stringify(doc);

    expect(page.verdict).toEqual({ label: "Investigate", score: "54 / 100" });
    expect(page.positives).toEqual(["Value above asking."]);
    expect(page.risks).toEqual(["Rent does not cover the costs."]);
    expect(page.changes).toHaveLength(1);
    expect(labels(page.figures)).toEqual(["Estimated value", "Asking price", "Money left each month", "Cash needed", "Return before costs", "Return without a loan", "Mortgage covered by rent", "Estimate reliability"]);
    page.figures.forEach((figure) => expect(text).toContain(`"${figure.value}"`));
  });

  test("says where the asking price came from", () => {
    const noteWith = (askingPriceNote?: string) => summary({ valuation: { ...VALUATION, askingPriceNote } }).figures[1].note;

    expect(noteWith()).toBe("External data");
    expect(noteWith(PRICE_FROM_VALUATION_NOTE)).toBe(PRICE_FROM_VALUATION_NOTE);
  });

  test.each([
    [3.5, "The estimated value of $440,000 is 3.5% above the asking price of $425,000."],
    [-2.04, "The estimated value of $440,000 is 2.0% below the asking price of $425,000."],
    [0, "The estimated value of $440,000 is in line with the asking price of $425,000."],
  ])("words a gap of %s", (deltaPercent, sentence) => {
    expect(summary({ valuation: { ...VALUATION, deltaPercent } }).sentences).toContain(sentence);
  });

  test("does not compare a price with an estimate it was copied from, or with one that is missing", () => {
    const copied = summary({ valuation: { ...VALUATION, askingPrice: 440000, askingPriceNote: PRICE_FROM_VALUATION_NOTE } });
    const missing = summary({ valuation: { ...VALUATION, estimatedValue: null, rangeLow: null, rangeHigh: null, deltaPercent: null } });

    expect(copied.sentences).toContain("No asking price was entered, so the computer estimate of $440,000 stands in for it.");
    expect(missing.sentences).toContain("The asking price is $425,000. There is no estimated value to compare it with.");
    expect(missing.evidence.chart).toBeNull();
    expect(missing.figures[0]).toEqual({ label: "Estimated value", value: "—", note: undefined });
  });

  test("gives no verdict while the price is a starting figure", () => {
    const page = summary({ hasStartingFigures: true, valuation: { ...VALUATION, askingPriceNote: STARTING_PRICE_NOTE } });

    expect(page.verdict).toBeNull();
    expect(page.sentences[0]).toBe("The price is still a starting figure, so a verdict would not be about this home.");
    expect(page.sentences).not.toContain("Workable, but not compelling.");
  });

  test("words cash flow in either direction and marks it", () => {
    const financialsAt = (monthlyRent: number) => input({}, { ...DEFAULT_ASSUMPTIONS, monthlyRent }).financials;
    const losing = summary({ financials: financialsAt(500) });
    const earning = summary({ financials: financialsAt(9000) });
    const cashFlow = (page: typeof losing) => page.figures.find((figure) => figure.label === "Money left each month");

    expect(losing.sentences.at(-1)).toMatch(/holding it takes \$[\d,]+ a month more than the rent brings in\.$/);
    expect(cashFlow(losing)?.tone).toBe("negative");
    expect(earning.sentences.at(-1)).toMatch(/the rent leaves \$[\d,]+ a month\.$/);
    expect(cashFlow(earning)?.tone).toBe("positive");
  });

  test("a part left out does not come back through page one", () => {
    const page = summary({}, ["financials", "comparables", "verdict", "valuation"]);

    expect(labels(page.figures)).toEqual(["Estimated value", "Asking price", "Estimate reliability"]);
    expect(page.verdict).toEqual({ label: "Investigate", score: null });
    expect([page.hasReasons, page.positives, page.risks, page.changes]).toEqual([false, [], [], []]);
    expect(page.evidence).toEqual({ chart: null, rows: [], notes: [] });
    expect(page.sentences.join(" ")).not.toContain("a month");
  });

  test("shows the first limits, counts the rest, and carries every source with its date", () => {
    const page = summary();

    expect(page.limits).toEqual(["One.", "Two.", "Three."]);
    expect(page.moreLimits).toBe(2);
    expect(page.sources).toHaveLength(5);
    expect(page.sources[0]).toEqual({ name: "Computer estimate", supplier: "RentCast", asOf: "Dec 1, 2026" });
    expect(page.sources[1].supplier).toBe("Not available");
    expect(page.evidence.notes).toContain("Listing (asking) prices, not confirmed sale prices.");
  });

  test("keeps the label of the user's own home among sample homes", () => {
    const own = summary({ isDemo: true, ownProperty: { title: "Lake Cabin", locality: "" } });

    expect(own).toMatchObject({ property: "Lake Cabin", location: null, valuationAsOf: null });
    expect(own.figures[0].label).toBe("Estimated value (sample homes)");
  });
});
