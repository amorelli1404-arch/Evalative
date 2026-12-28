import { describe, expect, test } from "vitest";
import { DEFAULT_ASSUMPTIONS, calculateFinancing, toFinancingInputs, type PropertyAssumptions } from "./premiumTypes";
import { calculateAcquisitionCosts, calculateYieldMetrics, type AssessmentFactor } from "./workspaceAnalytics";
import { ASSUMPTION_KEYS, NO_FIGURE, SCENARIO_METRICS, classifyAssumptions, computeScenarioOutcome } from "./scenarioCompare";
import { forClientPaper } from "./clientWording";
import {
  REPORT_DEMO_BANNER,
  REPORT_DEMO_TAG,
  REPORT_ENTERED_BANNER,
  REPORT_DISCLAIMER,
  NO_VERDICT_REASON,
  REPORT_OWN_BANNER,
  REPORT_OWN_STARTING_BANNER,
  REPORT_STARTING_FIGURES_BANNER,
  REPORT_STARTING_RENT_BANNER,
  REPORT_STARTING_RENT_TOO,
  STARTING_PRICE_NOTE,
  REPORT_OWN_TAG,
  REPORT_SECTION_ORDER,
  REPORT_SECTION_TITLES,
  buildReportDocument,
  formatGeneratedOn,
  reportFileName,
  reportTitle,
  type ReportDocument,
  type ReportInput,
  type ReportSectionId,
} from "./reportDocument";
import { answerInWords } from "./answerWording";
import { decideRentVsBuy, decideSellVsRent } from "./decisions";

const GENERATED = new Date(2026, 11, 19, 15, 30);
const ASSUMPTIONS: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS, vacancyPercent: 5, managementPercent: 8, closingCostPercent: 3 };
const FACTORS: AssessmentFactor[] = [
  { key: "valuation", label: "Valuation", points: null, maxPoints: 35, measure: "No estimate" },
  { key: "cash_flow", label: "Money left", points: 12.5, maxPoints: 35, measure: "−$310/mo" },
];

function input(over: Partial<ReportInput> = {}): ReportInput {
  const acquisition = calculateAcquisitionCosts({
    purchasePrice: ASSUMPTIONS.homeValue,
    downPaymentPercent: ASSUMPTIONS.downPaymentPercent,
    closingCostPercent: ASSUMPTIONS.closingCostPercent,
    renovationBudget: ASSUMPTIONS.renovationBudget,
  });
  return {
    generatedOn: GENERATED,
    isDemo: false,
    property: { addressLine: "12 Main St.", locality: "Austin, TX 78704", bedrooms: 3, bathrooms: 2.5, livingAreaSqft: 1900, yearBuilt: 1998, dataStatus: "Synced" },
    valuation: { estimatedValue: 440000, rangeLow: 420000, rangeHigh: 460000, askingPrice: 425000, deltaPercent: 3.5, sourceLabel: "Computer estimate from RentCast", asOf: "2026-12-01" },
    confidence: { reliabilityLabel: "Medium", reliabilityDetail: "Confidence between 50% and 80%.", confidence: 0.72, isCapped: false, capReason: null, limitations: ["State-level price trend only."] },
    comparables: {
      rows: [
        { address: "1 A St", price: 418000, sqft: 1850, distanceMiles: 0.24, daysOnMarket: 14, listedDate: "2026-12-05", included: true, relevance: "0.2 mi away · 3% smaller." },
        { address: "2 B St", price: null, sqft: null, distanceMiles: null, daysOnMarket: null, listedDate: null, included: null, relevance: null },
      ],
      impliedLow: 410000,
      impliedHigh: 452000,
      sourceNote: "Source: RentCast · as of Dec 1, 2026.",
    },
    financials: {
      monthlyRent: ASSUMPTIONS.monthlyRent,
      acquisition,
      financing: calculateFinancing(toFinancingInputs(ASSUMPTIONS)),
      yields: calculateYieldMetrics(toFinancingInputs(ASSUMPTIONS), acquisition.totalAcquisitionCost),
    },
    scenarios: {
      columns: [
        { name: "Current model", outcome: computeScenarioOutcome(ASSUMPTIONS) },
        { name: "Bigger deposit", outcome: computeScenarioOutcome({ ...ASSUMPTIONS, downPaymentPercent: 30 }) },
      ],
      note: null,
    },
    rental: {
      rentEstimate: { monthlyRent: 2300, asOf: "2026-12-02", confidence: 0.8, rentUsedGapPercent: 4.35 },
      comparables: { count: 6, lowRent: 2100, highRent: 2650 },
    },
    market: {
      zipCode: "78704",
      asOfMonth: "2026-11-01",
      medianListingPrice: 612000,
      medianListingPriceYoyPct: 3.4,
      activeListingCount: 148,
      activeListingCountYoyPct: -6.52,
      medianDaysOnMarket: 41,
      medianDaysOnMarketYoyPct: null,
      isLowSample: false,
      attribution: "Realtor.com residential listings data.",
    },
    sources: [
      { id: "valuation", provider: "RentCast", asOf: "2026-12-01" },
      { id: "comparables", provider: "RentCast", asOf: null },
      { id: "mortgage_rate", provider: "Freddie Mac Primary Mortgage Market Survey.", asOf: "2026-12-17" },
      { id: "rent_estimate", provider: "RentCast", asOf: "2026-12-02" },
      { id: "market", provider: "Realtor.com residential listings data.", asOf: "2026-11-01" },
    ],
    assumptions: ASSUMPTIONS,
    projection: [
      { years: 5, propertyValue: 460000, loanBalance: 300000, equity: 160000, cumulativeCashFlow: -12000, netIfSold: 31000, totalCashInvested: 90000 },
      { years: 10, propertyValue: 530000, loanBalance: 270000, equity: 260000, cumulativeCashFlow: -24000, netIfSold: 118000, totalCashInvested: 90000 },
    ],
    risk: {
      gradeLabel: "Moderate",
      reasons: ["Rent falls $200 a month short of the costs."],
      scenarios: [
        { id: "rate_rise", title: "Mortgage rate 1 point higher", change: "6.5% becomes 7.5% for the whole loan.", monthlyCashFlow: -420, monthlyCashFlowChange: -220, annualCashFlowChange: -2640, netProfit: 20000, netProfitChange: -18000 },
        { id: "value_fall", title: "Value 10% lower at sale", change: "The sale price is $50,000 lower.", monthlyCashFlow: -200, monthlyCashFlowChange: 0, annualCashFlowChange: 0, netProfit: -9000, netProfitChange: -47000 },
      ],
    },
    verdict: { ratingLabel: "Hold", ratingLine: "Workable, but not compelling.", score: 54.4, factors: FACTORS, positives: ["Value above asking."], risks: [], changes: ["Purchase price $410,000 or less."] },
    ...over,
  };
}

