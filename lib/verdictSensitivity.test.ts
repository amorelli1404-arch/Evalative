import { describe, expect, test } from "vitest";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";
import {
  MIN_COMPARABLES_FOR_ESTIMATE,
  NEXT_ACTION_LABEL,
  VERDICT_ASSUMPTION_KEYS,
  assessProperty,
  findVerdictChanges,
  listMissingInformation,
  listVerdictAssumptions,
  suggestNextAction,
  type EvidenceCompleteness,
  type MissingInformationItem,
  type ValuationBasis,
  type VerdictChange,
} from "./verdictSensitivity";

const SAMPLE_BASIS: ValuationBasis = { estimatedValue: 432215, confidence: null, isSampleData: true };
const REAL_BASIS: ValuationBasis = { estimatedValue: 432215, confidence: 0.9, isSampleData: false };

describe("assessProperty", () => {
  test("reproduces the workspace's verdict for the sample property", () => {
    const { assessment } = assessProperty(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS);

    expect(assessment.rating).toBe("avoid");
    expect(assessment.score).toBe(36);
  });
});

describe("findVerdictChanges", () => {
  test("every improving threshold really does lift the verdict, and one step short of it does not", () => {
    const changes = findVerdictChanges(DEFAULT_ASSUMPTIONS, REAL_BASIS);
    const improving = changes.filter((c) => c.direction === "improves");

    expect(improving.map((c) => c.lever).sort()).toEqual(["price", "rate", "rent"]);
    for (const change of improving) {
      const key = change.lever === "price" ? "homeValue" : change.lever === "rent" ? "monthlyRent" : "interestRatePercent";
      const at = assessProperty({ ...DEFAULT_ASSUMPTIONS, [key]: change.thresholdValue }, REAL_BASIS).assessment;
      const justShort = assessProperty({ ...DEFAULT_ASSUMPTIONS, [key]: change.previousValue }, REAL_BASIS).assessment;

      expect(at.rating).toBe(change.resultingRating);
      expect(at.rating).not.toBe("avoid");
      expect(justShort.rating).toBe("avoid");
    }
  });

  test("improving means a lower price, a higher rent and a lower rate", () => {
    const improving = findVerdictChanges(DEFAULT_ASSUMPTIONS, REAL_BASIS).filter((c) => c.direction === "improves");
    const by = Object.fromEntries(improving.map((c) => [c.lever, c]));

    expect(by.price.thresholdValue).toBeLessThan(DEFAULT_ASSUMPTIONS.homeValue);
    expect(by.rent.thresholdValue).toBeGreaterThan(DEFAULT_ASSUMPTIONS.monthlyRent);
    expect(by.rate.thresholdValue).toBeLessThan(DEFAULT_ASSUMPTIONS.interestRatePercent);
  });

  test("an Avoid has nothing that weakens it further", () => {
    const changes = findVerdictChanges(DEFAULT_ASSUMPTIONS, REAL_BASIS);

    expect(changes.filter((c) => c.direction === "weakens")).toEqual([]);
  });

  test("a Buy lists what would weaken it and nothing that improves it", () => {
    const strong = { ...DEFAULT_ASSUMPTIONS, homeValue: 360000, monthlyRent: 3000 };
    expect(assessProperty(strong, REAL_BASIS).assessment.rating).toBe("buy");

    const changes = findVerdictChanges(strong, REAL_BASIS);

    expect(changes.filter((c) => c.direction === "improves")).toEqual([]);
    const weakening = changes.filter((c) => c.direction === "weakens");
    expect(weakening.length).toBeGreaterThan(0);
    for (const change of weakening) {
      expect(change.resultingRating).not.toBe("buy");
    }
    expect(weakening.find((c) => c.lever === "price")?.thresholdValue).toBeGreaterThan(strong.homeValue);
    expect(weakening.find((c) => c.lever === "rent")?.thresholdValue).toBeLessThan(strong.monthlyRent);
  });

  test("leaves a lever out when no move inside the search range changes the verdict", () => {
    const hopeless = { ...DEFAULT_ASSUMPTIONS, homeValue: 900000, monthlyRent: 1500 };

    const changes = findVerdictChanges(hopeless, REAL_BASIS);

    expect(changes.find((c) => c.lever === "rate")).toBeUndefined();
  });

  test("does not promise a Buy when thin valuation evidence caps the verdict at Hold", () => {
    const thin: ValuationBasis = { estimatedValue: 432215, confidence: 0.3, isSampleData: false };
    const strong = { ...DEFAULT_ASSUMPTIONS, homeValue: 300000, monthlyRent: 3200 };
    expect(assessProperty(strong, thin).assessment.rating).toBe("hold");

    const improving = findVerdictChanges(strong, thin).filter((c) => c.direction === "improves");

    expect(improving).toEqual([]);
  });
});

