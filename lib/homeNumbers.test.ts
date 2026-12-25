import { describe, expect, test } from "vitest";
import { checkNumbers, numbersDraft, type KnownNumbers } from "./homeNumbers";
import type { FiguresDraft } from "./onboarding";
import { DEFAULT_ASSUMPTIONS } from "./premiumTypes";

const FOUND: KnownNumbers = { value: 250_000, isEstimate: true, rent: 1_620, purchasePrice: undefined, owed: null, ratePercent: null, assumptions: DEFAULT_ASSUMPTIONS };
const YEAR = 2026;
const base = numbersDraft(FOUND);
const save = (change: Partial<FiguresDraft>, known = FOUND) => {
  const { purchasePrice: _paid, ...rest } = checkNumbers(known, { ...numbersDraft(known), ...change }, YEAR);
  return rest;
};

describe("numbersDraft", () => {
  test("starts from what was found, with nothing made up for the rest", () => {
    expect(base).toEqual({ value: "250,000", purchasePrice: "", isPaidOff: false, loanBalance: "", rate: "", yearsLeft: "", rent: "1,620" });
  });
  test("a value or rent that was not found is blank", () => {
    expect(numbersDraft({ ...FOUND, value: null, rent: null })).toMatchObject({ value: "", rent: "" });
  });
  test("shows what was saved before", () => {
    expect(numbersDraft({ ...FOUND, owed: 150_000, ratePercent: 6.125, purchasePrice: 180_000, assumptions: { downPaymentPercent: 40, loanTermYears: 22 } }))
      .toMatchObject({ loanBalance: "150,000", rate: "6.125", yearsLeft: "22", purchasePrice: "180,000", isPaidOff: false });
    expect(numbersDraft({ ...FOUND, assumptions: { ...DEFAULT_ASSUMPTIONS, downPaymentPercent: 100 } }).isPaidOff).toBe(true);
  });
});

describe("saving", () => {
  test("nothing changed: nothing to save", () => {
    expect(save({})).toEqual({ errors: {}, figures: {}, account: null, isPurchasePriceChanged: false });
  });
  test("a mortgage goes to the account and into the analysis, and the estimate stays an estimate", () => {
    const result = save({ loanBalance: "150,000", rate: "6.5", yearsLeft: "22" });
    expect(result.errors).toEqual({});
    expect(result.account).toEqual({ balance: 150_000, ratePercent: 6.5 });
    expect(result.figures).toEqual({ downPaymentPercent: 40, interestRatePercent: 6.5, loanTermYears: 22 });
  });
  test("the reader's own value moves the share that is owed", () => {
    expect(save({ value: "300,000", loanBalance: "150000", rate: "6.5" }).figures).toMatchObject({ homeValue: 300_000, downPaymentPercent: 50 });
  });
  test("a corrected rent and what they paid", () => {
    const result = save({ rent: "1,700", purchasePrice: "180,000" });
    expect(result).toMatchObject({ errors: {}, figures: { monthlyRent: 1_700 }, account: null, isPurchasePriceChanged: true });
  });
  test("no mortgage stays in this browser", () => {
    expect(save({ isPaidOff: true })).toMatchObject({ errors: {}, figures: { downPaymentPercent: 100 }, account: null });
  });
  test("a balance already on the account is not sent again, but still reaches this browser's analysis", () => {
    const saved = { ...FOUND, owed: 150_000, ratePercent: 6.5 };
    const result = save({}, saved);
    expect(result.account).toBeNull();
    expect(result.figures).toMatchObject({ downPaymentPercent: 40, interestRatePercent: 6.5 });
  });
});

describe("what was found stays what it is", () => {
  test("the estimate is shown rounded, and the loan is a share of the exact one", () => {
    const known = { ...FOUND, value: 512_287 };
    expect(numbersDraft(known).value).toBe("512,000");
    expect(numbersDraft({ ...known, isEstimate: false }).value).toBe("512,287");
    const { figures } = save({ loanBalance: "210,000", rate: "6.5" }, known);
    expect(figures).not.toHaveProperty("homeValue");
    expect(512_287 * (1 - figures.downPaymentPercent! / 100)).toBeCloseTo(210_000);
  });
  test("an emptied value or rent never turns into a starting figure", () => {
    expect(save({ value: "", rent: "" })).toMatchObject({ errors: {}, figures: {} });
    expect(save({ value: "", rent: "" }, { ...FOUND, value: null, rent: null })).toMatchObject({ errors: {}, figures: {} });
  });
  test("a saved balance above the estimate does not hold up the other answers", () => {
    const known = { ...FOUND, owed: 300_000, ratePercent: 6.5 };
    expect(save({ purchasePrice: "180,000", rent: "1,700" }, known)).toEqual({ errors: {}, figures: { monthlyRent: 1_700 }, account: null, isPurchasePriceChanged: true });
    expect(save({ loanBalance: "290,000" }, known).errors.loanBalance).toMatch(/more than/);
  });
});

describe("what is wrong", () => {
  test("a balance needs its rate, and a rate its balance", () => {
    expect(save({ loanBalance: "150,000" }).errors.rate).toMatch(/yearly rate/);
    expect(save({ rate: "6.5" }).errors.loanBalance).toMatch(/balance in dollars/);
  });
  test("a rate typed as a fraction", () => {
    expect(save({ loanBalance: "150,000", rate: "0.065" }).errors.rate).toBeDefined();
  });
  test("a saved balance cannot be emptied", () => {
    const saved = { ...FOUND, owed: 150_000, ratePercent: 6.5 };
    expect(save({ loanBalance: "", rate: "" }, saved).errors.loanBalance).toBeDefined();
  });
  test("a loan larger than the value", () => {
    expect(save({ loanBalance: "260,000", rate: "6" }).errors.loanBalance).toMatch(/more than/);
  });
  test("a loan with no value to compare it with", () => {
    const unknown = { ...FOUND, value: null };
    expect(save({ loanBalance: "150,000", rate: "6" }, unknown).errors.loanBalance).toMatch(/value above/);
  });
});
