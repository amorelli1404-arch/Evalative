import { describe, expect, test } from "vitest";
import { GUIDE_SEEN_KEY } from "./decisionGuide";
import { TOUR_INVITE_KEY, rememberInvite, shouldInvite } from "./firstVisit";

function storeOf(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

const blocked = {
  getItem: (): string | null => {
    throw new Error("blocked");
  },
  setItem: (): void => {
    throw new Error("blocked");
  },
};

describe("the invitation to the tour", () => {
  test("is made to someone new", () => {
    expect(shouldInvite(storeOf())).toBe(true);
  });

  test.each(["started", "dismissed"] as const)("is not made again once it was %s", (answer) => {
    const store = storeOf();
    rememberInvite(store, answer);
    expect(shouldInvite(store)).toBe(false);
    expect(store.getItem(TOUR_INVITE_KEY)).toBe(answer);
  });

  test("is not made to someone who has already used the dashboard's opening question", () => {
    expect(shouldInvite(storeOf({ [GUIDE_SEEN_KEY]: "1" }))).toBe(false);
  });

  test("is not made where the answer could not be remembered", () => {
    expect(shouldInvite(blocked)).toBe(false);
    expect(() => rememberInvite(blocked, "dismissed")).not.toThrow();
  });
});
