import { expect, test } from "vitest";
import type { AgencyPerson } from "../api/agency";
import { EMPTY_CLIENT, addClient, clientErrors } from "../clients";
import { restoreClient } from "../removedRecords";
import { canBeWithColleague, canGiveAway, homesNotListed, peopleToGiveTo, scopeOf } from "./workScope";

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
