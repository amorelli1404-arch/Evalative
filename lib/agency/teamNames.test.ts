import { expect, test } from "vitest";
import { NO_TEAM, findPeople, nameToPick, personOptions, sharedNames } from "./teamNames";

test("two people with one name are told apart by their email address, and nobody else is", () => {
  const team = [
    { name: "Sam Lee", email: "sam1@example.com" }, { name: " sam lee", email: "sam2@example.com" },
    { name: "Ann Poe", email: "ann@example.com" }, { name: null, email: "x@example.com" }, { name: "", email: "y@example.com" },
  ];

  const shared = sharedNames(team);

  expect(shared).toEqual(["Sam Lee"]);
  expect(team.map((person) => nameToPick(person, shared))).toEqual(["Sam Lee (sam1@example.com)", " sam lee (sam2@example.com)", "Ann Poe", "x@example.com", "y@example.com"]);
});

const TEAMS = [{ id: "t1", name: "North" }, { id: "t2", name: "South" }];
const PEOPLE = [
  { id: "a", name: "Zoe Hall", email: "zoe@example.com", team_id: "t2" }, { id: "b", name: "Me Myself", email: "me@example.com", team_id: "t2", is_you: true },
  { id: "c", name: "Bo Kerr", email: "bo@example.com", team_id: null }, { id: "d", name: "Ann Poe", email: "ann@north.example.com", team_id: "t1" }, { id: "e", name: "Al Reyes", email: "al@example.com", team_id: "t2" },
];

test("people to pick from are sorted by name under their team, with oneself first and those without a team last", () => {
  const nameOf = ({ name }: { name: string }) => name;

  expect(personOptions(PEOPLE, TEAMS, nameOf)).toEqual([
    { value: "b", label: "Me Myself" }, { value: "d", label: "Ann Poe", group: "North" }, { value: "e", label: "Al Reyes", group: "South" }, { value: "a", label: "Zoe Hall", group: "South" }, { value: "c", label: "Bo Kerr", group: "No team" },
  ]);
  expect(personOptions(PEOPLE, [], nameOf).map((option) => [option.label, option.group])).toEqual([["Me Myself", undefined], ["Al Reyes", undefined], ["Ann Poe", undefined], ["Bo Kerr", undefined], ["Zoe Hall", undefined]]);
});

test("a long list of people is searched by name or email, and by team", () => {
  const found = (text: string, teamId = "") => findPeople(PEOPLE, text, teamId).map(({ id }) => id);

  expect([found(""), found(" poe  ANN "), found("north.example"), found("example", "t2"), found("", NO_TEAM), found("nobody")]).toEqual([["a", "b", "c", "d", "e"], ["d"], ["d"], ["a", "b", "e"], ["c"], []]);
});
