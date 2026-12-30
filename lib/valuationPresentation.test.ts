import { expect, test } from "vitest";
import type { PresentationMarket } from "./listingPresentation";
import { costsFromListing, withListedCosts } from "./listingCosts";
import { presentedValuation, valuationForListing, valuationToOpen } from "./presentedValuation";
import { sampleAgency } from "./sampleAgency";
import { changesBetween } from "./valuationChanges";
import { buildClientCopy, buildValuationPresentation } from "./valuationPresentation";
import { pricesFromRange } from "./valuationRange";
import { approveValuation, parseValuations, updateValuation, type Valuation } from "./valuations";

const NOW = new Date("2026-12-27T12:00:00Z");
const TODAY = "2026-12-27";
const { valuations, listings, clients, marketRecords } = sampleAgency(TODAY);
const [first] = valuations;
const NOTHING: PresentationMarket = { inventoryLevel: null, mortgageRate: null, statePrices: null, report: null };

function paperOf(valuation: Valuation) {
  const { content, status } = presentedValuation(valuation);
  const paper = buildValuationPresentation({ content, status, client: clients[0], branding: null, marketRecords, lookedUp: NOTHING, lookupSource: null, today: TODAY, generatedOn: NOW, isSample: true });
  if (paper === null) throw new Error("No presentation");
  return paper;
}

const withCosts = updateValuation([first], first.id, ({ costs }) => ({ costs: { ...costs, commissionPercent: 5 } }), NOW);
const approved = approveValuation(withCosts, first.id, TODAY, NOW);

test("the presentation of a listing has the figures of its approved valuation, and a later change marks it out of date", () => {
  const shown = valuationForListing(approved, listings[0]);
  expect(shown?.status).toEqual({ kind: "approved", on: TODAY });
  const paper = paperOf(approved[0]);
  expect(paper.mark).toBeUndefined();
  expect(paper.summary).toMatchObject({ low: 414_500, midpoint: 423_500, high: 425_500, recommendedPlace: "Inside the value range" });
  expect(paper.summary?.prices.find(({ isRecommended }) => isRecommended)?.price).toBe(425_000);
  // The prices are held against the adjusted sales, not against what those sold for.
  expect(paper.sections[2].tables[0].rows[1].slice(0, 3)).toEqual(["Middle price (recommended)", "$425,000", "0.4% above"]);

  const changed = updateValuation(approved, first.id, () => ({ prices: { low: 409_000, middle: 429_000, high: 445_000 } }), NOW);
  const old = paperOf(changed[0]);
  expect(old.mark?.label).toBe("Out of date");
  expect(old.summary).toEqual(paper.summary);
  expect(old.sections).toEqual(paper.sections);
});

test("a valuation of another client's is not used for a listing, and a draft says it is one", () => {
  expect(valuationForListing(approved, { ...listings[0], clientId: "someone-else" })).toBeNull();
  expect(paperOf(withCosts[0]).mark?.text).toMatch(/^DRAFT/);
});

test("approved figures stay with the property and client they were approved for, and an older approval never takes their place", () => {
  const other = { propertyId: "another-home", clientId: "another-client" };
  const moved = updateValuation(approved, first.id, () => other, NOW);
  expect(valuationForListing(moved, listings[0])).toMatchObject({ status: { kind: "outdated" }, content: { clientId: first.clientId, propertyId: first.propertyId } });
  expect(valuationForListing(moved, other)).toMatchObject({ status: { kind: "draft" }, content: other });
  expect(valuationToOpen(approved, { ...listings[0], clientId: "another-client" })).toBeNull();

  const [older] = approveValuation([{ ...withCosts[0], id: "older" }], "older", "2026-03-01", NOW);
  const changed = updateValuation([...approved, older], first.id, () => ({ prices: { low: 409_000, middle: 429_000, high: 445_000 } }), NOW);
  expect(valuationForListing(changed, listings[0])).toMatchObject({ valuation: { id: first.id }, status: { kind: "outdated", on: TODAY } });
});

