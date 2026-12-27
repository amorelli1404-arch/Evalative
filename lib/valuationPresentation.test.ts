import { expect, test } from "vitest";
import type { PresentationMarket } from "./listingPresentation";
import { presentedValuation, valuationForListing, valuationToOpen } from "./presentedValuation";
import { sampleAgency } from "./sampleAgency";
import { buildValuationPresentation } from "./valuationPresentation";
import { approveValuation, updateValuation, type Valuation } from "./valuations";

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
  expect(paper.summary).toMatchObject({ low: 417_000, midpoint: 422_000, high: 430_000, recommendedPlace: "Inside the value range" });
  expect(paper.summary?.prices.find(({ isRecommended }) => isRecommended)?.price).toBe(425_000);
  // The prices are held against the adjusted sales, not against what those sold for.
  expect(paper.sections[2].tables[0].rows[1].slice(0, 3)).toEqual(["Middle price (recommended)", "$425,000", "0.7% above"]);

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
