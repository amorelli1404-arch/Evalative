import { expect, test } from "vitest";
import { searchCommands } from "./commandSearch";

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
