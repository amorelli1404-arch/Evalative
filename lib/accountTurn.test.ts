import { expect, test } from "vitest";
import { mayReopen, nextAccountTurn } from "./accountTurn";

test("learning who is signed in is not a change of account, another account is", () => {
  const unknown = { accountId: undefined, turn: 0 };
  expect(nextAccountTurn(unknown, undefined)).toBe(unknown);
  const first = nextAccountTurn(unknown, "user_1");
  expect(first).toEqual({ accountId: "user_1", turn: 0 });
  expect(nextAccountTurn(first, "user_1")).toBe(first);
  expect(nextAccountTurn(first, undefined)).toBe(first);
  expect(nextAccountTurn(first, null).turn).toBe(1);
  expect(nextAccountTurn(first, "user_2")).toEqual({ accountId: "user_2", turn: 1 });
});

test("a remembered property opens again only for the account that had it open", () => {
  expect(mayReopen("user_1", "user_1")).toBe(true);
  expect(mayReopen("user_1", "user_2")).toBe(false);
  expect(mayReopen("user_1", null)).toBe(false);
  expect(mayReopen(null, "user_2")).toBe(true);
});
