import { describe, expect, it } from "vitest";
import { decideSellVsRent } from "../decisions";
import { readKitchenPlan, type KitchenPlan } from "../kitchenRenovation/planStorage";
import { DEFAULT_ASSUMPTIONS, calculateFinancing, toFinancingInputs, toInvestmentScenarioInputs, type PropertyAssumptions } from "../premiumTypes";
import { customProject, defaultPlanProjects, withCost, withValueAdded } from "../renovationPlan";
import { buildRiskScenarios, projectHorizons } from "../riskScenarios";
import { viewOf } from "../workspaceNav";
import { buildAnswer } from "./buildAnswer";
import { money } from "./figures";
import { paramControl, resolveParams } from "./params";
import { QUESTION_IDS, type AdvisorAnswer, type AdvisorContext, type AdvisorEvidence, type HomeKind, type QuestionId, type QuestionParams } from "./types";

const OWN_FIGURES: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS, homeValue: 310_000, monthlyRent: 2_100, downPaymentPercent: 35 };
const EVIDENCE: AdvisorEvidence = {
  estimatedValue: 418_000, confidencePercent: null, rangeLow: null, rangeHigh: null, asOf: null, compEstimate: 418_000, compCount: 5,
  usingRealAvm: false, isStartingPrice: false, isStartingArea: false, isPriceFromValuation: false,
};

function context(kind: HomeKind, change: Partial<AdvisorContext> = {}): AdvisorContext {
  return {
    kind, tier: "max", confirmed: [], assumptions: kind === "sample" ? DEFAULT_ASSUMPTIONS : OWN_FIGURES, live: {},
    limits: { years: { min: 1, max: 40 }, rate: { min: 0, max: 30 } },
    evidence: EVIDENCE, isLoading: false, loadError: null, comparison: null, purchasePrice: null, rentEstimate: null, rentListings: null,
    listings: [], relevance: { subject: { sqft: 1900, bedrooms: 3, bathrooms: 2 }, today: new Date("2026-12-01T00:00:00Z") },
    assessment: { rating: "hold", isCapped: false, capReason: null }, verdictChanges: [], missing: [],
    kitchenPlan: null, renovationProjects: defaultPlanProjects(), renovationMonths: 3,
    ...change,
  };
}

const untouched = (kind: HomeKind = "own"): AdvisorContext => context(kind, { assumptions: DEFAULT_ASSUMPTIONS, evidence: { ...EVIDENCE, isStartingPrice: true, isStartingArea: true } });
const synced = (change: Partial<AdvisorContext> = {}): AdvisorContext =>
  context("synced", { evidence: { ...EVIDENCE, estimatedValue: 330_000, usingRealAvm: true, rangeLow: 310_000, rangeHigh: 350_000, confidencePercent: 82, asOf: "2026-12-10" }, ...change });
const ask = (id: QuestionId, ctx: AdvisorContext, params: QuestionParams = {}) => buildAnswer({ id, params }, ctx);
const figure = (answer: AdvisorAnswer, label: RegExp) => answer.figures.find((entry) => label.test(entry.label))?.value;
const textOf = (answer: AdvisorAnswer) => JSON.stringify(answer);

function kitchenPlan(change: Partial<KitchenPlan> = {}): KitchenPlan {
  const stored = JSON.stringify({ measurements: { floorAreaSqFt: 150, cabinetRunFt: 20 }, ...change });
  return readKitchenPlan({ getItem: () => stored, setItem: () => undefined }, "x") as KitchenPlan;
}

