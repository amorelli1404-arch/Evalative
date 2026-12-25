import { describe, expect, test } from "vitest";
import { addLocalProperty, localRow, type LocalProperty } from "./localPortfolio";
import {
  EMPTY_FIGURES_DRAFT, EMPTY_HOME_DRAFT, adjacentStep, checkFiguresDraft, checkHomeDraft, figureChanges, figuresDraftFrom, homeDraftFrom, resumedStep,
  summariseSetup, withLivingArea, type FiguresDraft,
} from "./onboarding";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "./premiumTypes";

const YEAR = 2026;
const home = (changes: Partial<PropertyAssumptions> = {}): LocalProperty =>
  addLocalProperty([], { name: "12 Oak St", location: "Austin, TX", assumptions: { ...DEFAULT_ASSUMPTIONS, ...changes } }, new Date("2026-12-01"), "a")[0];
const figures = (changes: Partial<FiguresDraft>) => checkFiguresDraft({ ...EMPTY_FIGURES_DRAFT, ...changes }, YEAR);

describe("steps", () => {
  test("ask for finances only when a home was added, in both directions", () => {
    expect(adjacentStep("property", 1, true)).toBe("finances");
    expect(adjacentStep("property", 1, false)).toBe("name");
    expect(adjacentStep("name", -1, false)).toBe("property");
    expect(adjacentStep("finances", -1, false)).toBe("property");
  });

  test("stop at both ends, and resume where there is something to do", () => {
    expect(adjacentStep("property", -1, false)).toBe("property");
    expect(adjacentStep("overview", 1, true)).toBe("overview");
    expect(resumedStep({ status: "started", step: "finances" }, false)).toBe("property");
    expect(resumedStep({ status: "started", step: "finances" }, true)).toBe("finances");
  });

  test("an account from before the address came first starts with the address too", () => {
    expect(resumedStep({ status: "new", step: "name" }, false)).toBe("property");
  });
});

describe("checkHomeDraft", () => {
  test("needs a name and nothing else", () => {
    expect(checkHomeDraft(EMPTY_HOME_DRAFT, YEAR).errors).toEqual({ name: expect.any(String) });
    expect(checkHomeDraft({ ...EMPTY_HOME_DRAFT, name: "12 Oak St" }, YEAR)).toEqual({ facts: {}, livingAreaSqft: null, errors: {} });
  });

  test("reads the details and says which are wrong", () => {
    const good = checkHomeDraft({ name: "a", location: "", propertyType: "Condo", bedrooms: "2", bathrooms: "1.5", livingArea: "1,250" }, YEAR);
    expect(good).toMatchObject({ facts: { propertyType: "Condo", bedrooms: 2, bathrooms: 1.5 }, livingAreaSqft: 1250, errors: {} });
    const bad = checkHomeDraft({ name: "a", location: "", propertyType: "Castle", bedrooms: "2.5", bathrooms: "x", livingArea: "0" }, YEAR);
    expect(Object.keys(bad.errors).sort()).toEqual(["bathrooms", "bedrooms", "livingArea", "propertyType"]);
  });

  test("a size left blank goes back to the starting one and reads as blank again", () => {
    expect(withLivingArea({ ...DEFAULT_ASSUMPTIONS, livingAreaSqft: 900 }, null)).toEqual(DEFAULT_ASSUMPTIONS);
    expect(homeDraftFrom(home(), {}).livingArea).toBe("");
    expect(homeDraftFrom(home({ livingAreaSqft: 900 }), { bedrooms: 0 })).toMatchObject({ livingArea: "900", bedrooms: "0", bathrooms: "" });
  });
});

describe("checkFiguresDraft", () => {
  test("everything blank is allowed and leaves the starting figures", () => {
    const { figures: result, errors, purchasePrice } = figures({});
    expect(errors).toEqual({});
    expect(purchasePrice).toBeUndefined();
    expect({ ...DEFAULT_ASSUMPTIONS, ...result }).toEqual(DEFAULT_ASSUMPTIONS);
  });

  test("a balance becomes the loan the existing calculator works out", () => {
    const { figures: result, errors } = figures({ value: "$500,000", loanBalance: "310000", rate: "3.25%", yearsLeft: "22", rent: "2,900" });
    expect(errors).toEqual({});
    expect(result).toMatchObject({ homeValue: 500000, monthlyRent: 2900, interestRatePercent: 3.25, loanTermYears: 22 });
    expect(localRow(home(result)).loanBalance).toBeCloseTo(310000, 4);
  });

  test("a paid-off home has no loan, whatever is left in the loan fields", () => {
    const { figures: result, errors } = figures({ value: "500000", isPaidOff: true, loanBalance: "abc" });
    expect(errors).toEqual({});
    expect(localRow(home(result)).loanBalance).toBe(0);
  });

  test("refuses a loan it cannot place", () => {
    expect(figures({ loanBalance: "100000" }).errors.loanBalance).toContain("price or value above first");
    expect(figures({ value: "100000", loanBalance: "150000" }).errors.loanBalance).toContain("more than");
    expect(figures({ value: "100000", rate: "5" }).errors.loanBalance).toContain("clear the rate");
    expect(figures({ value: "100000", loanBalance: "50000", rate: "45", yearsLeft: "0" }).errors).toMatchObject({ rate: expect.any(String), yearsLeft: expect.any(String) });
  });

  test("refuses zero, negative and unreadable amounts instead of guessing", () => {
    expect(Object.keys(figures({ value: "-5", rent: "0", purchasePrice: "lots" }).errors).sort()).toEqual(["purchasePrice", "rent", "value"]);
  });

  test("reads back what was entered and nothing else", () => {
    const draft = { ...EMPTY_FIGURES_DRAFT, value: "500000", purchasePrice: "410000", loanBalance: "310000", rate: "3.25" };
    const { figures: result, purchasePrice } = figures(draft);
    expect(figuresDraftFrom(home(result), { purchasePrice })).toEqual(draft);
    expect(figuresDraftFrom(home(), {})).toEqual(EMPTY_FIGURES_DRAFT);
  });
});

