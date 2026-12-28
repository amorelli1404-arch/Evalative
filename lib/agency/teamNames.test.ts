import { expect, test } from "vitest";
import { nameToPick, sharedNames } from "./teamNames";

test("two people with one name are told apart by their email address, and nobody else is", () => {
  const team = [
    { name: "Sam Lee", email: "sam1@example.com" }, { name: " sam lee", email: "sam2@example.com" },
    { name: "Ann Poe", email: "ann@example.com" }, { name: null, email: "x@example.com" }, { name: "", email: "y@example.com" },
  ];

  const shared = sharedNames(team);

  expect(shared).toEqual(["Sam Lee"]);
  expect(team.map((person) => nameToPick(person, shared))).toEqual(["Sam Lee (sam1@example.com)", " sam lee (sam2@example.com)", "Ann Poe", "x@example.com", "y@example.com"]);
});