test("the market summary has the dates and the number of sales behind it, and none of its own when there are too few", () => {
  const market = paperOf(approved[0]).sections.find(({ title }) => title === "Market summary");
  expect(market?.rows[0].label).toMatch(/^Median sold price in Sampleton, last \d+ months$/);
  expect(market?.rows[0].note).toMatch(/\d+ sales/);
  const { content, status } = presentedValuation(approved[0]);
  const bare = buildValuationPresentation({ content, status, client: null, branding: null, marketRecords: marketRecords.slice(0, 2), lookedUp: NOTHING, lookupSource: null, today: TODAY, generatedOn: NOW, isSample: true });
  expect(bare?.sections.find(({ title }) => title === "Market summary")).toMatchObject({ rows: [], lines: ["There are too few recent sales on file for this area to summarize the market."] });
});

test("the copy behind a private link has nothing of the mortgage payoff and net proceeds, unless the agent switched them on", () => {
  const [owing] = approveValuation(updateValuation(withCosts, first.id, ({ costs }) => ({ costs: { ...costs, mortgagePayoff: 187_654 } }), NOW), first.id, TODAY, NOW);
  const { content, status } = presentedValuation(owing);
  const input = { content, status, client: clients[0], branding: null, marketRecords, lookedUp: NOTHING, lookupSource: null, today: TODAY, generatedOn: NOW, isSample: false };
  const copy = buildClientCopy(input);
  expect(JSON.stringify(copy)).not.toMatch(/187,654|proceeds|payoff|commission/i);
  expect(copy?.sections.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5]);
  const full = buildClientCopy({ ...input, hasNetProceeds: true });
  expect(JSON.stringify(full)).toContain("187,654");
  expect(full?.sections).toHaveLength(6);
});

test("an opening, a reason and a property type are part of what is approved: printed, listed as changes, and approved again", () => {
  // Approved before these fields existed, and only opened and stepped through since.
  const [kept] = updateValuation(parseValuations(JSON.stringify(approved)), first.id, () => ({ step: "prices", opening: undefined, priceNotes: undefined }), NOW);
  expect([kept.approvedOn, paperOf(kept).sections[0].title]).toEqual([TODAY, "Comparable homes that sold"]);

  const [worded] = updateValuation([kept], first.id, ({ property }) => ({ opening: "Thank you for having me.\nHere is what I found.", priceNotes: { middle: "Close to the midpoint." }, property: { ...property, propertyType: "Condo" } }), NOW);
  expect(worded.approvedOn).toBeNull();
  expect(changesBetween(kept, worded, () => "").map(({ what }) => what)).toEqual(expect.arrayContaining(["Property type", "Opening for your client", "Your reason for the middle price"]));
  const [again] = approveValuation([worded], first.id, TODAY, NOW);
  expect(again.approvedOn).toBe(TODAY);
  const paper = paperOf(again);
  expect(paper.sections.map(({ number }) => number)).toEqual(paper.sections.map((_, index) => index + 1));
  expect(paper.sections[0]).toMatchObject({ title: "From your agent", lines: ["Thank you for having me.", "Here is what I found."] });
  expect(JSON.stringify(paper.sections)).toContain("Close to the midpoint.");
  expect(paper.facts).toContain("Condo");
});

test("prices from the range never leave it, and the costs from a listing never bring its commission", () => {
  const ranges = [[414_499, 423_500, 425_501], [400_050, 400_300, 400_900], [1_812_300, 1_904_000, 2_011_900], [300_000.4, 300_000.6, 300_000.8]].map(([low, midpoint, high]) => ({ low, midpoint, high, count: 5 }));
  ranges.forEach((range) => Object.values(pricesFromRange(range)).forEach((price) => { expect(price).toBeGreaterThanOrEqual(range.low); expect(price).toBeLessThanOrEqual(range.high); }));
  expect(pricesFromRange(ranges[0])).toEqual({ low: 415_000, middle: 424_000, high: 425_000 });

  const valued = { mortgagePayoff: 200_000, commissionPercent: null, closingCosts: null, otherCosts: 900 };
  const brought = withListedCosts(valued, costsFromListing({ mortgagePayoff: 187_000, commissionPercent: 6, closingCosts: 4_000, otherCosts: null }, valued));
  expect(brought).toEqual({ mortgagePayoff: 187_000, commissionPercent: null, closingCosts: 4_000, otherCosts: 900 });
});
