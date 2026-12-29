import { expect, test } from "vitest";
import { adjustmentRemarks } from "./adjustmentChecks";
import { withFeature, type AdjustmentRates } from "./adjustmentRates";
import { sampleAgency } from "./sampleAgency";
import { changesBetween, versionSteps } from "./valuationChanges";
import { settleValuation } from "./agency/settleValuation";
import { mergeRecords, type RecordData } from "./agency/merge";
import { adjustedPrice, approvalGaps, usedSales } from "./valuationRange";
import { addValuation, approveValuation, changeComparable, parseValuations, updateValuation, withComparables, type Adjustment, type NewComparable, type Valuation } from "./valuations";

const NOW = new Date("2026-12-27T12:00:00Z");
const LATER = new Date("2026-12-28T12:00:00Z");
const TODAY = "2026-12-27";
const sale = (address: string, sqft: number | null, extra: Partial<NewComparable> = {}) => ({ id: address, address, kind: "sold" as const, price: 400_000, soldOn: "2026-10-01", sqft, bedrooms: 3, bathrooms: 2, distanceMiles: 0.4, source: "Test MLS", ...extra });
const patch = (valuation: Valuation, change: Parameters<typeof updateValuation>[2], now = NOW): Valuation => updateValuation([valuation], "v1", change, now)[0];
const start = (...sales: ReturnType<typeof sale>[]): Valuation => {
  const [fresh] = addValuation([], { property: { address: "18 Test Lane", locality: "Austin, TX", sqft: 1900, bedrooms: 3, bathrooms: 2, yearBuilt: null }, propertyId: null, clientId: null, agent: "" }, "v1", NOW);
  return patch(fresh, () => ({ hasDataRights: true, comparables: withComparables([], sales) }));
};
const byHand = (valuation: Valuation, address: string, ...adjustments: Omit<Adjustment, "id">[]): Valuation =>
  patch(valuation, ({ comparables }) => ({ comparables: changeComparable(comparables, address, () => ({ adjustments: adjustments.map((entry, index) => ({ ...entry, id: `own-${index}` })) })) }));
const prices = (valuation: Valuation): number[] => valuation.comparables.map(adjustedPrice);

const POOL = { id: "pool", name: "Pool", amount: 20_000 };
const RATES: AdjustmentRates = { sqft: 50, bathroom: 10_000, features: [POOL] };

test("one rate reaches every sale, follows a corrected size, and gives way only to an amount with a reason", () => {
  const rated = patch(start(sale("1 A St", 1980), sale("2 B St", 1790, { bathrooms: 2.5 }), sale("3 C St", null)), () => ({ rates: RATES }));
  expect(prices(rated)).toEqual([396_000, 400_500, 400_000]);
  expect(rated.comparables[1].adjustments.map(({ reason, amount }) => [reason, amount])).toEqual([["110 fewer sq ft", 5_500], ["Half a bathroom more", -5_000]]);
  expect(adjustmentRemarks(rated).map(({ id }) => id)).toEqual(["sqft-unknown"]);

  const corrected = patch(rated, ({ comparables }) => ({ comparables: changeComparable(changeComparable(comparables, "3 C St", () => ({ sqft: 2000 })), "1 A St", (home) => ({ adjustments: withFeature(home, POOL, true) })) }));
  expect(prices(corrected)).toEqual([376_000, 400_500, 395_000]);
  expect(adjustmentRemarks(corrected)).toEqual([]);

  const excepted = patch(corrected, ({ comparables }) => ({ comparables: changeComparable(comparables, "1 A St", ({ adjustments }) => ({ adjustments: adjustments.map((entry) => (entry.rate === "sqft" ? { ...entry, amount: 0, exception: "The extra space is a closed porch" } : entry)) })) }));
  const raised = patch(excepted, () => ({ rates: { ...RATES, sqft: 60 } }));
  expect(prices(raised)).toEqual([380_000, 401_600, 394_000]);
  expect(adjustmentRemarks(raised)).toEqual([]);
  expect(prices(patch(raised, () => ({ rates: undefined })))).toEqual([400_000, 400_000, 400_000]);

  // A size that is empty for a moment takes no explained amount with it.
  const [emptied, back] = [null, 1900].map((sqft) => ({ sqft }));
  const retyped = patch(patch(raised, ({ property }) => ({ property: { ...property, ...emptied } })), ({ property }) => ({ property: { ...property, ...back } }));
  expect(retyped.comparables).toEqual(raised.comparables);
  // A feature with its own amount is no rate that was forgotten.
  const smallPool = patch(raised, ({ comparables }) => ({ comparables: changeComparable(comparables, "1 A St", ({ adjustments }) => ({ adjustments: adjustments.map((entry) => (entry.rate === "feature:pool" ? { ...entry, amount: -9_000, exception: "Small pool" } : entry)) })) }));
  expect([adjustmentRemarks(smallPool), prices(smallPool)[0]]).toEqual([[], 391_000]);
  // Adjustments that use up a price keep it out of the range and hold up the approval.
  const huge = patch(raised, ({ comparables }) => ({ comparables: withComparables(comparables, [sale("5 Huge St", 9_000)]) }));
  expect(usedSales(huge)).toHaveLength(3);
  expect(approvalGaps(huge).map(({ text }) => text)).toContain("Smaller adjustments for 5 Huge St. They take away its whole price");
});

