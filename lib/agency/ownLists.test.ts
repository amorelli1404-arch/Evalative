import { describe, expect, test } from "vitest";
import { followUpsKey, FOLLOW_UPS_KEY } from "../followUps";
import { LOCAL_PORTFOLIO_KEY, localPortfolioKey, readLocalProperties } from "../localPortfolio";
import { DEFAULT_ASSUMPTIONS } from "../premiumTypes";
import { answerOwn, hasOtherAccount, settleOwnLists, unsureItems } from "./ownLists";

const home = (id: string) => ({ id: `local-${id}`, name: `Home ${id}`, location: "", savedAt: "2026-12-01T12:00:00.000Z", assumptions: DEFAULT_ASSUMPTIONS });
const task = (id: string) => ({ id, text: `Task ${id}`, dueOn: null, propertyId: null, isDone: false });

/** A browser that refuses what does not fit into `most` characters. */
function fakeBrowser(values: Record<string, unknown>, most = Infinity) {
  let room = most;
  const map = new Map(Object.entries(values).map(([key, value]) => [key, JSON.stringify(value)]));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      const others = Array.from(map).reduce((size, [name, text]) => size + (name === key ? 0 : text.length), 0);
      if (others + value.length > room) throw new Error("full");
      map.set(key, value);
    },
    removeItem: (key: string) => void map.delete(key),
    makeRoom: () => { room = Infinity; },
    keys: () => Array.from(map.keys()),
  };
}
const open = (browser: ReturnType<typeof fakeBrowser>, accountId: string | null) => settleOwnLists(browser, browser.keys(), accountId);
const homesOf = (browser: ReturnType<typeof fakeBrowser>, accountId: string | null) => readLocalProperties(browser, accountId).map(({ id }) => id);

describe("typed-in properties and tasks from before each account had its own", () => {
  test("somebody alone in the browser keeps all of it without a question, also when the browser is nearly full", () => {
    const old = { [LOCAL_PORTFOLIO_KEY]: [home("a"), home("b")], [FOLLOW_UPS_KEY]: [task("t1")] };
    const browser = fakeBrowser(old, JSON.stringify(old[LOCAL_PORTFOLIO_KEY]).length + 200);
    open(browser, "ann");
    expect(homesOf(browser, "ann")).toEqual(["local-a", "local-b"]);
    expect(browser.getItem(followUpsKey("ann"))).toBe(JSON.stringify([task("t1")]));
    expect(browser.getItem(LOCAL_PORTFOLIO_KEY)).toBeNull();
    expect(hasOtherAccount(browser, browser.keys(), "ann")).toBe(false);

    // What was typed in while signed out goes along too, and the next account finds none of it.
    browser.makeRoom();
    browser.setItem(localPortfolioKey(null), JSON.stringify([home("b"), home("c")]));
    open(browser, "ann");
    open(browser, "ben");
    expect(homesOf(browser, "ann")).toEqual(["local-a", "local-b", "local-c"]);
    expect([homesOf(browser, "ben"), unsureItems(browser, "ben").asked]).toEqual([[], []]);
  });

  test("where another account has been, nothing is taken until the person says so, and each is asked once", () => {
    const browser = fakeBrowser({ [LOCAL_PORTFOLIO_KEY]: [home("a"), home("b")], [FOLLOW_UPS_KEY]: [task("t1")], "evalative.agency.member.v1:cara": "1" });
    open(browser, "ann");
    expect(homesOf(browser, "ann")).toEqual([]);
    const { asked } = unsureItems(browser, "ann");
    expect(asked.map(({ label }) => label).sort()).toEqual(["Home a", "Home b", "Task t1"]);

    answerOwn(browser, "ann", asked, new Set(["local-a"]));
    expect(homesOf(browser, "ann")).toEqual(["local-a"]);
    expect(unsureItems(browser, "ann").asked).toEqual([]);
    // The rest is still there for whoever it belongs to, and what is Ann's is not offered to them.
    open(browser, "ben");
    const forBen = unsureItems(browser, "ben").asked;
    expect(forBen.map(({ id }) => id).sort()).toEqual(["local-b", "t1"]);
    answerOwn(browser, "ben", forBen, new Set(["local-b", "t1"]));
    expect([homesOf(browser, "ann"), homesOf(browser, "ben")]).toEqual([["local-a"], ["local-b"]]);
    expect([browser.getItem(LOCAL_PORTFOLIO_KEY), browser.getItem(FOLLOW_UPS_KEY)]).toEqual([null, null]);
  });
});