const part = (doc: ReportDocument, id: ReportSectionId) => doc.sections.filter((s) => s.id === id)[0];
const row = (doc: ReportDocument, id: ReportSectionId, label: string) => part(doc, id).rows.filter((r) => r.label === label)[0];
const allText = (doc: ReportDocument): string => JSON.stringify(doc);

describe("buildReportDocument", () => {
  test("lays out the fourteen parts in order, numbered 1 to 14", () => {
    const doc = buildReportDocument(input());

    expect(doc.sections.map((s) => s.id)).toEqual(REPORT_SECTION_ORDER);
    expect(doc.sections.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(doc.sections.map((s) => s.title)).toEqual(REPORT_SECTION_ORDER.map((id) => REPORT_SECTION_TITLES[id]));
    expect(REPORT_SECTION_ORDER).toHaveLength(14);
  });

  test("puts rental after the finances, the market before the projection and the sources just before the verdict", () => {
    const ids = buildReportDocument(input()).sections.map((s) => s.id);

    expect(ids.indexOf("rental")).toBe(ids.indexOf("financials") + 1);
    expect(ids.indexOf("market")).toBe(ids.indexOf("scenarios") + 1);
    expect(ids.indexOf("projection")).toBe(ids.indexOf("market") + 1);
    expect(ids.slice(-2)).toEqual(["sources", "verdict"]);
  });

  test("points readers to the parts by the numbers they now carry", () => {
    const doc = buildReportDocument(input());

    expect(part(doc, "financials").notes[0]).toBe("Model estimates calculated from the figures in part 11.");
    expect([part(doc, "valuation").number, part(doc, "comparables").number, part(doc, "rental").number, part(doc, "market").number, part(doc, "assumptions").number]).toEqual([2, 4, 6, 8, 11]);
  });

  test("starts the evidence and the scenarios on a fresh page", () => {
    const doc = buildReportDocument(input());

    expect(doc.sections.filter((s) => s.startsNewPage).map((s) => s.id)).toEqual(["confidence", "scenarios"]);
  });

  test("carries the title, file name, prepared date and disclaimer", () => {
    const doc = buildReportDocument(input());

    expect(doc.title).toBe("Evalative report - 12 Main St.");
    expect(doc.fileName).toBe("evalative-report-12-main-st-2026-12-19");
    expect(doc.generatedOn).toBe("Dec 19, 2026");
    expect(row(doc, "overview", "Report prepared").value).toBe("Dec 19, 2026");
    expect(doc.disclaimer).toBe(REPORT_DISCLAIMER);
    expect(doc.banner).toBeNull();
    expect(doc.sections.every((s) => s.demoTag === null)).toBe(true);
  });

  test("describes the property and shows a dash for anything not reported", () => {
    const base = input();
    const doc = buildReportDocument({ ...base, property: { ...base.property, yearBuilt: null, bathrooms: null } });

    expect(row(doc, "overview", "Property").value).toBe("12 Main St.");
    expect(row(doc, "overview", "Living area").value).toBe("1,900 sq ft");
    expect(row(doc, "overview", "Year built").value).toBe(NO_FIGURE);
    expect(row(doc, "overview", "Bathrooms").value).toBe(NO_FIGURE);
  });

  test("formats the valuation with its range, signed gap and date", () => {
    const doc = buildReportDocument(input());

    expect(row(doc, "valuation", "Estimated value").value).toBe("$440,000");
    expect(row(doc, "valuation", "Estimate range").value).toBe("$420,000 to $460,000");
    expect(row(doc, "valuation", "Estimate against list price").value).toBe("+3.5%");
    expect(row(doc, "valuation", "Valuation as of").value).toBe("Dec 1, 2026");
  });

  test("shows a missing estimate as a dash, never as $0, and a negative gap with a true minus", () => {
    const base = input();
    const none = buildReportDocument({ ...base, valuation: { ...base.valuation, estimatedValue: null, rangeLow: null, deltaPercent: null, asOf: null } });
    const below = buildReportDocument({ ...base, valuation: { ...base.valuation, deltaPercent: -4.25 } });

    expect(row(none, "valuation", "Estimated value").value).toBe(NO_FIGURE);
    expect(row(none, "valuation", "Estimate range").value).toBe(NO_FIGURE);
    expect(row(none, "valuation", "Valuation as of").value).toBe("date not reported");
    expect(row(below, "valuation", "Estimate against list price").value).toBe("−4.3%");
  });

  test("lists limitations, including excluded factors and a capped verdict", () => {
    const base = input();
    const doc = buildReportDocument({ ...base, confidence: { ...base.confidence, isCapped: true, capReason: "These are sample figures.", confidence: null } });
    const limitations = part(doc, "confidence").lists[0].items;

    expect(row(doc, "confidence", "Computer estimate confidence").value).toBe("Not available");
    expect(limitations).toContain("Valuation: excluded, no data.");
    expect(limitations).toContain("State-level price trend only.");
    expect(limitations.some((item) => item.indexOf("capped from Buy to Investigate") >= 0)).toBe(true);
    expect(part(doc, "confidence").notes).toContain(REPORT_DISCLAIMER);
  });

  test("tabulates comparables as listed prices with price per sq ft and relevance", () => {
    const table = part(buildReportDocument(input()), "comparables").tables[0];

    expect(table.caption).toBe("Comparable listings");
    expect(table.columns).toContain("Listed price");
    expect(table.rows[0]).toEqual(["1 A St", "$418,000", "1,850", "$226", "0.2 mi", "14", "Dec 5, 2026", "Yes", "0.2 mi away · 3% smaller."]);
    expect(table.rows.every((r) => r.length === table.columns.length)).toBe(true);
  });

  test("shows a comparable's missing fields as dashes, never as zero", () => {
    const table = part(buildReportDocument(input()), "comparables").tables[0];

    expect(table.rows[1]).toEqual(["2 B St", NO_FIGURE, NO_FIGURE, NO_FIGURE, NO_FIGURE, NO_FIGURE, NO_FIGURE, NO_FIGURE, NO_FIGURE]);
  });

  test("says so plainly when there are no comparables and states the asking-price limitation", () => {
    const base = input();
    const empty = part(buildReportDocument({ ...base, comparables: { ...base.comparables, rows: [], impliedLow: null, impliedHigh: null } }), "comparables");

    expect(empty.tables).toEqual([]);
    expect(empty.notes[0]).toBe("No comparables are available for this property.");
    expect(part(buildReportDocument(base), "comparables").notes).toContain("Listing (asking) prices, not confirmed sale prices.");
  });

  test("prints the financial lines from the figures it was given, costs as negatives", () => {
    const base = input();
    const financials = part(buildReportDocument(base), "financials");
    const month = financials.tables[1].rows;

    expect(financials.tables[0].rows[3]).toEqual(["Total cash required", "$97,750"]);
    expect(month[0]).toEqual(["Rent at full occupancy", "$2,400/mo"]);
    expect(month[1]).toEqual(["Allowance for empty months", "−$120/mo"]);
    expect(month[month.length - 1][1]).toBe(`−$${Math.round(Math.abs(base.financials.financing.monthlyRentalYield)).toLocaleString("en-US")}/mo`);
  });

  test("compares scenarios against the first column with signed differences", () => {
    const table = part(buildReportDocument(input()), "scenarios").tables[0];
    const cash = table.rows.filter((r) => r[0] === "Total cash invested")[0];

    expect(table.columns).toEqual(["Result", "Current model", "Bigger deposit"]);
    expect(table.rows).toHaveLength(SCENARIO_METRICS.length);
    expect(cash).toEqual(["Total cash invested", "$97,750", "$140,250 (+$42,500)"]);
  });

  test("handles a single scenario and none at all", () => {
    const base = input();
    const one = part(buildReportDocument({ ...base, scenarios: { columns: [base.scenarios.columns[0]], note: "Example, not a forecast." } }), "scenarios");
    const none = part(buildReportDocument({ ...base, scenarios: { columns: [], note: null } }), "scenarios");

    expect(one.tables[0].columns).toEqual(["Result", "Current model"]);
    expect(one.notes).toContain("Example, not a forecast.");
    expect(none.tables).toEqual([]);
    expect(none.notes).toEqual(["No scenarios to compare."]);
  });

  test("lists every figure, with its source when one is supplied", () => {
    const base = input();
    const plain = part(buildReportDocument(base), "assumptions").tables[0];
    const provenance = classifyAssumptions(ASSUMPTIONS, { isSynced: false, marketValue: null, marketRatePercent: null, livingAreaSqft: null });
    const sourced = part(buildReportDocument({ ...base, assumptionProvenance: provenance }), "assumptions").tables[0];

    expect(plain.rows).toHaveLength(ASSUMPTION_KEYS.length);
    expect(plain.rows[0]).toEqual(["Purchase price", "$425,000"]);
    expect(plain.rows.filter((r) => r[0] === "Mortgage rate")[0][1]).toBe("6.50%");
    expect(sourced.columns).toEqual(["Assumption", "Value", "Source"]);
    expect(sourced.rows.filter((r) => r[0] === "Rent lost to empty months")[0]).toEqual(["Rent lost to empty months", "5.00%", "Entered by hand"]);
    expect(sourced.rows[0][2]).toBe("Estimate");
  });

  test("calls the sample property's own figures sample data, and a figure typed over one entered by hand", () => {
    const assumptionProvenance = classifyAssumptions(ASSUMPTIONS, { isSynced: false, marketValue: null, marketRatePercent: null, livingAreaSqft: null });
    const sourceOf = (overrides: Partial<ReportInput>, label: string) =>
      part(buildReportDocument(input({ assumptionProvenance, ...overrides })), "assumptions").tables[0].rows.filter((r) => r[0] === label)[0][2];

    expect(sourceOf({ isDemo: true }, "Purchase price")).toBe("Sample data");
    expect(sourceOf({ isDemo: true }, "Rent lost to empty months")).toBe("Entered by hand");
    expect(sourceOf({ isDemo: true, ownProperty: { title: "77 Cedar Ln", locality: "Boise, ID" } }, "Purchase price")).toBe("Estimate");
  });

  test("gives the verdict with its score, factors and non-empty lists only", () => {
    const verdict = part(buildReportDocument(input()), "verdict");

    expect(verdict.rows[0]).toEqual({ label: "Verdict", value: "Hold", note: "Workable, but not compelling." });
    expect(verdict.rows[1].value).toBe("54 / 100");
    expect(verdict.tables[0].rows).toEqual([
      ["Valuation", "Excluded, no data", "No estimate"],
      ["Money left", "12.5 / 35", "−$310/mo"],
    ]);
    expect(verdict.lists.map((list) => list.title)).toEqual(["In its favor", "What would change the verdict"]);
  });

  test("does not change its input", () => {
    const original = input();
    const copy = JSON.parse(JSON.stringify({ ...original, generatedOn: null }));

    buildReportDocument(original);

    expect(JSON.parse(JSON.stringify({ ...original, generatedOn: null }))).toEqual(copy);
  });
});

describe("a report on a property kept in the browser", () => {
  const own = buildReportDocument(input({ isDemo: true, ownProperty: { title: "77 Cedar Ln", locality: "Boise, ID" } }));

  test("is named after the property and says which figures were entered by hand", () => {
    expect(own.title).toBe("Evalative report - 77 Cedar Ln");
    expect(own.fileName).toBe("evalative-report-77-cedar-ln-2026-12-19");
    expect(own.banner).toBe(REPORT_OWN_BANNER);
    expect(row(own, "overview", "Property").value).toBe("77 Cedar Ln");
    expect(row(own, "overview", "Location").value).toBe("Boise, ID");
    expect(own.sections.every((s) => s.demoTag === REPORT_OWN_TAG)).toBe(true);
  });

  test("still marks the comparables as samples and never calls the entered figures sample data", () => {
    expect(part(own, "comparables").tables[0].caption).toBe("Sample comparables");
    expect(row(own, "rental", "Monthly rent used").note).toBeUndefined();
    expect(allText(own)).not.toContain("Every figure in this report is sample data");
    expect(allText(own)).not.toContain("example property");
  });

  test("has no estimate, comparables or sample figure when its address was never looked up", () => {
    const report = buildReportDocument(input({
      ownProperty: { title: "77 Cedar Ln", locality: "Boise, ID" },
      valuation: { ...input().valuation, estimatedValue: null, rangeLow: null, rangeHigh: null, deltaPercent: null, asOf: null },
      comparables: { rows: [], impliedLow: null, impliedHigh: null, sourceNote: "" },
      sources: [],
    }));

    expect(report).toMatchObject({ title: "Evalative report - 77 Cedar Ln", isDemo: false, banner: REPORT_ENTERED_BANNER });
    expect(part(report, "valuation").chart).toBeNull();
    expect(part(report, "comparables").tables).toEqual([]);
    expect(allText(report)).not.toMatch(/[Ss]ample|NaN|12 Main St/);
  });
});

describe("a report on a price nobody entered", () => {
  const starting = { hasStartingFigures: true, valuation: { ...input().valuation, askingPriceNote: STARTING_PRICE_NOTE } };

  test("gives no verdict and says what the score is about", () => {
    const report = buildReportDocument(input(starting));
    expect(row(report, "verdict", "Verdict")).toEqual({ label: "Verdict", value: "Not yet", note: NO_VERDICT_REASON });
    expect(row(report, "verdict", "Score").note).toContain("not this property");
    expect(report.banner).toBe(REPORT_STARTING_FIGURES_BANNER);
  });

  test("says so when only the rent is still the starting one, and when it is one of several", () => {
    expect(buildReportDocument(input({ hasStartingRent: true })).banner).toBe(REPORT_STARTING_RENT_BANNER);
    expect(buildReportDocument(input({ ...starting, hasStartingRent: true })).banner).toBe(`${REPORT_STARTING_FIGURES_BANNER} ${REPORT_STARTING_RENT_TOO}`);
    expect(buildReportDocument(input({ hasStartingRent: false })).banner).toBeNull();
  });

  test("never says the figures were entered for a property kept in the browser", () => {
    const own = buildReportDocument(input({ ...starting, isDemo: true, ownProperty: { title: "77 Cedar Ln", locality: "Boise, ID" } }));
    expect(own.banner).toBe(REPORT_OWN_STARTING_BANNER);
    expect(own.banner).not.toContain("entered by hand");
  });
});

describe("a example report", () => {
  const demo = buildReportDocument(input({ isDemo: true }));

  test("carries the banner and tags every one of the fourteen parts", () => {
    expect(demo.isDemo).toBe(true);
    expect(demo.banner).toBe(REPORT_DEMO_BANNER);
    expect(demo.sections.map((s) => s.demoTag)).toEqual(REPORT_SECTION_ORDER.map(() => REPORT_DEMO_TAG));
  });

  test("never prints a real address, even if one is passed in", () => {
    expect(allText(demo)).not.toContain("12 Main St");
    expect(allText(demo)).not.toContain("Austin");
    expect(allText(demo)).not.toContain("78704");
    expect(demo.title).toBe("Evalative example report - Sample property");
    expect(demo.fileName).toBe("evalative-demo-report-sample-property-2026-12-19");
  });

  test("labels prices and comparables as sample figures, not listings", () => {
    const comparables = part(demo, "comparables");

    expect(comparables.tables[0].caption).toBe("Sample comparables");
    expect(comparables.tables[0].columns).toContain("Sample price");
    expect(comparables.tables[0].columns).not.toContain("Listed price");
    expect(comparables.notes).toContain("Example figures, not real listings.");
    expect(row(demo, "overview", "Data status").value).toBe("Sample data");
    expect(row(demo, "valuation", "Valuation as of").value).toBe("Not applicable to sample data");
  });
});

describe("formatGeneratedOn", () => {
  test("formats the date it is given and reads no clock", () => {
    expect(formatGeneratedOn(new Date(2027, 0, 3))).toBe("Jan 3, 2027");
    expect(formatGeneratedOn(new Date(2027, 0, 3))).toBe(formatGeneratedOn(new Date(2027, 0, 3)));
  });

  test("says so when the date is invalid", () => {
    expect(formatGeneratedOn(new Date(Number.NaN))).toBe("date not available");
  });
});

describe("the valuation chart", () => {
  const chartFor = (over: Partial<ReportInput["valuation"]>) => {
    const base = input();
    return buildReportDocument({ ...base, valuation: { ...base.valuation, ...over } }).sections.find((s) => s.id === "valuation")?.chart ?? null;
  };

  test("plots the same figures the rows print", () => {
    expect(chartFor({})).toEqual({
      estimate: { value: 440000, text: "Estimate $440,000" },
      asking: { value: 425000, text: "List price $425,000" },
      range: { low: 420000, high: 460000, text: "Estimate range $420,000 to $460,000" },
      description: "Estimate $440,000. List price $425,000. Estimate range $420,000 to $460,000",
    });
  });

  test("leaves out a range that was not returned, and the chart when there is no estimate", () => {
    expect(chartFor({ rangeLow: null })?.range).toBeNull();
    expect(chartFor({ estimatedValue: null })).toBeNull();
  });
});

describe("reportTitle and reportFileName", () => {
  test("build a safe file name from the address and date", () => {
    expect(reportFileName("4521 Oak Hollow Dr, Unit #2", new Date(2026, 0, 5), false)).toBe("evalative-report-4521-oak-hollow-dr-unit-2-2026-01-05");
  });

  test("fall back to a generic name when there is no usable address", () => {
    expect(reportFileName(null, GENERATED, false)).toBe("evalative-report-property-2026-12-19");
    expect(reportFileName("///", GENERATED, false)).toBe("evalative-report-property-2026-12-19");
    expect(reportTitle("  ", false)).toBe("Evalative report - Connected property");
  });

  test("leave the date out rather than print an invalid one", () => {
    expect(reportFileName("1 A St", new Date(Number.NaN), false)).toBe("evalative-report-1-a-st");
  });

  test("always name a demo report as one", () => {
    expect(reportFileName("12 Main St", GENERATED, true)).toBe("evalative-demo-report-sample-property-2026-12-19");
    expect(reportTitle("12 Main St", true)).toBe("Evalative example report - Sample property");
  });
});

describe("projection and risk parts", () => {
  const doc = buildReportDocument(input());
  const find = (id: string) => doc.sections.filter((s) => s.id === id)[0];

  test("prints the five- and ten-year positions with signed cash figures", () => {
    const table = find("projection").tables[0];

    expect(table.rows[0]).toEqual(["5 years", "$460,000", "$300,000", "$160,000", "−$12,000", "+$31,000"]);
    expect(table.rows[1][0]).toBe("10 years");
  });

  test("says so when there is no projection, without an empty table", () => {
    const empty = buildReportDocument({ ...input(), projection: [] }).sections.filter((s) => s.id === "projection")[0];

    expect(empty.tables).toEqual([]);
    expect(empty.notes).toEqual(["No projection to show."]);
  });

  test("prints the risk grade, its reasons and the cost of each setback", () => {
    const risk = find("risk");

    expect(risk.rows[0].value).toBe("Moderate");
    expect(risk.lists[0].items).toEqual(["Rent falls $200 a month short of the costs."]);
    expect(risk.tables[0].rows[0]).toEqual(["Mortgage rate 1 point higher. 6.5% becomes 7.5% for the whole loan.", "−$220", "−$2,640", "−$18,000"]);
    expect(risk.tables[0].rows[1][1]).toBe("No change");
  });

  test("a deal with no warning signs says so and lists no reasons", () => {
    const calm = buildReportDocument({ ...input(), risk: { gradeLabel: "Low", reasons: [], scenarios: [] } }).sections.filter((s) => s.id === "risk")[0];

    expect(calm.rows[0].note).toBe("None of the warning signs applies.");
    expect(calm.lists).toEqual([]);
    expect(calm.tables).toEqual([]);
  });
});

describe("the rental part", () => {
  test("reports the rent, the live estimate it was checked against, yields, allowances and comparable rentals", () => {
    const base = input();
    const doc = buildReportDocument(base);

    expect(row(doc, "rental", "Monthly rent used")).toEqual({ label: "Monthly rent used", value: "$2,400/mo", note: undefined });
    expect(row(doc, "rental", "Checked against a live rent estimate")).toEqual({ label: "Checked against a live rent estimate", value: "Yes", note: "The rent used is 4.3% above the estimate." });
    expect(row(doc, "rental", "Live rent estimate")).toEqual({ label: "Live rent estimate", value: "$2,300/mo", note: "As of Dec 2, 2026 · 80% confidence." });
    expect(row(doc, "rental", "Gross yield").value).toBe(row(doc, "financials", "Gross yield").value);
    expect(row(doc, "rental", "Net yield").value).toBe(row(doc, "financials", "Net yield").value);
    expect(row(doc, "rental", "Allowance for empty months").value).toBe("5.0% of rent, $120/mo");
    expect(row(doc, "rental", "Management allowance").value).toBe(`8.0%, $${Math.round(base.financials.financing.monthlyManagement)}/mo`);
    expect(row(doc, "rental", "Rented time needed to cover costs").value).toBe(row(doc, "financials", "Rented time needed to cover costs").value);
    expect(row(doc, "rental", "Comparable rentals").value).toBe("6");
    expect(row(doc, "rental", "Advertised rent range").value).toBe("$2,100/mo to $2,650/mo");
  });

  test("says the rent is unchecked and the comparables are not available, rather than printing zeros", () => {
    const doc = buildReportDocument(input({ rental: { rentEstimate: null, comparables: null } }));

    expect(row(doc, "rental", "Checked against a live rent estimate").value).toBe("No");
    expect(row(doc, "rental", "Checked against a live rent estimate").note).toContain("unchecked");
    expect(row(doc, "rental", "Live rent estimate").value).toBe("Not available");
    expect(row(doc, "rental", "Comparable rentals").value).toBe("Not available");
    expect(row(doc, "rental", "Advertised rent range").value).toBe("Not available");
    expect(JSON.stringify(part(doc, "rental"))).not.toContain("$0");
  });

  test("words a rent below the estimate, a missing date and a missing break-even plainly", () => {
    const base = input();
    const doc = buildReportDocument({
      ...base,
      rental: { rentEstimate: { monthlyRent: 2600, asOf: null, confidence: null, rentUsedGapPercent: -7.69 }, comparables: { count: 0, lowRent: null, highRent: null } },
      financials: { ...base.financials, yields: { ...base.financials.yields, breakEvenOccupancyPercent: null } },
    });

    expect(row(doc, "rental", "Checked against a live rent estimate").note).toBe("The rent used is 7.7% below the estimate.");
    expect(row(doc, "rental", "Live rent estimate").note).toBe("As of date not reported.");
    expect(row(doc, "rental", "Rented time needed to cover costs").value).toBe("Not available");
    expect(row(doc, "rental", "Comparable rentals").value).toBe("Not available");
  });

  test("never claims a live rent estimate for the sample property, even if one is passed in", () => {
    const demo = buildReportDocument(input({ isDemo: true }));

    expect(row(demo, "rental", "Checked against a live rent estimate").value).toBe("No");
    expect(row(demo, "rental", "Live rent estimate").value).toBe("Not applicable to sample data");
    expect(row(demo, "rental", "Sample comparable rentals").value).toBe("6");
    expect(JSON.stringify(part(demo, "rental"))).not.toContain("$2,300");
    expect(part(demo, "rental").notes).toContain("Sample comparable rentals, not real listings.");
  });
});

describe("the local market part", () => {
  test("tabulates the ZIP-level figures with their yearly change, month and attribution", () => {
    const market = part(buildReportDocument(input()), "market");

    expect(market.rows).toEqual([
      { label: "ZIP code", value: "78704" },
      { label: "Figures as of", value: "Nov 2026" },
    ]);
    expect(market.tables[0].caption).toBe("Listing market in ZIP 78704");
    expect(market.tables[0].rows).toEqual([
      ["Typical asking price", "$612,000", "+3.4%"],
      ["Active listings", "148", "−6.5%"],
      ["Typical days on market", "41", "Not available"],
    ]);
    expect(market.notes).toContain("Source: Realtor.com residential listings data.");
  });

  test("shows a figure the source left out as not available and warns about a thin sample", () => {
    const base = input();
    const market = part(buildReportDocument({ ...base, market: { ...(base.market as NonNullable<ReportInput["market"]>), medianListingPrice: null, isLowSample: true } }), "market");

    expect(market.tables[0].rows[0]).toEqual(["Typical asking price", "Not available", "+3.4%"]);
    expect(market.notes.some((note) => note.indexOf("Few listings") === 0)).toBe(true);
  });

  test("prints one note and no figures when there are no local market figures", () => {
    const market = part(buildReportDocument(input({ market: null })), "market");

    expect(market.rows).toEqual([]);
    expect(market.tables).toEqual([]);
    expect(market.notes).toEqual(["No local market figures are available for this property, so none are shown."]);
  });

  test("prints one note and no figures for the sample property, even if figures are passed in", () => {
    const market = part(buildReportDocument(input({ isDemo: true })), "market");

    expect(market.rows).toEqual([]);
    expect(market.tables).toEqual([]);
    expect(market.notes).toEqual(["The sample property has no local market figures, so none are shown."]);
    expect(market.demoTag).toBe(REPORT_DEMO_TAG);
  });
});

describe("the sources part", () => {
  const table = (doc: ReportDocument) => part(doc, "sources").tables[0];

  test("lists every source with who supplied it, what it supplied and its date", () => {
    const rows = table(buildReportDocument(input())).rows;

    expect(rows.map((r) => r[0])).toEqual(["Computer estimate", "Comparable listings", "Mortgage rate", "Rent estimate", "Local market conditions"]);
    expect(rows[0]).toEqual(["Computer estimate", "RentCast", "The estimated value and its range (part 2)", "Dec 1, 2026"]);
    expect(rows[1][3]).toBe("Each listing's own date, in part 4");
    expect(rows[2].slice(1)).toEqual(["Freddie Mac Primary Mortgage Market Survey.", "The market rate the mortgage rate figure is compared with", "Dec 17, 2026"]);
    expect(rows[4][3]).toBe("Nov 2026");
  });

  test("lists a source that supplied nothing as not available instead of leaving it out", () => {
    const rows = table(buildReportDocument(input({ sources: [{ id: "valuation", provider: null, asOf: null }] }))).rows;

    expect(rows).toHaveLength(5);
    expect(rows[0].slice(1, 2).concat(rows[0][3])).toEqual(["Provider not named", "date not reported"]);
    expect(rows.slice(1).every((r) => r[1] === "Not available" && r[3] === "Not available")).toBe(true);
  });

  test("names the figures that are the reader's own figures and those still at starting values", () => {
    const provenance = classifyAssumptions(ASSUMPTIONS, { isSynced: false, marketValue: null, marketRatePercent: null, livingAreaSqft: null });
    const sources = part(buildReportDocument(input({ assumptionProvenance: provenance })), "sources");
    const own = sources.lists.filter((list) => list.title === "Figures entered by hand")[0];
    const starting = sources.lists.filter((list) => list.title === "Starting values, not this property's data")[0];

    expect(own.items).toContain("Rent lost to empty months: 5.00%");
    expect(starting.items).toContain("Purchase price: $425,000");
    expect(own.items.length + starting.items.length).toBeLessThanOrEqual(ASSUMPTION_KEYS.length);
  });

  test("says so when it was not told which figures were entered by hand", () => {
    const sources = part(buildReportDocument(input()), "sources");

    expect(sources.lists).toEqual([]);
    expect(sources.notes.some((note) => note.indexOf("does not record which figures") >= 0)).toBe(true);
  });

  test("marks every row as sample data for the sample property and names no provider", () => {
    const sources = part(buildReportDocument(input({ isDemo: true })), "sources");

    expect(sources.tables[0].rows).toHaveLength(5);
    expect(sources.tables[0].rows.every((r) => r[1] === "Sample data" && r[3] === "Not applicable to sample data")).toBe(true);
    expect(JSON.stringify(sources)).not.toContain("RentCast");
    expect(JSON.stringify(sources)).not.toContain("Realtor.com");
    expect(sources.notes[0]).toBe("Every figure in this report is sample data. No live source was used.");
  });
});

describe("the sell or rent out part", () => {
  test("prints the same recommendation, advantage and break-even as the decision engine", () => {
    const base = input();
    const doc = buildReportDocument(base);
    const decisions = part(doc, "decisions");
    const sellVsRent = decideSellVsRent(base.assumptions);
    if (sellVsRent.status !== "ok") throw new Error("expected the decision to be ready");

    expect(decisions.number).toBe(12);
    expect(row(doc, "decisions", "Sell or rent out").value).toBe(sellVsRent.recommendation);
    expect(decisions.rows.filter((r) => r.label === "Break-even").map((r) => r.value)).toEqual([forClientPaper(sellVsRent.breakEven.sentence)]);
    expect(decisions.tables).toHaveLength(1);
    expect(decisions.tables[0].columns.filter((c) => c.includes("(recommended)"))).toHaveLength(1);
    expect(decisions.tables[0].rows.map((r) => r[0])).toEqual(["Cash needed up front", "Paid out over the period", "Monthly cash flow", "Conservative case", "Expected case", "Optimistic case"]);
    expect(decisions.tables[0].rows[4].join(" ")).toContain(sellVsRent.advantage.toLocaleString("en-US"));
    expect(decisions.notes.join(" ")).toContain("not forecasts");
    expect(decisions.notes.join(" ")).toContain("so it is not included");
  });

  test("says what is missing instead of guessing", () => {
    const base = input();
    const doc = buildReportDocument({ ...base, assumptions: { ...base.assumptions, monthlyRent: 0 } });
    const decisions = part(doc, "decisions");
    expect(decisions.rows).toEqual([]);
    expect(decisions.tables).toEqual([]);
    expect(decisions.notes).toHaveLength(1);
    expect(decisions.notes[0]).toContain("The monthly rent");
    expect(JSON.stringify(decisions)).not.toMatch(/NaN|undefined|Infinity/);
  });
});