describe("VERDICT_ASSUMPTION_KEYS", () => {
  test("every figure left off the list leaves the score and rating untouched when it moves", () => {
    const listed: readonly string[] = VERDICT_ASSUMPTION_KEYS;
    const unlisted = (Object.keys(DEFAULT_ASSUMPTIONS) as (keyof PropertyAssumptions)[]).filter((key) => !listed.includes(key));
    const baseline = assessProperty(DEFAULT_ASSUMPTIONS, REAL_BASIS).assessment;

    expect(unlisted.sort()).toEqual([
      "annualAppreciationPercent",
      "annualCostInflationPercent",
      "annualRentGrowthPercent",
      "holdingYears",
      "livingAreaSqft",
      "sellingCostPercent",
    ]);
    for (const key of unlisted) {
      const moved = assessProperty({ ...DEFAULT_ASSUMPTIONS, [key]: DEFAULT_ASSUMPTIONS[key] * 2 + 1 }, REAL_BASIS).assessment;
      expect(moved).toEqual(baseline);
    }
  });

  test("every figure on the list changes at least one figure the assessment is built from", () => {
    const baseline = assessProperty(DEFAULT_ASSUMPTIONS, REAL_BASIS);

    for (const key of VERDICT_ASSUMPTION_KEYS) {
      const moved = assessProperty({ ...DEFAULT_ASSUMPTIONS, [key]: DEFAULT_ASSUMPTIONS[key] * 1.5 + 5 }, REAL_BASIS);
      const changed =
        moved.assessment.score !== baseline.assessment.score ||
        moved.baseCase.cashOnCashReturnPercent !== baseline.baseCase.cashOnCashReturnPercent ||
        moved.yields.dscr !== baseline.yields.dscr;
      expect(changed, key).toBe(true);
    }
  });
});

describe("listVerdictAssumptions", () => {
  test("lists each verdict input once, with its current value and unit", () => {
    const list = listVerdictAssumptions(DEFAULT_ASSUMPTIONS);

    expect(list.map((a) => a.key)).toEqual([...VERDICT_ASSUMPTION_KEYS]);
    expect(list.find((a) => a.key === "homeValue")).toEqual({ key: "homeValue", value: 425000, unit: "currency", origin: "default" });
    expect(list.find((a) => a.key === "monthlyRent")?.unit).toBe("currency_per_month");
    expect(list.find((a) => a.key === "loanTermYears")?.unit).toBe("years");
  });

  test("marks a value the user changed as entered", () => {
    const list = listVerdictAssumptions({ ...DEFAULT_ASSUMPTIONS, monthlyRent: 2650 });

    expect(list.find((a) => a.key === "monthlyRent")?.origin).toBe("entered");
    expect(list.find((a) => a.key === "downPaymentPercent")?.origin).toBe("default");
  });

  test("marks price and rate as live only while they still equal the figures the property supplied", () => {
    const seeded = { ...DEFAULT_ASSUMPTIONS, homeValue: 512000, interestRatePercent: 6.82 };

    const untouched = listVerdictAssumptions(seeded, { homeValue: 512000, interestRatePercent: 6.82 });
    const edited = listVerdictAssumptions({ ...seeded, homeValue: 495000 }, { homeValue: 512000, interestRatePercent: 6.82 });

    expect(untouched.find((a) => a.key === "homeValue")?.origin).toBe("live");
    expect(untouched.find((a) => a.key === "interestRatePercent")?.origin).toBe("live");
    expect(edited.find((a) => a.key === "homeValue")?.origin).toBe("entered");
  });

  test("treats a missing live figure as no live data", () => {
    const list = listVerdictAssumptions(DEFAULT_ASSUMPTIONS, { homeValue: null });

    expect(list.every((a) => a.origin !== "live")).toBe(true);
  });
});

