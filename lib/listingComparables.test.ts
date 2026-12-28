import { expect, test } from "vitest";
import { joinComparables } from "./listingComparables";
import { EMPTY_LISTING, addListing, propertyFigures, updateListing, withoutPropertyFigures } from "./listings";
import { comparePrice, type PricingComparable } from "./pricingStrategy";

const comp = (address: string, price: number, source: PricingComparable["source"]): PricingComparable =>
  ({ id: `${source}-${address}`, address, price, sqft: null, distanceMiles: null, daysOnMarket: null, kind: source === "entered" ? "sold" : "asking", source });
const FOUND = [comp("12 Oak Street, Austin, TX 78701", 500_000, "lookup"), comp("40 Elm Ave, Austin, TX 78701", 400_000, "lookup")];

test("a home that was looked up and typed in counts once, as the agent typed it", () => {
  ["12 Oak St", "12 oak st., Austin", "12 Oak St Austin TX 78701", "12 Oak St Austin", "12 Oak Street Austin TX 78701-1234"].forEach((typed) => {
    const { comparables, replaced } = joinComparables([comp(typed, 480_000, "entered")], FOUND);
    expect(comparables.map(({ price }) => price), typed).toEqual([480_000, 400_000]);
    expect(replaced).toEqual([FOUND[0].address]);
    expect(comparePrice(450_000, null, comparables)).toMatchObject({ count: 2, medianPrice: 440_000 });
  });
});

test("another unit, ZIP code or street is another home, and both count", () => {
  ["12 Oak St Unit 4", "12 Oak St, Lot 6", "12 Oak St E", "12 Oak St E Austin TX 78701", "12 Oak St, Dallas, TX 75201", "14 Oak St", "Oak lot"].forEach((typed) => {
    expect(joinComparables([comp(typed, 480_000, "entered")], FOUND), typed).toMatchObject({ comparables: { length: 3 }, replaced: [] });
  });
});

test("a unit after a comma is told apart, and a street without a street word is found", () => {
  const found = [comp("100 Main St, Lot 5, Miami, FL 33101", 300_000, "lookup"), comp("12 Broadway, Unit 4, Miami, FL 33101", 310_000, "lookup")];
  const replacedBy = (typed: string) => joinComparables([comp(typed, 1, "entered")], found).replaced.length;
  expect(["100 Main St, Lot 6", "100 Main St", "12 Broadway", "12 Broadway #5"].map(replacedBy)).toEqual([0, 0, 0, 0]);
  expect(["100 Main Street Lot 5", "12 Broadway #4", "12 Broadway Apt 4 Miami FL 33101"].map(replacedBy)).toEqual([1, 1, 1]);
});

test("a listing that moves to another property loses the old figures and keeps the commission", () => {
  const now = new Date("2026-12-27T12:00:00Z");
  const list = updateListing(addListing([], { ...EMPTY_LISTING, propertyId: "old", listPrice: 450_000, notes: "Corner lot" }, "l1", now), "l1", {
    prices: { low: 400_000, middle: null, high: null }, costs: { mortgagePayoff: 210_000, commissionPercent: 5, closingCosts: 6_000, otherCosts: null },
    comparables: [{ id: "c1", address: "12 Oak St", price: 480_000, sqft: null, kind: "sold", daysOnMarket: null }], typicalDaysEntered: 30, presentation: "ready", presentationOn: "2026-12-20",
  }, now);
  expect(propertyFigures(list[0])).toEqual(["strategy prices", "mortgage payoff", "closing costs", "1 comparable", "typical days on market", "presentation status"]);

  const [moved] = updateListing(list, "l1", { ...withoutPropertyFigures(list[0]), propertyId: "new" }, now);
  expect(propertyFigures(moved)).toEqual([]);
  expect(moved).toMatchObject({ propertyId: "new", listPrice: 450_000, notes: "Corner lot", costs: { mortgagePayoff: null, commissionPercent: 5 } });
});
