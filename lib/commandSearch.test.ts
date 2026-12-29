import { expect, test } from "vitest";
import { capGroups, gatherGroups, searchCommands } from "./commandSearch";

const entries = [
  { id: "1", label: "Current valuation" }, { id: "2", label: "Rental", keywords: "income" }, { id: "3", label: "12 Test St", keywords: "Austin Rent" }, { id: "4", label: "Market rent" },
];
const find = (query: string) => searchCommands(entries, query).map((entry) => entry.id);

test("an empty search keeps everything in order", () => expect(find(" ")).toEqual(["1", "2", "3", "4"]));
test("ranks a leading match, then a word start, then the rest", () => expect(find("rent")).toEqual(["2", "4", "1", "3"]));
test("every word must match", () => {
  expect(find("test austin")).toEqual(["3"]);
  expect(find("test reno")).toEqual([]);
});

test("results are gathered under one heading each, the best match's group first", () => {
  const entry = (id: string, group: string) => ({ id, group, label: id });
  const gathered = gatherGroups([entry("a", "Reports"), entry("b", "Go to"), entry("c", "Reports"), entry("d", "Go to")]);
  expect(gathered.map((item) => item.id)).toEqual(["a", "c", "b", "d"]);
  expect(gatherGroups([])).toEqual([]);
});

test("a long search lists the best of each kind and says that there is more", () => {
  const many = Array.from({ length: 60 }, (_, index) => ({ id: `c${index}`, group: "Clients", label: `Client ${index}` }));
  const { shown, isCut } = capGroups([...many, { id: "l1", group: "Listings", label: "12 Oak St" }], 50);
  expect([shown.length, shown[49].id, shown[50].id, isCut]).toEqual([51, "c49", "l1", true]);
  expect(capGroups(many.slice(0, 50), 50).isCut).toBe(false);
});