const COMPLETE_EVIDENCE: EvidenceCompleteness = {
  status: "synced",
  askingPrice: 410000,
  estimatedValue: 432000,
  confidence: 0.9,
  rangeLow: 415000,
  rangeHigh: 450000,
  usingRealAvm: true,
  compRange: { count: 5 },
};
const SAMPLE_EVIDENCE: EvidenceCompleteness = {
  status: "sample",
  askingPrice: 425000,
  estimatedValue: 432215,
  confidence: null,
  rangeLow: null,
  rangeHigh: null,
  usingRealAvm: false,
  compRange: { count: 5 },
};
const COMPLETE_ASSUMPTIONS: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS, monthlyRent: 2450, vacancyPercent: 5, managementPercent: 8, closingCostPercent: 3 };
const keysOf = (items: MissingInformationItem[]) => items.map((i) => i.key);

describe("listMissingInformation", () => {
  test("is empty when the property is loaded, fully valued and every cost is entered", () => {
    const items = listMissingInformation({ evidence: COMPLETE_EVIDENCE, assumptions: COMPLETE_ASSUMPTIONS, rentEstimate: 2500 });

    expect(items).toEqual([]);
  });

  test("says so when a real property still has the starting rent", () => {
    const items = listMissingInformation({
      evidence: COMPLETE_EVIDENCE, assumptions: { ...COMPLETE_ASSUMPTIONS, monthlyRent: DEFAULT_ASSUMPTIONS.monthlyRent }, rentEstimate: 1850,
    });

    expect(items.map((i) => i.label)).toEqual(["Rent is still the starting figure"]);
    expect(items[0].whyItMatters).toContain("$1,850");
  });

  test("leads with the missing property for the sample, and flags the default zero costs", () => {
    const items = listMissingInformation({ evidence: SAMPLE_EVIDENCE, assumptions: DEFAULT_ASSUMPTIONS });

    expect(keysOf(items)).toEqual(["no_property", "rent_unverified", "no_vacancy_allowance", "no_management_cost", "no_closing_costs"]);
    expect(items[0].tab).toBe("properties");
  });

  test("reports a update that is pending or failed instead of a missing property", () => {
    const base = { assumptions: COMPLETE_ASSUMPTIONS, rentEstimate: 2500 };

    const pending = listMissingInformation({ ...base, evidence: { ...SAMPLE_EVIDENCE, status: "syncing" } });
    const failed = listMissingInformation({ ...base, evidence: { ...SAMPLE_EVIDENCE, status: "failed" } });

    expect(keysOf(pending)).toEqual(["sync_pending"]);
    expect(keysOf(failed)).toEqual(["sync_failed"]);
  });

  test("does not say an own home's figures describe the sample, only that it has no comparables", () => {
    const [first] = listMissingInformation({ evidence: SAMPLE_EVIDENCE, assumptions: COMPLETE_ASSUMPTIONS, hasOwnFigures: true });

    expect(first.key).toBe("no_property");
    expect(first.whyItMatters).toContain("no comparables");
    expect(first.whyItMatters).not.toContain("describes the sample property");
  });

  test("says when a loaded property has no computer estimate and the estimate rests on similar homes", () => {
    const evidence: EvidenceCompleteness = { ...COMPLETE_EVIDENCE, usingRealAvm: false, confidence: null, rangeLow: null, rangeHigh: null };

    const items = listMissingInformation({ evidence, assumptions: COMPLETE_ASSUMPTIONS, rentEstimate: 2500 });

    expect(keysOf(items)).toEqual(["no_avm"]);
  });

  test("flags a computer estimate that came without a range or a confidence", () => {
    const evidence: EvidenceCompleteness = { ...COMPLETE_EVIDENCE, rangeHigh: null, confidence: null };

    const items = listMissingInformation({ evidence, assumptions: COMPLETE_ASSUMPTIONS, rentEstimate: 2500 });

    expect(keysOf(items)).toEqual(["no_avm_range", "no_avm_confidence"]);
  });

  test("flags no estimate at all, and too few similar homes, when none are included", () => {
    const evidence: EvidenceCompleteness = { ...SAMPLE_EVIDENCE, status: "synced", estimatedValue: null, compRange: null };

    const items = listMissingInformation({ evidence, assumptions: COMPLETE_ASSUMPTIONS, rentEstimate: 2500 });

    expect(keysOf(items)).toEqual(["no_estimate", "few_comparables"]);
    expect(items.every((i) => i.tab === "cma")).toBe(true);
  });

  test("counts similar homes against the documented minimum", () => {
    const at = { ...COMPLETE_EVIDENCE, compRange: { count: MIN_COMPARABLES_FOR_ESTIMATE } };
    const below = { ...COMPLETE_EVIDENCE, compRange: { count: MIN_COMPARABLES_FOR_ESTIMATE - 1 } };
    const base = { assumptions: COMPLETE_ASSUMPTIONS, rentEstimate: 2500 };

    expect(keysOf(listMissingInformation({ ...base, evidence: at }))).toEqual([]);
    expect(keysOf(listMissingInformation({ ...base, evidence: below }))).toEqual(["few_comparables"]);
  });

  test("notices an asking price that is still the computer estimate", () => {
    const evidence = { ...COMPLETE_EVIDENCE, askingPrice: COMPLETE_EVIDENCE.estimatedValue as number };

    const items = listMissingInformation({ evidence, assumptions: COMPLETE_ASSUMPTIONS, rentEstimate: 2500 });

    expect(keysOf(items)).toEqual(["asking_price_not_entered"]);
  });

  test("reports no rent rather than unverified rent when none is entered, and each cost left at zero", () => {
    const assumptions = { ...COMPLETE_ASSUMPTIONS, monthlyRent: 0, annualInsurance: 0, annualPropertyTaxPercent: 0 };

    const items = listMissingInformation({ evidence: COMPLETE_EVIDENCE, assumptions });

    expect(keysOf(items)).toEqual(["no_rent", "no_insurance_cost", "no_property_tax"]);
  });

  test("never states a dollar figure of its own", () => {
    const items = listMissingInformation({
      evidence: { ...SAMPLE_EVIDENCE, estimatedValue: null, compRange: null },
      assumptions: { ...DEFAULT_ASSUMPTIONS, monthlyRent: 0 },
    });

    expect(items.length).toBeGreaterThan(0);
    for (const i of items) expect(`${i.label} ${i.whyItMatters}`).not.toMatch(/\$/);
  });
});

