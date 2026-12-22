import { describe, expect, it } from "vitest";
import { matchQuestion, suggestQuestions } from "./matcher";
import { questionTitle } from "./questions";
import { QUESTION_IDS, type AdvisorQuestion } from "./types";

const YEAR = 2026;
const context = { assumptions: { holdingYears: 7, interestRatePercent: 6.5 }, limits: { years: { min: 1, max: 40 }, rate: { min: 0, max: 30 } } };
const titleOf = (question: AdvisorQuestion) => questionTitle(question, context);
const match = (text: string) => {
  const result = matchQuestion(text, YEAR);
  return result.status === "matched" ? result.question : null;
};

describe("matchQuestion", () => {
  it.each(["did the rate go up", "how much did my rate go up", "did the interest rate rise 1%", "how much equity did I gain", "did my equity grow last year"])("does not answer a question about the past with a projection: %s", (text) => {
    expect(match(text)).toBeNull();
  });
  it.each([["what if my rate was 3%", "rate_change"], ["how much equity will I have in five years", "equity"]])("still answers: %s", (text, id) => {
    expect(match(text)?.id).toBe(id);
  });

  it.each(QUESTION_IDS.map((id) => [titleOf({ id, params: {} }), id]))("matches its own title: %s", (title, id) => {
    expect(match(title)?.id).toBe(id);
  });

  it.each<[string, AdvisorQuestion]>([
    ["how much is my house worth", { id: "value", params: {} }],
    ["What's the value of my home today?", { id: "value", params: {} }],
    ["has my home gone up in value since last time", { id: "value_change", params: {} }],
    ["did the price drop since the last valuation", { id: "value_change", params: {} }],
    ["should I remodel the kitchen", { id: "kitchen", params: {} }],
    ["will my kitchen renovation pay off".replace(" off", ""), { id: "kitchen", params: {} }],
    ["how much can I rent my house for", { id: "rent", params: {} }],
    ["similar homes near me", { id: "comparables", params: {} }],
    ["what happens if I sell in 5 years?", { id: "sell_later", params: { years: 5 } }],
    ["What if I sell in five years", { id: "sell_later", params: { years: 5 } }],
    ["if I sell in 18 months", { id: "sell_later", params: { years: 1.5 } }],
    ["what if I sell next year", { id: "sell_later", params: { years: 1 } }],
    ["what if I sell in 2030", { id: "sell_later", params: { years: 4 } }],
    ["what if I sell in a few years", { id: "sell_later", params: {} }],
    ["what if prices fall by 12.5 percent", { id: "price_change", params: { percent: -12.5 } }],
    ["what if my home value goes down 10%", { id: "price_change", params: { percent: -10 } }],
    ["what if the market crashes", { id: "price_change", params: {} }],
    ["what if prices rise 5%", { id: "price_change", params: { percent: 5 } }],
    ["what if my mortgage rate goes up by 2 points", { id: "rate_change", params: { points: 2 } }],
    ["what if interest rates increase 50 bps", { id: "rate_change", params: { points: 0.5 } }],
    ["what if my rate goes up half a point", { id: "rate_change", params: { points: 0.5 } }],
    ["what if my rate drops 1%", { id: "rate_change", params: { points: -1 } }],
    ["what if my mortgage rate goes up to 7%", { id: "rate_change", params: { targetRate: 7 } }],
    ["how much equity will I have in ten years", { id: "equity", params: { years: 10 } }],
    ["should I sell or keep my home", { id: "sell_or_rent", params: {} }],
    ["sell or rent out?", { id: "sell_or_rent", params: {} }],
    ["what would make this a good deal", { id: "verdict", params: {} }],
    ["what to check before I buy another one", { id: "before_buying", params: {} }],
  ])("reads %s", (text, question) => {
    expect(match(text)).toEqual(question);
  });

  it.each([
    "", "   ", "hello", "asdf qwerty",
    "is a new roof worth it", "is it worth it", "what is my property tax", "will I get a tenant with a dog",
    "should I not sell my home",
    // More than one subject, or more than one number.
    "should I renovate my kitchen or rent it out", "what if I sell in 5 or 10 years", "what if prices fall 10% and I sell",
    // A number the question has no place for.
    "is a $40,000 kitchen worth it", "what if I sell for $500,000", "what will my home be worth in 5 years",
    "what rent could I get in 3 years", "what if prices fall to 300000", "what if I sell in 2020",
    // A change with no direction, or both.
    "what if prices change 5%", "what if prices rise or fall 5%", "what if rent falls 10%",
    "what is my mortgage rate", "when should I sell my home", "what if I sell now",
  ])("does not guess at: %s", (text) => {
    expect(match(text)).toBeNull();
  });

  it("lists the closest questions when it gives up", () => {
    const closest = (text: string) => {
      const result = matchQuestion(text, YEAR);
      return result.status === "unmatched" ? result.closest : [];
    };
    expect(closest("is a $40,000 kitchen worth it")[0]).toBe("kitchen");
    expect(closest("what if rent falls 10%")).toContain("rent");
    expect(closest("hello")).toEqual(["value", "rent", "sell_later"]);
    expect(closest("sell rent kitchen equity rate worth").length).toBeLessThanOrEqual(3);
  });
});

describe("suggestQuestions", () => {
  it("offers nothing for an empty field", () => {
    expect(suggestQuestions(" ", titleOf, YEAR)).toEqual([]);
  });

  it("finds questions by the words in them", () => {
    expect(suggestQuestions("kitch", titleOf, YEAR).map(({ id }) => id)).toEqual(["kitchen"]);
  });

  it("puts the understood question first, with its number, and lists it once", () => {
    const found = suggestQuestions("sell in 5 years", titleOf, YEAR);
    expect(found[0]).toEqual({ id: "sell_later", params: { years: 5 } });
    expect(found.filter(({ id }) => id === "sell_later")).toHaveLength(1);
  });
});