test("uneven treatment is named: two rates, a sale that was skipped, the wrong way, one feature at two amounts", () => {
  const plain = start(sale("1 A St", 1980), sale("2 B St", 1790), sale("3 C St", 2100), sale("4 D St", 1800));
  const uneven = byHand(byHand(byHand(plain, "1 A St", { amount: -3_500, reason: "80 more sq ft" }, { amount: 5_000, reason: "No garage" }), "2 B St", { amount: 8_000, reason: "110 fewer sq ft" }, { amount: -9_000, reason: "Garage" }), "4 D St", { amount: -4_000, reason: "Smaller, 100 sq ft" });
  const remarks = adjustmentRemarks(uneven);
  expect(remarks.map(({ id }) => id)).toEqual(["sqft-uneven", "sqft-skipped", "sqft-way-4 D St", "feature-garage"]);
  expect(remarks[0].text).toContain("1 A St is at $44 per sq ft, 2 B St is at $73 per sq ft");
  expect(remarks[1].text).toContain("3 C St");
  // Rounded amounts are one rate, and a bathroom that was remodeled is no extra bathroom.
  expect(adjustmentRemarks(byHand(byHand(plain, "1 A St", { amount: -4_000, reason: "80 more sq ft" }), "2 B St", { amount: 5_500, reason: "110 fewer sq ft" }, { amount: 3_000, reason: "Bathroom not remodeled" })).map(({ id }) => id)).toEqual(["sqft-skipped"]);
  const [sample] = sampleAgency(TODAY).valuations;
  expect(adjustmentRemarks(sample)).toEqual([]);
  expect(usedSales(sample).map(adjustedPrice)).toEqual([424_000, 423_500, 414_500, 425_500, 421_500]);
});

test("a valuation from before the rates reads, saves and stays approved exactly as it was", () => {
  const content = {
    property: { address: "18 Test Lane", locality: "Austin, TX", sqft: 1900, bedrooms: 3, bathrooms: 2, yearBuilt: null }, propertyId: null, clientId: "c1", agent: "Sam", hasDataRights: true,
    comparables: [{ id: "1", address: "1 A St", kind: "sold", price: 400_000, soldOn: "2026-10-01", sqft: 1980, bedrooms: 3, bathrooms: 2, distanceMiles: null, source: "MLS", isIncluded: true, leftOutReason: "", adjustments: [{ id: "a", amount: -3_500, reason: "80 more sq ft" }] }],
    prices: { low: 390_000, middle: 400_000, high: 410_000 }, recommended: "middle", costs: { mortgagePayoff: 1, commissionPercent: 5, closingCosts: 2, otherCosts: null }, nextSteps: ["Sign."],
  };
  const stored = JSON.stringify([{ ...content, id: "v1", step: "approval", furthestStep: "approval", approval: { on: TODAY, content }, approvedOn: TODAY, addedAt: NOW.toISOString(), updatedAt: NOW.toISOString() }]);
  const [old] = parseValuations(stored);
  expect(JSON.stringify([old])).toBe(stored);
  const touched = patch(old, ({ comparables, property }) => ({ step: "adjustments", comparables: [...comparables], property: { ...property } }), LATER);
  expect(touched).toEqual({ ...old, step: "adjustments" });
  expect(versionSteps(old)).toEqual([]);
});

test("each approved version is kept and shown beside the one before it", () => {
  const first = approveValuation([start(sale("1 A St", 1980), sale("2 B St", 1790), sale("3 C St", 1900))], "v1", TODAY, NOW)[0];
  const changed = patch(first, () => ({ rates: { sqft: 50 }, prices: { low: null, middle: 415_000, high: null } }));
  expect(versionSteps(changed).map(({ on, since }) => [on, since])).toEqual([[null, TODAY]]);
  const second = approveValuation([changed], "v1", "2026-12-28", LATER)[0];
  const [step, ...others] = versionSteps(parseValuations(JSON.stringify([second]))[0]);
  expect([others, step.on, step.since]).toEqual([[], "2026-12-28", TODAY]);
  expect(changesBetween(step.before, step.after, () => "None").map(({ what, before, after }) => [what, before, after])).toEqual([
    ["Value range", "$400,000 to $400,000, midpoint $400,000", "$396,000 to $405,500, midpoint $400,000"],
    ["Middle price", "Not given", "$415,000"],
    ["Your rates", "None", "$50 per sq ft"],
    ["1 A St: adjustments", "None", "\u2212$4,000 in all: 80 more sq ft \u2212$4,000"],
    ["2 B St: adjustments", "None", "$5,500 in all: 110 fewer sq ft $5,500"],
  ]);
  // Two people at once: the rates of one reach the sale the other added, and both approved versions stay.
  const mine = approveValuation([patch(second, () => ({ rates: { sqft: 60 } }))], "v1", "2026-12-30", LATER)[0];
  const theirs = approveValuation([patch(second, ({ comparables }) => ({ comparables: withComparables(comparables, [sale("4 D St", 2000)]) }))], "v1", "2026-12-29", LATER)[0];
  const asData = (valuation: Valuation): RecordData => JSON.parse(JSON.stringify(valuation));
  const settled = parseValuations(JSON.stringify([settleValuation(mergeRecords(asData(second), asData(mine), asData(theirs)).data, asData(mine), asData(theirs))]))[0];
  expect(prices(settled)).toEqual([395_200, 406_600, 400_000, 394_000]);
  expect([settled.approvedOn, settled.approval?.on, settled.earlierApprovals?.map(({ on }) => on)]).toEqual([null, "2026-12-30", ["2026-12-29", "2026-12-28", TODAY]]);
  // Approving the same thing again is no new version.
  expect(versionSteps(approveValuation([second], "v1", "2026-12-28", LATER)[0])).toHaveLength(1);
});