describe("every answer", () => {
  const contexts: [string, AdvisorContext][] = [
    ["sample", context("sample")], ["own", context("own")], ["own, untouched", untouched()], ["synced", synced()],
    ["loaded, untouched", untouched("synced")], ["syncing", untouched("syncing")], ["failed", context("failed")], ["pro", context("own", { tier: "pro" })],
  ];

  it.each(contexts)("is complete, plain and free of broken numbers: %s", (_name, ctx) => {
    for (const id of QUESTION_IDS) {
      const answer = ask(id, ctx);
      expect(answer.headline).toMatch(/\.$/);
      expect(answer.gaps.length).toBeGreaterThan(0);
      expect(answer.actions.length).toBeGreaterThan(0);
      expect(answer.actions.length).toBeLessThanOrEqual(2);
      expect(answer.followUps.map((next) => next.id)).not.toContain(id);
      expect(textOf(answer)).not.toMatch(/NaN|undefined|Infinity|\u2014|\.\./);
      if (answer.status === "missing" || answer.status === "locked") expect(answer.method).toBeNull();
    }
  });

  it("labels everything about the sample home as sample", () => {
    for (const id of QUESTION_IDS) {
      const answer = ask(id, context("sample"));
      expect(answer.isSample).toBe(true);
      expect(answer.gaps[0]).toContain("sample home");
      expect(answer.assumptions.every(({ source }) => source !== "entered" && source !== "starting" && source !== "live")).toBe(true);
      expect(answer.sources.some(({ name, kind }) => kind === "data" || /RentCast/.test(name))).toBe(false);
      if (answer.status === "answered" || answer.status === "partial") expect(answer.headline).toMatch(/^Sample home\./);
    }
  });

  it("gives no figure worked out from a home's untouched starting price or rent", () => {
    for (const kind of ["own", "synced", "syncing", "failed"] as const) {
      for (const id of ["equity", "sell_later", "price_change", "rate_change", "rent", "sell_or_rent", "verdict"] as const) {
        const answer = ask(id, untouched(kind));
        expect(answer.status).toBe("missing");
        expect(answer.figures).toEqual([]);
      }
    }
  });
});

describe("value", () => {
  it("calls an own home's price the price entered, never a valuation, and hides the sample estimate", () => {
    const answer = ask("value", context("own"));
    expect(answer.headline).toContain("no valuation");
    expect(answer.headline).toContain("$310,000 you entered");
    expect(textOf(answer)).not.toContain("418,000");
  });

  it("does not show a starting price as entered", () => {
    const answer = ask("value", untouched());
    expect(answer.status).toBe("missing");
    expect(answer.gaps[0]).toContain("starting figure");
  });

  it("gives a loaded home's valuation with range, confidence and date", () => {
    const answer = ask("value", synced());
    expect(answer.headline).toContain("$330,000");
    expect(figure(answer, /^Range/)).toBe("$310,000 to $350,000");
    expect(answer.sources[0]).toMatchObject({ name: "RentCast computer estimate", asOf: "2026-12-10", kind: "data" });
  });

  it("will not scale similar homes by an unknown living area", () => {
    const answer = ask("value", context("synced", { evidence: { ...EVIDENCE, isStartingArea: true } }));
    expect(answer.status).toBe("missing");
    expect(textOf(answer)).not.toContain("418,000");
  });
});

describe("value change", () => {
  const comparison = { currentValue: 330_000, previousValue: 320_000, previousAsOf: "2026-06-10", changeAmount: 10_000, changePercent: 3.125, direction: "up" as const };

  it("compares two real valuations", () => {
    expect(ask("value_change", synced({ comparison })).headline).toBe("Yes, the valuation is up $10,000 (+3.1%) since Jun 10, 2026.");
  });

  it("never reports one for a home without valuations", () => {
    const answer = ask("value_change", context("own", { comparison, purchasePrice: 250_000 }));
    expect(answer.status).toBe("missing");
    expect(figure(answer, /Between/)).toBe("+$60,000 (+24.0%)");
    expect(answer.gaps.join(" ")).toContain("not a change in valuation");
  });
});

describe("comparables", () => {
  const listing = (formatted_address: string, distance_miles: number, bedrooms: number) =>
    ({ formatted_address, distance_miles, bedrooms, bathrooms: 2, square_footage: 1900, listing_price: 300_000, listed_date: "2026-11-20", correlation: 0.95 });
  const listings = [listing("Far St", 3, 5), listing("Near St", 0.3, 3), listing("Middle St", 0.4, 3), listing("Last St", 9, 1)];

  it("puts close matches first and shows three", () => {
    const answer = ask("comparables", synced({ listings }));
    expect(answer.items?.entries.map(({ title }) => title)).toEqual(["Near St", "Middle St", "Far St"]);
  });

  it("never names sample listings for the user's own home", () => {
    const answer = ask("comparables", context("own", { listings }));
    expect(answer.status).toBe("missing");
    expect(textOf(answer)).not.toContain("Near St");
  });
});