// Every tab a suggestion or a gap may point to must be a real view of the dashboard.
const KNOWN_TABS = ["properties", "valuation", "cma", "financial", "rental", "simulator"];

describe("suggestNextAction", () => {
  const assessed = (assumptions: PropertyAssumptions, basis: ValuationBasis) => ({
    assessment: assessProperty(assumptions, basis).assessment,
    changes: findVerdictChanges(assumptions, basis),
  });

  test("asks for the real address first while the workspace shows the sample", () => {
    const action = suggestNextAction({ ...assessed(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS), missing: [], status: "sample" });

    expect(action.kind).toBe("connect_property");
    expect(action.tab).toBe("properties");
    expect(action.change).toBeNull();
  });

  test("keeps the plain sample wording when no own figures are given", () => {
    const action = suggestNextAction({ ...assessed(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS), missing: [], status: "sample" });

    expect(action.text).toBe("Connect the property's address. This verdict describes the sample property.");
  });

  test("does not ask for an address while none can be looked up", () => {
    const action = suggestNextAction({ ...assessed(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS), missing: [], status: "sample", canConnect: false });

    expect(action.kind).toBe("use_own_figures");
    expect(action.tab).toBe("properties");
    expect(action.text).not.toMatch(/connect|address/i);
  });

  test.each([
    { monthlyCashFlow: -412.4, kind: "review_assumptions", tab: "financial", says: "$412 short" },
    { monthlyCashFlow: -0.3, kind: "stress_test", tab: "simulator", says: "just covers" },
    { monthlyCashFlow: 0, kind: "stress_test", tab: "simulator", says: "just covers" },
    { monthlyCashFlow: 250, kind: "stress_test", tab: "simulator", says: "$250" },
  ])("for a home on the user's own figures, reads only its cash flow ($monthlyCashFlow)", ({ monthlyCashFlow, kind, tab, says }) => {
    const input = assessed(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS);

    const action = suggestNextAction({ ...input, missing: [], status: "sample", ownFigures: { monthlyCashFlow } });

    expect(action).toMatchObject({ kind, tab, change: null });
    expect(action.text).toContain(says);
    expect(action.text).toContain("no comparables for this home yet");
  });

  test("asks for the price and rent while both are still starting figures", () => {
    const action = suggestNextAction({ ...assessed(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS), missing: [], status: "sample", ownFigures: { monthlyCashFlow: -900, missing: ["price", "rent"] } });

    expect(action.kind).toBe("review_assumptions");
    expect(action.text).toContain("starting figures");
    expect(action.text).not.toMatch(/your figures|\$/i);
  });

  test.each(["price", "rent"] as const)("asks only for the %s when the other was entered, and gives no cash flow", (figure) => {
    const { text } = suggestNextAction({ ...assessed(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS), missing: [], status: "sample", ownFigures: { monthlyCashFlow: -900, missing: [figure] } });
    expect(text).toBe(`Enter this property's ${figure}. It is still the model's starting figure.`);
  });

  test("never turns own figures into a price, rent or rate target", () => {
    const input = assessed(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS);
    expect(input.changes.length).toBeGreaterThan(0);

    for (const monthlyCashFlow of [-900, 0, 900]) {
      const action = suggestNextAction({ ...input, missing: [], status: "sample", ownFigures: { monthlyCashFlow } });
      expect(["negotiate_price", "verify_rent", "review_financing"]).not.toContain(action.kind);
      for (const change of input.changes) expect(action.text).not.toContain(change.thresholdValue.toLocaleString("en-US"));
    }
  });

  test("has a button label for the action it returns", () => {
    const action = suggestNextAction({ ...assessed(DEFAULT_ASSUMPTIONS, REAL_BASIS), missing: [], status: "synced" });

    expect(NEXT_ACTION_LABEL[action.kind]).toBe("Try another price");
  });

  test("does not act on a verdict whose property data is still loading or failed to load", () => {
    const input = { ...assessed(DEFAULT_ASSUMPTIONS, REAL_BASIS), missing: [] };

    expect(suggestNextAction({ ...input, status: "syncing" }).kind).toBe("wait_for_sync");
    expect(suggestNextAction({ ...input, status: "failed" }).kind).toBe("retry_sync");
  });

  test("sends a verdict capped by thin valuation evidence to the valuation section", () => {
    const thin: ValuationBasis = { estimatedValue: 432215, confidence: 0.3, isSampleData: false };
    const strong = { ...DEFAULT_ASSUMPTIONS, homeValue: 300000, monthlyRent: 3200 };

    const action = suggestNextAction({ ...assessed(strong, thin), missing: [], status: "synced" });

    expect(action.kind).toBe("check_valuation");
    expect(action.tab).toBe("valuation");
    expect(action.text).toContain("too little evidence");
  });

  test("does not mention a Buy when the evidence is thin but the verdict was not capped", () => {
    const thin: ValuationBasis = { estimatedValue: 432215, confidence: 0.3, isSampleData: false };

    const action = suggestNextAction({ ...assessed(DEFAULT_ASSUMPTIONS, thin), missing: [], status: "synced" });

    expect(action.kind).toBe("check_valuation");
    expect(action.text).not.toContain("Buy");
  });

  test("for an Avoid, suggests the price at which the same assessment reads better", () => {
    const input = assessed(DEFAULT_ASSUMPTIONS, REAL_BASIS);
    const price = input.changes.find((c) => c.lever === "price" && c.direction === "improves") as VerdictChange;

    const action = suggestNextAction({ ...input, missing: [], status: "synced" });

    expect(action.kind).toBe("negotiate_price");
    expect(action.tab).toBe("financial");
    expect(action.change).toBe(price);
    expect(action.text).toContain(price.thresholdValue.toLocaleString("en-US"));
    expect(action.text).toContain((DEFAULT_ASSUMPTIONS.homeValue - price.thresholdValue).toLocaleString("en-US"));
    expect(assessProperty({ ...DEFAULT_ASSUMPTIONS, homeValue: price.thresholdValue }, REAL_BASIS).assessment.rating).toBe(price.resultingRating);
  });

  test("falls back to rent, then to the mortgage rate, when price is not among the improving changes", () => {
    const input = assessed(DEFAULT_ASSUMPTIONS, REAL_BASIS);
    const withoutPrice = input.changes.filter((c) => c.lever !== "price");
    const rateOnly = input.changes.filter((c) => c.lever === "rate");

    const rent = suggestNextAction({ assessment: input.assessment, changes: withoutPrice, missing: [], status: "synced" });
    const rate = suggestNextAction({ assessment: input.assessment, changes: rateOnly, missing: [], status: "synced" });

    expect(rent.kind).toBe("verify_rent");
    expect(rent.tab).toBe("rental");
    expect(rent.change?.lever).toBe("rent");
    expect(rate.kind).toBe("review_financing");
    expect(rate.change?.lever).toBe("rate");
  });

  test("for a Buy, suggests a what-if test and carries the nearest change that would weaken it", () => {
    const strong = { ...DEFAULT_ASSUMPTIONS, homeValue: 360000, monthlyRent: 3000 };
    const input = assessed(strong, REAL_BASIS);
    const weakening = input.changes.filter((c) => c.direction === "weakens");
    const move = (c: VerdictChange) => Math.abs(c.thresholdValue - c.currentValue) / c.currentValue;

    const action = suggestNextAction({ ...input, missing: [], status: "synced" });

    expect(action.kind).toBe("stress_test");
    expect(action.tab).toBe("simulator");
    expect(action.change).not.toBeNull();
    for (const c of weakening) expect(move(action.change as VerdictChange)).toBeLessThanOrEqual(move(c));
  });

  test("with nothing in reach that changes the verdict, points at the first gap in the information", () => {
    const { assessment } = assessProperty(DEFAULT_ASSUMPTIONS, REAL_BASIS);
    const missing = listMissingInformation({ evidence: COMPLETE_EVIDENCE, assumptions: DEFAULT_ASSUMPTIONS });

    const action = suggestNextAction({ assessment, changes: [], missing, status: "synced" });

    expect(action.kind).toBe("fill_gap");
    expect(action.tab).toBe(missing[0].tab);
    expect(action.text).toContain(missing[0].whyItMatters);
  });

  test("with no change in reach and nothing missing, suggests reviewing the figures", () => {
    const { assessment } = assessProperty(DEFAULT_ASSUMPTIONS, REAL_BASIS);

    const action = suggestNextAction({ assessment, changes: [], missing: [], status: "synced" });

    expect(action.kind).toBe("review_assumptions");
    expect(action.tab).toBe("financial");
  });

  test("only ever points at a section that exists", () => {
    const strong = { ...DEFAULT_ASSUMPTIONS, homeValue: 360000, monthlyRent: 3000 };
    const thin: ValuationBasis = { estimatedValue: 432215, confidence: 0.3, isSampleData: false };
    const actions = [
      suggestNextAction({ ...assessed(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS), missing: [], status: "sample" }),
      suggestNextAction({ ...assessed(DEFAULT_ASSUMPTIONS, REAL_BASIS), missing: [], status: "synced" }),
      suggestNextAction({ ...assessed(strong, REAL_BASIS), missing: [], status: "synced" }),
      suggestNextAction({ ...assessed(strong, thin), missing: [], status: "synced" }),
    ];
    const gaps = listMissingInformation({
      evidence: { ...SAMPLE_EVIDENCE, estimatedValue: null, compRange: null },
      assumptions: { ...DEFAULT_ASSUMPTIONS, monthlyRent: 0 },
    });

    for (const tab of [...actions.map((a) => a.tab), ...gaps.map((g) => g.tab)]) expect(KNOWN_TABS).toContain(tab);
  });
});

