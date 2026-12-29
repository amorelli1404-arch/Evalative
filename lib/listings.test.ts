import { describe, expect, test } from "vitest";
import { attentionList, dueItems } from "../components/dashboard/today/attentionItems";
import { homeOpportunities } from "../components/dashboard/today/homeOpportunities";
import type { DecidedOpportunity } from "./agencyOpportunities";
import { EMPTY_LISTING, addListing, listingErrors, parseListings, pipeline, updateListing } from "./listings";

const NOW = new Date("2026-12-27T12:00:00Z");
const TODAY = "2026-12-27";
const withTask = { ...EMPTY_LISTING, propertyId: "home-1", nextTask: "  Send the   net sheet ", nextTaskOn: TODAY };

describe("the next task of a listing", () => {
  test("a listing saved before there were tasks still opens, without one", () => {
    const [{ nextTask: _task, nextTaskOn: _day, ...old }] = addListing([], { ...EMPTY_LISTING, propertyId: "home-1", listPrice: 450_000, notes: "Corner lot" }, "l1", NOW);
    const [read] = parseListings(JSON.stringify([old]));

    expect(read).toMatchObject({ id: "l1", listPrice: 450_000, notes: "Corner lot", nextTask: "", nextTaskOn: null });
  });

  test("is tidied and kept, and its day goes with it when it is done", () => {
    const list = addListing([], withTask, "l1", NOW);
    expect(list[0]).toMatchObject({ nextTask: "Send the net sheet", nextTaskOn: TODAY });
    expect(updateListing(list, "l1", { nextTask: "" }, NOW)[0]).toMatchObject({ nextTask: "", nextTaskOn: null });
    expect(listingErrors([], { ...withTask, nextTaskOn: "0026-12-27" }, null, TODAY).nextTaskOn).toBeDefined();
  });

  test("needs attention on its day, and not before", () => {
    const listings = addListing([], withTask, "l1", NOW);
    const at = (today: string) => attentionList({ rows: [], clients: [], listings, valuations: [], followUps: [], recordOf: () => null, typicalOf: () => null, staleAfterDays: 21, today }).items;
    expect(at(TODAY)).toMatchObject([{ kind: "listing", id: "l1", title: "Send the net sheet", flag: "Today" }]);
    expect(at("2026-12-26")).toEqual([]);
  });
});

test("the Dashboard dates its tasks and names a listing once, and Tasks keeps everything", () => {
  const listings = [...addListing([], { ...withTask, stage: "active", listedOn: "2026-11-01" }, "l1", NOW)].map((listing) => ({ ...listing, presentation: "draft" as const }));
  const input = { rows: [], clients: [], listings, valuations: [], followUps: [], recordOf: () => null, typicalOf: () => ({ days: 20, basis: "median of 6 sales", kind: "records" as const }), staleAfterDays: 21, today: TODAY };
  const labels = (items: ReturnType<typeof dueItems>) => items.map((item) => (item.kind === "followUp" ? item.kind : item.label));
  expect(labels(dueItems(input))).toEqual(["Listing task"]);
  expect(labels(attentionList(input).items)).toEqual(["Listing task", "Listing to review", "Report in draft"]);

  const opportunity = (change: Partial<DecidedOpportunity>) => ({ assignee: null, isDismissed: false, target: { kind: "listing", id: "l1" }, ...change }) as DecidedOpportunity;
  const price = opportunity({ id: "price:l1", kind: "price" });
  const refresh = opportunity({ id: "refresh:l1", kind: "refresh", target: { kind: "valuation", id: "v1" } });
  expect(homeOpportunities([price, refresh, opportunity({ id: "price:l2", kind: "price" })], null)).toMatchObject({
    rows: [{ item: price, label: "Review the price \u00b7 Refresh the valuation" }, { item: { id: "price:l2" }, label: "Review the price" }],
    total: 3,
    valuationIds: ["v1"],
  });
  expect(homeOpportunities([price, { ...refresh, isDismissed: true }], null)).toMatchObject({ total: 1, valuationIds: [] });
});

test("a stage without a list price has no total, never zero", () => {
  const [lead, appointment] = pipeline(addListing([], withTask, "l1", NOW));
  expect(lead).toMatchObject({ count: 1, pricedCount: 0, totalValue: null });
  expect(appointment).toMatchObject({ count: 0, totalValue: null });
});