describe("rent", () => {
  it("uses the entered rent, says it is unchecked and matches the financing engine", () => {
    const answer = ask("rent", context("own"));
    expect(answer.status).toBe("partial");
    expect(answer.headline).toContain("$2,100 a month you entered");
    expect(figure(answer, /Left each month/)?.replace(/[^\d]/g, "")).toBe(String(Math.abs(Math.round(calculateFinancing(toFinancingInputs(OWN_FIGURES)).monthlyRentalYield))));
    expect(answer.gaps[0]).toContain("no market rent");
  });

  it("never says the reader entered a rent that is the estimate itself", () => {
    const rentEstimate = { value: 2_650, asOf: "2026-12-24", confidence: null };
    const ctx = synced({ rentEstimate, live: { monthlyRent: 2_650 }, assumptions: { ...OWN_FIGURES, monthlyRent: 2_650 } });

    expect(textOf(ask("rent", ctx))).toContain("$2,650");
    expect(textOf(ask("rent", ctx))).not.toContain("Rent you entered");
    expect(textOf(ask("rent", { ...ctx, assumptions: { ...ctx.assumptions, monthlyRent: 2_900 } }))).toContain("Rent you entered");
  });

  it("prefers a live estimate, dated", () => {
    const answer = ask("rent", synced({ rentEstimate: { value: 2_350, asOf: "2026-12-01", confidence: 0.8 } }));
    expect(answer.headline).toContain("$2,350");
    expect(answer.sources[0].asOf).toBe("2026-12-01");
  });

  it("ignores a sample estimate that reaches an own home", () => {
    expect(textOf(ask("rent", context("own", { rentEstimate: { value: 9_999, asOf: null, confidence: null } })))).not.toContain("9,999");
  });
});

