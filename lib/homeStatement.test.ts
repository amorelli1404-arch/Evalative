import { describe, expect, test } from "vitest";
import { homeStatement, positionInRange, readMortgageDraft } from "./homeStatement";

describe("homeStatement", () => {
  test("value less what is owed equals what is the owner's", () => {
    const statement = homeStatement({ status: "own", value: 391000, equity: 181000, purchasePrice: 340000 });
    expect(statement.owed).toBe(210000);
    expect(statement.yours).toBe(181000);
    expect(statement.change?.amount).toBe(51000);
    expect(statement.change?.percent).toBeCloseTo(15);
  });

  test("shows a home worth less than the loan as below zero", () => {
    expect(homeStatement({ status: "own", value: 200000, equity: -10000, purchasePrice: null })).toMatchObject({ owed: 210000, yours: -10000, change: null });
  });

  test("leaves out every line that needs a figure nobody has", () => {
    expect(homeStatement({ status: "own", value: null, equity: 5, purchasePrice: 340000 })).toEqual({ value: null, owed: null, yours: null, paid: 340000, change: null });
    expect(homeStatement({ status: "own", value: 391000, equity: null, purchasePrice: 0 })).toEqual({ value: 391000, owed: null, yours: null, paid: null, change: null });
  });
});

describe("homeStatement for an automated estimate", () => {
  test("rounds the estimate and still adds up to the dollar", () => {
    const { value, owed, yours, change } = homeStatement({ status: "synced", value: 432817, equity: 222367, purchasePrice: 400000 });
    expect(value).toBe(433000);
    expect(owed).toBe(210450);
    expect(yours).toBe(222550);
    expect(change?.amount).toBe(33000);
  });
});

describe("positionInRange", () => {
  test("places the estimate between the reported low and high", () => {
    expect(positionInRange(300, 350, 400)).toBe(50);
    expect(positionInRange(300, 300, 400)).toBe(0);
  });

  test("is null when the three do not make a range", () => {
    expect(positionInRange(null, 350, 400)).toBeNull();
    expect(positionInRange(300, 350, 300)).toBeNull();
    expect(positionInRange(300, 450, 400)).toBeNull();
    expect(positionInRange(300, Number.NaN, 400)).toBeNull();
  });
});

describe("readMortgageDraft", () => {
  test("reads figures typed with dollar signs, commas and percent signs", () => {
    expect(readMortgageDraft({ balance: "$210,000", rate: "6.5%" })).toEqual({ balance: 210000, ratePercent: 6.5 });
  });

  test.each([["210.000", "6.5"], ["21,00", "6.5"], ["210000", "2,5"], ["210000", "0.065"]])("asks again when %s and %s could mean another figure", (balance, rate) => {
    expect(readMortgageDraft({ balance, rate })).toHaveProperty("errors");
  });

  test("names each field that cannot be used", () => {
    expect(Object.keys((readMortgageDraft({ balance: "", rate: "6.5" }) as { errors: object }).errors)).toEqual(["balance"]);
    expect(Object.keys((readMortgageDraft({ balance: "210000", rate: "650" }) as { errors: object }).errors)).toEqual(["rate"]);
    expect(Object.keys((readMortgageDraft({ balance: "0", rate: "-1" }) as { errors: object }).errors)).toEqual(["balance", "rate"]);
  });
});
