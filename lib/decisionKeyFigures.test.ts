import { describe, expect, it } from "vitest";
import { mainFigures, refinanceKeyFigures, renovationKeyFigures, rentVsBuyKeyFigures, sellVsRentKeyFigures } from "./decisionKeyFigures";
import { decideRefinance, decideRenovateVsSell, refinanceInputsFrom, renovateVsSellInputsFrom, renovationSideCosts } from "./decisions";
import type { AssumptionKey } from "./assumptionStorage";
import { startingKind, refinanceFigureKind, renovationFigureKind, type RefinanceField, type RenovationField } from "./ownFigures";
import { ASSUMPTION_KEYS, type InputProvenance } from "./scenarioCompare";
import { DEFAULT_ASSUMPTIONS, calculateFinancing, toFinancingInputs, type PropertyAssumptions } from "./premiumTypes";

const FIGURES: PropertyAssumptions = { ...DEFAULT_ASSUMPTIONS, homeValue: 412_000, monthlyRent: 2_650, holdingYears: 8, annualAppreciationPercent: 3.5 };
const financing = calculateFinancing(toFinancingInputs(FIGURES));
const MONTHLY = { mortgagePayment: financing.monthlyMortgagePayment, ownCost: financing.totalMonthlyCost };
const provenanceOf = (typed: readonly AssumptionKey[] = []) => Object.fromEntries(ASSUMPTION_KEYS.map((key) => [key, typed.includes(key) ? "your assumption" : "model estimate"])) as Record<AssumptionKey, InputProvenance>;
const kindsOn = (isSampleHome: boolean, typed: readonly AssumptionKey[] = []) => {
  const provenance = provenanceOf(typed);
  return {
    shared: (origin: Parameters<typeof startingKind>[0]) => startingKind(origin, provenance, isSampleHome),
    renovation: (field: RenovationField) => renovationFigureKind(field, {}, provenance, isSampleHome),
    refinance: (field: RefinanceField) => refinanceFigureKind(field, {}, provenance, isSampleHome),
  };
};
const { shared, renovation: renovationKind, refinance: refinanceKind } = kindsOn(true);
const valueOf = (figures: readonly { label: string; value: string }[], label: string) => figures.find((figure) => figure.label === label)?.value;