describe("projections", () => {
  it("sells and builds equity exactly as the projection engine does", () => {
    const [point] = projectHorizons(toInvestmentScenarioInputs(OWN_FIGURES), [5]);
    expect(figure(ask("equity", context("own"), { years: 5 }), /^Equity in/)).toBe(money(point.equity));
    const sale = ask("sell_later", context("own"), { years: 5 });
    expect(figure(sale, /^Projected sale/)).toBe(money(point.propertyValue));
    expect(figure(sale, /^Profit/)?.replace("+", "")).toBe(money(point.netIfSold));
  });

  it("leaves rent-based lines out while the rent is a starting figure", () => {
    const answer = ask("sell_later", context("own", { assumptions: { ...OWN_FIGURES, monthlyRent: DEFAULT_ASSUMPTIONS.monthlyRent } }), { years: 5 });
    expect(answer.status).toBe("partial");
    expect(figure(answer, /Profit|cash flow/)).toBeUndefined();
    expect(answer.gaps.join(" ")).toContain("starting figure of $2,400");
  });

  it("says when the loan is the model's, not the user's", () => {
    const answer = ask("equity", context("own", { assumptions: { ...OWN_FIGURES, downPaymentPercent: 20 } }), { years: 5 });
    expect(answer.status).toBe("partial");
    expect(answer.headline).toMatch(/^With the model's starting loan/);
  });

  it("does not take a changed rate for the amount owed", () => {
    const assumptions = { ...OWN_FIGURES, downPaymentPercent: 20, interestRatePercent: 7 };
    const answer = ask("equity", context("own", { assumptions }), { years: 5 });
    expect(answer.headline).toMatch(/^With the model's starting loan/);
    expect(answer.gaps.join(" ")).toContain("The loan amount has not been entered");
    expect(ask("equity", context("own", { assumptions, confirmed: ["downPaymentPercent"] }), { years: 5 }).headline).toMatch(/^Equity/);
  });

  it("names the closing costs and renovation budget behind the profit line", () => {
    const answer = ask("sell_later", context("own", { assumptions: { ...OWN_FIGURES, closingCostPercent: 5, renovationBudget: 50_000 } }), { years: 5 });
    expect(answer.assumptions.map(({ label }) => label)).toEqual(expect.arrayContaining(["Closing costs, share of price", "Renovation budget"]));
    expect(answer.gaps.join(" ")).toContain("renovation budget is counted as a cost");
  });

  it("never says less than the loan, by $0, when a fall takes the whole down payment", () => {
    for (let homeValue = 100_000; homeValue <= 900_000; homeValue += 5_000) {
      for (const down of [0, 5, 10, 15, 20, 35]) {
        const answer = ask("price_change", context("own", { assumptions: { ...OWN_FIGURES, homeValue, downPaymentPercent: down } }), { percent: -down });
        expect(answer.headline).toMatch(/leave no equity\.$/);
        expect(figure(answer, /^Equity after/)).toBe("$0");
      }
    }
  });

  it("warns a Pro user before a button that leads to a Max view", () => {
    for (const id of QUESTION_IDS) {
      for (const { label, tab } of ask(id, context("own", { tier: "pro" })).actions) {
        if (viewOf(tab)?.maxOnly) expect(label).toContain("Max");
      }
    }
  });

  it("agrees with the workspace's 10% fall what-if test", () => {
    const stress = buildRiskScenarios(toInvestmentScenarioInputs(OWN_FIGURES)).find(({ id }) => id === "value_fall");
    const answer = ask("price_change", context("own"), { percent: -10 });
    expect(figure(answer, /Change in total profit/)).toBe(money(stress?.netProfitChange ?? 0));
    expect(figure(answer, /^Value after/)).toBe("$279,000");
  });

  it("agrees with the workspace's one point rate test, and takes a named rate", () => {
    const stress = buildRiskScenarios(toInvestmentScenarioInputs(OWN_FIGURES)).find(({ id }) => id === "rate_rise");
    const answer = ask("rate_change", context("own"), { points: 1 });
    expect(figure(answer, /at the new rate/)?.replace("+", "")).toBe(money(stress?.monthlyCashFlow ?? 0));
    expect(ask("rate_change", context("own"), { targetRate: 7.5 }).figures).toEqual(answer.figures);
    expect(ask("rate_change", context("own"), { targetRate: 6 }).title).toContain("down by 0.5 points");
  });

  it("says when price growth is the model's, not the user's", () => {
    expect(ask("equity", context("own"), { years: 5 }).gaps.join(" ")).toContain("4.2% is the model's starting figure");
    const entered = ask("equity", context("own", { assumptions: { ...OWN_FIGURES, annualAppreciationPercent: 3 } }), { years: 5 });
    expect(entered.status).toBe("answered");
    expect(entered.gaps.join(" ")).not.toContain("starting figure");
  });

  it("changes nothing for a home without a loan", () => {
    expect(ask("rate_change", context("own", { assumptions: { ...OWN_FIGURES, downPaymentPercent: 100 } })).headline).toContain("no loan");
  });

  it("works the answer out again from changed figures", () => {
    const more = ask("equity", context("own", { assumptions: { ...OWN_FIGURES, homeValue: 400_000 } }), { years: 5 });
    expect(more.headline).not.toBe(ask("equity", context("own"), { years: 5 }).headline);
  });
});

describe("numbers in a question", () => {
  const ctx = context("own");
  it("pulls an unsupported number in and says so", () => {
    expect(resolveParams("sell_later", { years: 90 }, ctx)).toMatchObject({ params: { years: 40 }, notes: [expect.stringContaining("1 to 40 years")] });
    expect(resolveParams("sell_later", { years: 0 }, ctx).params.years).toBe(1);
    expect(resolveParams("price_change", { percent: -100 }, ctx).params.percent).toBe(-90);
    expect(resolveParams("rate_change", { points: 50 }, ctx).params.points).toBe(23.5);
  });

  it("names the default it used", () => {
    expect(resolveParams("sell_later", {}, ctx)).toMatchObject({ params: { years: 7 }, notes: [expect.stringContaining("7 years")] });
    expect(resolveParams("equity", { years: Number.NaN }, ctx).params.years).toBe(7);
  });

  it("offers a field only where there is a number to change", () => {
    expect(paramControl("value", {}, ctx)).toBeNull();
    expect(paramControl("equity", { years: 3 }, ctx)).toMatchObject({ value: 3, min: 1, max: 40 });
    expect(paramControl("rate_change", {}, ctx)?.toParams(2)).toEqual({ points: 2 });
  });
});

describe("renovation", () => {
  it("gives only published averages without a plan", () => {
    const answer = ask("kitchen", context("own"));
    expect(answer.headline).toMatch(/96\.1%.*49\.5%/);
    expect(answer.gaps[0]).toContain("No kitchen plan");
  });

  it("weighs a saved plan at the published rate for its kind of remodel", () => {
    const answer = ask("kitchen", context("own", { kitchenPlan: kitchenPlan() }));
    const [cost, added] = [figure(answer, /^Expected cost/), figure(answer, /^Value it may add/)].map((text) => Number(text?.replace(/[^\d]/g, "")));
    const share = Number(answer.assumptions.find(({ source }) => source === "published")?.value.replace("%", ""));
    expect(added / cost).toBeCloseTo(share / 100, 3);
  });

  it("uses the user's own after-work value when there is one", () => {
    const answer = ask("kitchen", context("own", { kitchenPlan: kitchenPlan({ afterValue: 340_000 }) }));
    expect(figure(answer, /^Value it may add/)).toBe("+$30,000");
    expect(answer.assumptions.some(({ source }) => source === "published")).toBe(false);
  });

  it("does not price a kitchen nobody measured", () => {
    const answer = ask("kitchen", context("own", { kitchenPlan: kitchenPlan({ measurements: {} }) }));
    expect(textOf(answer)).not.toContain("NaN");
  });

  it("adds up the picked projects, and leaves carrying costs out without a price", () => {
    const projects = [withValueAdded(withCost(customProject("own-1", "Paint"), 5_000), 9_000)];
    const planned = ask("renovation_plan", context("own", { renovationProjects: projects, renovationMonths: 0 }));
    expect(figure(planned, /^Left after/)).toBe("+$3,370");
    const unpriced = ask("renovation_plan", { ...untouched(), renovationProjects: projects });
    expect(figure(unpriced, /^Holding/)).toBeUndefined();
    expect(unpriced.gaps.join(" ")).toContain("price is not entered");
  });
});

describe("decisions", () => {
  it("keeps sell or rent on Max", () => {
    const answer = ask("sell_or_rent", context("own", { tier: "pro" }));
    expect(answer.status).toBe("locked");
    expect(answer.figures).toEqual([]);
  });

  it("repeats the decision engine's result", () => {
    const report = decideSellVsRent(OWN_FIGURES);
    if (report.status !== "ok") throw new Error("expected a result");
    expect(figure(ask("sell_or_rent", context("own")), /^Sell/)).toBe(money(report.options[0].endPosition));
  });

  it("leads to the same question, not to the list of all four", () => {
    expect(ask("sell_or_rent", context("own")).actions[0]).toMatchObject({ tab: "capital_decision", decision: "sell_vs_rent" });
  });

  it("gives no verdict on a home compared only with samples", () => {
    const change = { lever: "price", direction: "improves", currentValue: 310_000, thresholdValue: 290_000, previousValue: 291_000, resultingRating: "buy" } as const;
    expect(ask("verdict", context("own", { verdictChanges: [change] })).status).toBe("missing");
    const answer = ask("verdict", synced({ verdictChanges: [change] }));
    expect(answer.headline).toBe("As a rental investment it reads as Investigate now, and a price of $290,000 or less would lift it to Buy.");
  });

  it("lists the workspace's own open points before buying again", () => {
    const missing = [{ key: "no_insurance_cost", label: "No insurance cost", whyItMatters: "Running costs leave out the insurance premium.", tab: "financial" }] as const;
    const answer = ask("before_buying", context("own", { missing }));
    expect(answer.items?.entries[0].title).toBe("No insurance cost");
    expect(answer.headline).toContain("1 point is still open");
  });
});
