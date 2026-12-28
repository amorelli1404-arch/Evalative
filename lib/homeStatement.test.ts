import { describe, expect, test } from "vitest";
import { readMortgageDraft } from "./homeStatement";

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