describe("the key figures under an answer", () => {
  it("start with the period the answer is about", () => {
    const renovation = renovateVsSellInputsFrom(FIGURES, "kitchen_minor", 3);
    const refinance = { ...refinanceInputsFrom(FIGURES), yearsPlanned: 6 };
    expect(rentVsBuyKeyFigures(FIGURES, MONTHLY, shared)[0].value).toBe("8 years");
    expect(sellVsRentKeyFigures(FIGURES, MONTHLY, shared)[0].value).toBe("8 years");
    expect(renovationKeyFigures(renovation, "Kitchen", "sample", renovationKind)[0].value).toBe("3 months");
    expect(refinanceKeyFigures(refinance, refinanceKind)[0].value).toBe("6 years");
  });

  it("are the reader's own figures, in dollars and percent", () => {
    const shown = rentVsBuyKeyFigures(FIGURES, MONTHLY, shared);
    expect(valueOf(shown, "Price of the home")).toBe("$412,000");
    expect(valueOf(shown, "Rent you pay")).toBe("$2,650 a month");
    expect(valueOf(shown, "Home price growth")).toBe("3.5% a year");
    expect(valueOf(shown, "Monthly mortgage payment")).toBe(`$${Math.round(financing.monthlyMortgagePayment).toLocaleString("en-US")}`);
    expect(valueOf(shown, "Total monthly cost of owning")).toBe(`$${Math.round(financing.totalMonthlyCost).toLocaleString("en-US")}`);
  });

  it("say one year, and mark a falling price", () => {
    const shown = rentVsBuyKeyFigures({ ...FIGURES, holdingYears: 1, annualAppreciationPercent: -1.25 }, MONTHLY, shared);
    expect(shown[0].value).toBe("1 year");
    expect(valueOf(shown, "Home price growth")).toBe("\u22121.25% a year");
  });

  it("lead a card with the few that explain its answer", () => {
    const labels = (figures: readonly { label: string }[]) => figures.map(({ label }) => label);
    expect(labels(mainFigures("rent_vs_buy", rentVsBuyKeyFigures(FIGURES, MONTHLY, shared)))).toEqual(["Price of the home", "Rent you pay"]);
    expect(labels(mainFigures("sell_vs_rent", sellVsRentKeyFigures(FIGURES, MONTHLY, shared)))).toEqual(["Home value used", "Rent it would bring"]);
    expect(labels(mainFigures("renovate_vs_sell", renovationKeyFigures(renovateVsSellInputsFrom(FIGURES, "kitchen_minor", 3), "Kitchen", "sample", renovationKind)))).toEqual(["Renovation cost", "Value the work adds", "Owning the home during the work, plus extra selling costs"]);
    expect(labels(mainFigures("refinance", refinanceKeyFigures(refinanceInputsFrom(FIGURES), refinanceKind)))).toEqual(["Current rate", "New rate", "Refinancing fees"]);
  });

  it("add up to the difference on the renovation card and the refinance card at equal rates", () => {
    const renovation = renovateVsSellInputsFrom(DEFAULT_ASSUMPTIONS, "kitchen_minor", 3);
    const { renovationCost, valueAdded } = renovation;
    const answer = decideRenovateVsSell(renovation);
    const fees = decideRefinance(refinanceInputsFrom(DEFAULT_ASSUMPTIONS));
    if (answer.status !== "ok" || fees.status !== "ok") throw new Error("Both have an answer on the starting figures.");
    expect(answer.recommendedKey).toBe("sell_as_is");
    expect(Math.round(renovationCost - valueAdded + renovationSideCosts(renovation))).toBe(Math.round(answer.advantage));
    const refinance = refinanceInputsFrom(DEFAULT_ASSUMPTIONS);
    expect(refinance.newRatePercent).toBe(refinance.currentRatePercent);
    expect(Math.round(refinance.closingCosts)).toBe(Math.round(fees.advantage));
  });

  it("name each figure once", () => {
    for (const shown of [rentVsBuyKeyFigures(FIGURES, MONTHLY, shared), sellVsRentKeyFigures(FIGURES, MONTHLY, shared), refinanceKeyFigures(refinanceInputsFrom(FIGURES), refinanceKind)]) {
      expect(new Set(shown.map(({ label }) => label)).size).toBe(shown.length);
    }
  });

  it("say which of them nobody has entered yet, on the reader's own home", () => {
    const kinds = kindsOn(false, ["homeValue", "monthlyRent", "downPaymentPercent"]);
    const kindOf = (figures: readonly { label: string; kind?: string }[], label: string) => figures.find((figure) => figure.label === label)?.kind;
    const renovation = renovationKeyFigures(renovateVsSellInputsFrom(FIGURES, "kitchen_minor", 3), "Kitchen", kinds.shared({ copyOf: "homeValue" }), kinds.renovation);
    expect(kindOf(renovation, "Home value used")).toBe("yours");
    expect(kindOf(renovation, "Renovation cost")).toBe("estimate");
    expect(kindOf(renovation, "Value the work adds")).toBe("estimate");
    expect(kindOf(renovation, "Project")).toBeUndefined();
    expect(kindOf(refinanceKeyFigures(refinanceInputsFrom(FIGURES), kinds.refinance), "New rate")).toBe("estimate");
    const rent = rentVsBuyKeyFigures(FIGURES, MONTHLY, kinds.shared);
    expect(kindOf(rent, "Rent you pay")).toBe("yours");
    expect(kindOf(rent, "Total monthly cost of owning")).toBe("estimate");
  });

  it("are all samples on the sample home, until one is typed", () => {
    expect(rentVsBuyKeyFigures(FIGURES, MONTHLY, shared).every(({ kind }) => kind === "sample")).toBe(true);
    const typed = rentVsBuyKeyFigures(FIGURES, MONTHLY, kindsOn(true, ["interestRatePercent"]).shared);
    expect(typed.filter(({ kind }) => kind === "estimate").map(({ label }) => label)).toEqual(["Monthly mortgage payment", "Total monthly cost of owning"]);
  });
});