describe("sample data and the verdict", () => {
  const STRONG: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS, homeValue: 300000, monthlyRent: 3200 };

  test("a would-be Buy on the sample property is reported as hold, capped, with the sample reason", () => {
    const real = assessProperty(STRONG, REAL_BASIS).assessment;

    const sample = assessProperty(STRONG, SAMPLE_BASIS).assessment;

    expect(real.rating).toBe("buy");
    expect(sample.rating).toBe("hold");
    expect(sample.isCapped).toBe(true);
    expect(sample.capReason).toContain("example figures");
    expect(sample.score).toBe(real.score);
  });

  test("no price, rent or rate move is reported as reaching Buy on the sample property", () => {
    const changes = findVerdictChanges(DEFAULT_ASSUMPTIONS, SAMPLE_BASIS);

    expect(changes.every((change) => change.resultingRating !== "buy")).toBe(true);
  });

  test("real data is unchanged: the same strong property is a Buy and not capped", () => {
    const real = assessProperty(STRONG, REAL_BASIS).assessment;

    expect(real.rating).toBe("buy");
    expect(real.isCapped).toBe(false);
    expect(real.capReason).toBeNull();
  });

  test("the next step for a sample-capped verdict gives the sample reason, not thin evidence", () => {
    const assessed = assessProperty(STRONG, SAMPLE_BASIS);

    const action = suggestNextAction({ assessment: assessed.assessment, changes: [], missing: [], status: "synced" });

    expect(action.kind).toBe("check_valuation");
    expect(action.text).toContain("example figures");
    expect(action.text).not.toContain("too little");
  });
});
