import { expect, test } from "vitest";
import type { AgencyPerson } from "../api/agency";
import { EMPTY_CLIENT, addClient, clientErrors, clientRows, clientTotals } from "../clients";
import { restoreClient } from "../removedRecords";
import { canBeWithColleague, canGiveAway, currentChoice, homesNotListed, isChosen, peopleChoices, peopleToGiveTo, scopeOf } from "./workScope";

const person = (id: string, more: Partial<AgencyPerson> = {}): AgencyPerson => ({ id, name: id, email: `${id}@example.com`, role: "agent", joined_at: "2026-12-01T15:00:00Z", is_you: false, is_manager: false, team_id: null, ...more });
/** Mia manages Ann's team. Ben is in another one, and Olga owns the agency. */
const teamSeenBy = (id: string): AgencyPerson[] =>
  [person("olga", { role: "owner" }), person("mia", { team_id: "north", is_manager: true }), person("ann", { team_id: "north" }), person("ben", { team_id: "south" })]
    .map((one) => ({ ...one, is_you: one.id === id }));
const scopeFor = (id: string, isPrivate: boolean) =>
  scopeOf({ agency: { id: "a1" } as never, role: id === "olga" ? "owner" : "agent", team: teamSeenBy(id), is_private: isPrivate });
const ids = (people: readonly AgencyPerson[]) => people.map(({ id }) => id);

test("nothing changes for anybody while everybody sees everything", () => {
  expect(["olga", "mia", "ann"].map((id) => scopeFor(id, false))).toEqual([null, null, null]);
  expect(canBeWithColleague(null)).toBe(false);
  expect(["olga", "mia", "ann"].map((id) => scopeFor(id, true))).toEqual(["all", "team", "own"]);
});

test("a manager gives the team's work within the team, and their own to anybody", () => {
  const team = teamSeenBy("mia");
  const [olga, mia, ann, ben] = team;
  expect([olga, mia, ann, ben, null].map((current) => canGiveAway("team", false, team, current))).toEqual([false, true, true, false, false]);
  expect(ids(peopleToGiveTo("team", team, ann))).toEqual(["mia"]);
  expect(ids(peopleToGiveTo("team", team, mia))).toEqual(["olga", "ann", "ben"]);
});

test("two agents can each have a client of one name, and one agent cannot", () => {
  const now = new Date("2026-12-29T15:00:00Z");
  const details = { ...EMPTY_CLIENT, name: "Ann Ortiz" };
  const bens = addClient([], details, "c1", now);
  expect(clientErrors(bens, details, null, () => false).name).toBeUndefined();
  expect(clientErrors(bens, details, null).name).toBeDefined();
  // The same when a removed one is brought back.
  const removed = { ...bens[0], id: "c2" };
  const nameOnceBack = (isSamePerson?: () => boolean) => {
    const result = restoreClient(bens, removed, isSamePerson);
    return "list" in result ? result.list[1].name : result.problem;
  };
  expect([nameOnceBack(() => false), nameOnceBack()]).toEqual(["Ann Ortiz", "Ann Ortiz (restored)"]);
});

test("only a looked-up home that is not on the list yet is asked for, and once", () => {
  expect(homesNotListed(["h1", "h2", "h2", null, "", "local-1"], ["h1"])).toEqual(["h2"]);
});

test("whose work can be chosen depends on who looks, and a choice that is gone counts as everyone", () => {
  const stateFor = (id: string, isPrivate: boolean) => ({ agency: { id: "a1" } as never, role: id === "olga" ? "owner" as const : "agent" as const, team: teamSeenBy(id), teams: [{ id: "north", name: "Downtown" }], is_private: isPrivate });
  const labels = (id: string, isPrivate: boolean) => peopleChoices(stateFor(id, isPrivate)).map(({ label }) => label);
  expect(labels("olga", true)).toEqual(["Everyone", "Me", "Nobody", "Downtown", "ann", "mia", "ben"]);
  expect(labels("ann", false)).toEqual(["Everyone", "Me", "Nobody", "Downtown", "mia", "ben", "olga"]);
  expect([labels("mia", true), labels("ann", true)]).toEqual([["Your team", "Me", "ann"], []]);
  // Ben is no choice of Mia's, and a team that was removed is nobody's.
  expect([currentChoice(stateFor("mia", true), "person:ben"), currentChoice(stateFor("olga", true), "team:gone"), currentChoice(stateFor("olga", true), "person:ben")]).toEqual(["", "", "person:ben"]);
});

test("a choice holds the work of its people, and nobody's is also what somebody who left had", () => {
  const state = { agency: { id: "a1" } as never, role: "owner" as const, team: teamSeenBy("olga"), teams: [{ id: "north", name: "Downtown" }], is_private: true };
  // Undefined: added a moment ago and not saved yet, so it is one's own.
  const people = ["mia", "ann", "ben", "olga", null, "left", undefined];
  const shown = (choice: string) => people.filter(isChosen(state, choice));
  expect(shown("")).toEqual(people);
  expect(shown("team:north")).toEqual(["mia", "ann"]);
  expect(shown("person:olga")).toEqual(["olga", undefined]);
  expect(shown("nobody")).toEqual([null, "left"]);
  const rows = clientRows(["c1", "c2"].map((id) => ({ ...EMPTY_CLIENT, id, propertyIds: [], addedAt: "2026-12-29T15:00:00Z", name: id })), [], "2026-12-29");
  const personOf: Record<string, string> = { c1: "ann", c2: "ben" };
  expect(clientTotals(rows.filter(({ client }) => isChosen(state, "team:north")(personOf[client.id]))).openCount).toBe(1);
});
