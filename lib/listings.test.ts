import { describe, expect, test } from "vitest";
import { attentionList } from "../components/dashboard/today/attentionItems";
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
    const at = (today: string) => attentionList({ rows: [], clients: [], listings, valuations: [], followUps: [], recordOf: () => null, typicalOf: () => null, today }).items;
    expect(at(TODAY)).toMatchObject([{ kind: "listing", id: "l1", title: "Send the net sheet", flag: "Today" }]);
    expect(at("2026-12-26")).toEqual([]);
  });
});

test("a stage without a list price has no total, never zero", () => {
  const [lead, appointment] = pipeline(addListing([], withTask, "l1", NOW));
  expect(lead).toMatchObject({ count: 1, pricedCount: 0, totalValue: null });
  expect(appointment).toMatchObject({ count: 0, totalValue: null });
});
