import { expect, test } from "vitest";
import type { PlannedWork } from "../api/agency";
import { assignWork, choicesToSend, choose, countWork, findWork, sharedHomes, whoTakesOver, type Choices } from "./privacyPlan";

const NONE: Choices = new Map();
const PEOPLE = new Set(["ann", "ben"]);
const work = (kind: PlannedWork["kind"], key: string, personId: string | null, reason: PlannedWork["reason"], homes: string[] = []): PlannedWork => ({ kind, key, title: `Title ${key}`, person_id: personId, reason, homes });
const PLAN = [
  work("client", "c1", "ann", "added", ["h1", "h2"]),
  work("client", "c2", "ben", "listing", ["h1"]),
  work("client", "c3", "gone", "added", ["h2"]),
  work("home", "h3", null, "nobody"),
];

test("counts whose work everything is, and what only owners will see", () => {
  const assigned = assignWork(PLAN, NONE, PEOPLE);

  expect(countWork(assigned)).toEqual(new Map([["ann", { clients: 1, other: 0 }], ["ben", { clients: 1, other: 0 }], [null, { clients: 1, other: 1 }]]));
  expect(findWork(assigned, "check", "").map(({ key }) => key)).toEqual(["c2"]);
  expect(findWork(assigned, "nobody", " TITLE H").map(({ key }) => key)).toEqual(["h3"]);
});

test("the homes two people open follow each choice", () => {
  const before = sharedHomes(assignWork(PLAN, NONE, PEOPLE), { h1: "12 Oak St" });
  const choices = choose(choose(NONE, [PLAN[1]], "ann"), [PLAN[3], PLAN[2]], "ben");

  expect(before).toEqual([{ id: "h1", address: "12 Oak St", people: [{ personId: "ann", titles: ["Title c1"] }, { personId: "ben", titles: ["Title c2"] }] }]);
  expect(sharedHomes(assignWork(PLAN, choices, PEOPLE), {}).map(({ id, address }) => [id, address])).toEqual([["h2", null]]);
});

test("sends only what the owner changed or confirmed, and nobody who left", () => {
  const confirmed = choose(NONE, [PLAN[1]], "ben");
  const choices = choose(choose(confirmed, [PLAN[0]], null), [PLAN[2]], "gone");

  expect(assignWork(PLAN, confirmed, PEOPLE)[1]).toMatchObject({ isChosen: true, isNameOnly: false });
  expect(choicesToSend(choices, PEOPLE)).toEqual([{ kind: "client", key: "c2", person_id: "ben" }, { kind: "client", key: "c1", person_id: null }]);
});

test("the manager of their team takes over, or else the owner who removes them", () => {
  const person = (id: string, teamId: string | null, isManager = false, isYou = false) => ({ id, team_id: teamId, is_manager: isManager, is_you: isYou });
  const team = [person("owner", null, false, true), person("other", "t2", true), person("boss", "t1", true), person("ann", "t1")];

  expect(whoTakesOver(team, team[3])?.id).toBe("boss");
  expect(whoTakesOver(team, team[2])?.id).toBe("owner");
});