describe("summariseSetup", () => {
  test("reports blank figures as not entered and names what stands in for them", () => {
    const summary = summariseSetup(home(), {});
    expect(summary.entered).toEqual([{ label: "Location", value: "Austin, TX" }]);
    expect(summary.missing).toEqual(expect.arrayContaining(["Price or value", "Mortgage", "Monthly rent", "Living area"]));
    expect(summary.startingNote).toContain("$425,000");
    expect(summary.startingNote).toContain("not about this home");
  });

  test("lists what was entered", () => {
    const { figures: result } = figures({ value: "500000", isPaidOff: true, rent: "2900" });
    const summary = summariseSetup(home(result), { bedrooms: 3 });
    expect(summary.startingNote).toBeNull();
    expect(summary.entered).toEqual(expect.arrayContaining([{ label: "Mortgage", value: "Paid off" }, { label: "Monthly rent", value: "$2,900" }, { label: "Bedrooms", value: "3" }]));
  });
});

describe("figureChanges", () => {
  const change = (initial: FiguresDraft, edit: Partial<FiguresDraft>) => {
    const draft = { ...initial, ...edit };
    return figureChanges(initial, draft, checkFiguresDraft(draft, YEAR));
  };

  test("a form nobody touched changes nothing, whatever its blanks would stand for", () => {
    expect(change(EMPTY_FIGURES_DRAFT, {})).toEqual({ figures: {}, confirmed: {} });
    expect(change(EMPTY_FIGURES_DRAFT, { rent: "1900" })).toEqual({ figures: { monthlyRent: 1900 }, confirmed: { monthlyRent: false } });
  });

  test("a new price keeps the balance that was entered", () => {
    const initial = figuresDraftFrom(home({ homeValue: 500000, downPaymentPercent: 40 }), {});
    expect(change(initial, { value: "600000" }).figures).toEqual({ homeValue: 600000, downPaymentPercent: 50 });
  });

  test("a balance is saved with the price it was set against, even when only the balance was typed", () => {
    // The form opens with a price typed in the workspace that is not saved yet.
    const initial = { ...EMPTY_FIGURES_DRAFT, value: "600000" };
    expect(change(initial, { loanBalance: "300000" }).figures).toEqual({ homeValue: 600000, downPaymentPercent: 50 });
  });

  test("figures typed exactly at the model's starting ones are still the user's", () => {
    const { figures: saved, confirmed } = change(EMPTY_FIGURES_DRAFT, { value: "425000", loanBalance: "340000", rent: "2400" });
    expect(confirmed).toEqual({ homeValue: true, monthlyRent: true, downPaymentPercent: true });
    const keys = ["homeValue", "monthlyRent", "downPaymentPercent"] as const;
    expect(summariseSetup(home(saved), {}, keys).missing).not.toEqual(expect.arrayContaining(["Mortgage"]));
    expect(figuresDraftFrom(home(saved), {}, keys)).toMatchObject({ value: "425000", loanBalance: "340000", rent: "2400" });
  });

  test("a loan entered against a price of 425,000 survives reopening the form", () => {
    const saved = change(EMPTY_FIGURES_DRAFT, { value: "425000", loanBalance: "300000", rate: "4" });
    const reopened = figuresDraftFrom(home(saved.figures), {}, ["homeValue"]);
    expect(reopened).toMatchObject({ value: "425000", loanBalance: "300000", rate: "4" });
    expect(change(reopened, {}).figures).toEqual({});
  });

  test("a rate alone is not an amount owed", () => {
    expect(figuresDraftFrom(home({ homeValue: 500000, interestRatePercent: 7 }), {}).loanBalance).toBe("");
  });
});
