import { describe, expect, test } from "vitest";
import { DEFAULT_ASSUMPTIONS, calculateFinancing, toFinancingInputs, type PropertyAssumptions } from "./premiumTypes";
import { calculateAcquisitionCosts, calculateYieldMetrics, type AssessmentFactor } from "./workspaceAnalytics";
import { ASSUMPTION_KEYS, NO_FIGURE, SCENARIO_METRICS, classifyAssumptions, computeScenarioOutcome } from "./scenarioCompare";
import {
  REPORT_DEMO_BANNER,
  REPORT_DEMO_TAG,
  REPORT_DISCLAIMER,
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

const GENERATED = new Date(2026, 11, 19, 15, 30);
const ASSUMPTIONS: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS, vacancyPercent: 5, managementPercent: 8, closingCostPercent: 3 };
const FACTORS: AssessmentFactor[] = [
  { key: "valuation", label: "Valuation", points: null, maxPoints: 35, measure: "No estimate" },
  { key: "cash_flow", label: "Cash flow", points: 12.5, maxPoints: 35, measure: "−$310/mo" },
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
    valuation: { estimatedValue: 440000, rangeLow: 420000, rangeHigh: 460000, askingPrice: 425000, deltaPercent: 3.5, sourceLabel: "Automated valuation from RentCast", asOf: "2026-12-01" },
    confidence: { reliabilityLabel: "Medium", reliabilityDetail: "Confidence between 50% and 80%.", confidence: 0.72, isCapped: false, limitations: ["State-level price trend only."] },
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
  test("lays out the ten parts in order, numbered 1 to 10", () => {
    const doc = buildReportDocument(input());

    expect(doc.sections.map((s) => s.id)).toEqual(REPORT_SECTION_ORDER);
    expect(doc.sections.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(doc.sections.map((s) => s.title)).toEqual(REPORT_SECTION_ORDER.map((id) => REPORT_SECTION_TITLES[id]));
    expect(REPORT_SECTION_ORDER).toHaveLength(10);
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
    expect(row(doc, "valuation", "Estimate against asking price").value).toBe("+3.5%");
    expect(row(doc, "valuation", "Valuation as of").value).toBe("Dec 1, 2026");
  });

  test("shows a missing estimate as a dash, never as $0, and a negative gap with a true minus", () => {
    const base = input();
    const none = buildReportDocument({ ...base, valuation: { ...base.valuation, estimatedValue: null, rangeLow: null, deltaPercent: null, asOf: null } });
    const below = buildReportDocument({ ...base, valuation: { ...base.valuation, deltaPercent: -4.25 } });

    expect(row(none, "valuation", "Estimated value").value).toBe(NO_FIGURE);
    expect(row(none, "valuation", "Estimate range").value).toBe(NO_FIGURE);
    expect(row(none, "valuation", "Valuation as of").value).toBe("date not reported");
    expect(row(below, "valuation", "Estimate against asking price").value).toBe("−4.3%");
  });

  test("lists limitations, including excluded factors and a capped verdict", () => {
    const base = input();
    const doc = buildReportDocument({ ...base, confidence: { ...base.confidence, isCapped: true, confidence: null } });
    const limitations = part(doc, "confidence").lists[0].items;

    expect(row(doc, "confidence", "Automated valuation confidence").value).toBe("Not available");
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
    expect(month[1]).toEqual(["Vacancy allowance", "−$120/mo"]);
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
    const one = part(buildReportDocument({ ...base, scenarios: { columns: [base.scenarios.columns[0]], note: "Illustrative, not a forecast." } }), "scenarios");
    const none = part(buildReportDocument({ ...base, scenarios: { columns: [], note: null } }), "scenarios");

    expect(one.tables[0].columns).toEqual(["Result", "Current model"]);
    expect(one.notes).toContain("Illustrative, not a forecast.");
    expect(none.tables).toEqual([]);
    expect(none.notes).toEqual(["No scenarios to compare."]);
  });

  test("lists every assumption, with its source when one is supplied", () => {
    const base = input();
    const plain = part(buildReportDocument(base), "assumptions").tables[0];
    const provenance = classifyAssumptions(ASSUMPTIONS, { isSynced: false, marketValue: null, marketRatePercent: null, livingAreaSqft: null });
    const sourced = part(buildReportDocument({ ...base, assumptionProvenance: provenance }), "assumptions").tables[0];

    expect(plain.rows).toHaveLength(ASSUMPTION_KEYS.length);
    expect(plain.rows[0]).toEqual(["Purchase price", "$425,000"]);
    expect(plain.rows.filter((r) => r[0] === "Mortgage rate")[0][1]).toBe("6.50%");
    expect(sourced.columns).toEqual(["Assumption", "Value", "Source"]);
    expect(sourced.rows.filter((r) => r[0] === "Vacancy")[0]).toEqual(["Vacancy", "5.00%", "Your assumption"]);
    expect(sourced.rows[0][2]).toBe("Starting value");
  });

  test("gives the verdict with its score, factors and non-empty lists only", () => {
    const verdict = part(buildReportDocument(input()), "verdict");

    expect(verdict.rows[0]).toEqual({ label: "Verdict", value: "Hold", note: "Workable, but not compelling." });
    expect(verdict.rows[1].value).toBe("54 / 100");
    expect(verdict.tables[0].rows).toEqual([
      ["Valuation", "Excluded, no data", "No estimate"],
      ["Cash flow", "12.5 / 35", "−$310/mo"],
    ]);
    expect(verdict.lists.map((list) => list.title)).toEqual(["In its favour", "What would change the verdict"]);
  });

  test("does not change its input", () => {
    const original = input();
    const copy = JSON.parse(JSON.stringify({ ...original, generatedOn: null }));

    buildReportDocument(original);

    expect(JSON.parse(JSON.stringify({ ...original, generatedOn: null }))).toEqual(copy);
  });
});

describe("a demonstration report", () => {
  const demo = buildReportDocument(input({ isDemo: true }));

  test("carries the banner and tags every one of the ten parts", () => {
    expect(demo.isDemo).toBe(true);
    expect(demo.banner).toBe(REPORT_DEMO_BANNER);
    expect(demo.sections.map((s) => s.demoTag)).toEqual(REPORT_SECTION_ORDER.map(() => REPORT_DEMO_TAG));
  });

  test("never prints a real address, even if one is passed in", () => {
    expect(allText(demo)).not.toContain("12 Main St");
    expect(allText(demo)).not.toContain("Austin");
    expect(demo.title).toBe("Evalative demonstration report - Sample property");
    expect(demo.fileName).toBe("evalative-demo-report-sample-property-2026-12-19");
  });

  test("labels prices and comparables as sample figures, not listings", () => {
    const comparables = part(demo, "comparables");

    expect(comparables.tables[0].caption).toBe("Sample comparables");
    expect(comparables.tables[0].columns).toContain("Sample price");
    expect(comparables.tables[0].columns).not.toContain("Listed price");
    expect(comparables.notes).toContain("Demonstration figures, not real listings.");
    expect(row(demo, "overview", "Data status").value).toBe("Demonstration data");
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
      asking: { value: 425000, text: "Asking $425,000" },
      range: { low: 420000, high: 460000, text: "Estimate range $420,000 to $460,000" },
      description: "Estimate $440,000. Asking $425,000. Estimate range $420,000 to $460,000",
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
    expect(reportTitle("12 Main St", true)).toBe("Evalative demonstration report - Sample property");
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
