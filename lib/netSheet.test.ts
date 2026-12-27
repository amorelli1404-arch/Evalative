import { describe, expect, test } from "vitest";
import { EMPTY_COSTS, netLabel, netSheet } from "./netSheet";

const COSTS = { mortgagePayoff: 210_000, commissionPercent: 5, closingCosts: 6_500, otherCosts: 3_000 };

describe("netSheet", () => {
  test("takes the payoff, commission, closing and other costs off the price", () => {
    const result = netSheet(450_000, COSTS);
    expect(result).toEqual({ status: "ok", sheet: { price: 450_000, commission: 22_500, mortgagePayoff: 210_000, closingCosts: 6_500, otherCosts: 3_000, totalCosts: 242_000, net: 208_000, isShortfall: false } });
  });

  test("shows what the client owes when the costs are more than the price", () => {
    const result = netSheet(300_000, { ...COSTS, mortgagePayoff: 290_000, otherCosts: null });
    expect(result.status === "ok" && result.sheet.net).toBe(-11_500);
    expect(result.status === "ok" && netLabel(result.sheet)).toBe("Your client would owe at closing");
  });

  test("gives no figure while a cost is blank, and says which; a zero counts as entered", () => {
    expect(netSheet(450_000, EMPTY_COSTS)).toEqual({ status: "missing", missing: ["Mortgage payoff", "Commission", "Closing costs"] });
    expect(netSheet(null, { ...COSTS, mortgagePayoff: 0 })).toEqual({ status: "missing", missing: ["List price"] });
    expect(netSheet(400_000, { mortgagePayoff: 0, commissionPercent: 0, closingCosts: 0, otherCosts: null })).toMatchObject({ sheet: { net: 400_000 } });
  });
});
