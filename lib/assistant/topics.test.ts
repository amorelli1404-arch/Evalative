import { describe, expect, it } from "vitest";
import { answerTo, LONGEST } from "../../components/assistant/conversation";
import { GROUP_LABELS, startersFor, TOPICS, topicOf } from "../../components/assistant/topics";
import { PLANS } from "../../components/marketing/plans/data";
import { REPORT_PRICE } from "../offers";
import { isWorkspaceViewKey } from "../workspaceNav";
import { finderFor, isOtherLanguage, slips } from "./match";

const finder = finderFor(TOPICS);
const found = (text: string) => finder.find(text).topic?.id ?? null;

/** What people type, in their own words. */
const ASKED: readonly [string, string | readonly string[]][] = [
  ["what's evalative?", "what-is-evalative"],
  ["What exactly is this website for", "what-is-evalative"],
  ["how do u work out the answer", "how-it-works"],
  ["how does evalative work", "how-it-works"],
  ["can u show me around the site", "show-me-around"],
  ["i want a tour pls", "show-me-around"],
  ["which features work today?", "what-can-i-do-today"],
  ["can I use this for my own house?", "can-i-use-my-own-home"],
  ["how do I enter my own numbers", "can-i-use-my-own-home"],
  ["where can i type my own price and rent", "can-i-use-my-own-home"],
  ["do I have to create an account first?", "do-i-need-an-account"],
  ["is signing up required", "do-i-need-an-account"],
  ["is the sample home a real house", "what-is-the-sample-home"],
  ["is there an iphone app", "does-it-work-on-a-phone"],
  ["does this work on mobile", "does-it-work-on-a-phone"],
  ["does it work in Canada?", "which-countries"],
  ["can i use this in the uk", "which-countries"],
  ["what kind of decisions can you help me with", "which-decisions"],
  ["is it better to buy or to rent", "rent-or-buy"],
  ["should we buy a house or keep renting", "rent-or-buy"],
  ["should I sell my house or rent it out", "sell-or-rent-out"],
  ["is renovating worth it", "renovate-or-not"],
  ["should i remodel before i sell", "renovate-or-not"],
  ["can I refinance", "when-is-refinance-coming"],
  ["refi or keep my loan", "when-is-refinance-coming"],
  ["is it an official appraisal", "is-this-an-appraisal"],
  ["will my bank accept this report", ["is-this-an-appraisal", "can-i-export-a-report"]],
  ["how accurate are the results?", "how-accurate-is-it"],
  ["can i trust this", "how-accurate-is-it"],
  ["is this a scam?", "how-accurate-is-it"],
  ["do you use AI", ["does-ai-make-up-the-numbers", "are-you-a-robot"]],
  ["are the numbers made up by ai?", "does-ai-make-up-the-numbers"],
  ["what does pass mean", "what-does-the-verdict-mean"],
  ["what's the meaning of investigate", "what-does-the-verdict-mean"],
  ["how is the score calculated?", "how-is-the-score-made"],
  ["why is the score so low", "how-is-the-score-made"],
  ["why does it say pass when buying is ahead", "why-is-the-sample-a-pass"],
  ["what does needs more information mean", "what-does-not-enough-data-mean"],
  ["how is this different from zillow?", "different-from-home-value-sites"],
  ["where does your data come from", "where-does-the-data-come-from"],
  ["what are your sources", "where-does-the-data-come-from"],
  ["is the data real time", "is-the-data-live"],
  ["are these live listings", "is-the-data-live"],
  ["where can i find my property tax", "where-do-i-find-my-numbers"],
  ["what information do I need to start", "where-do-i-find-my-numbers"],
  ["how much is my house worth?", "what-is-my-home-worth"],
  ["what's the mortgage rate today", "todays-mortgage-rates"],
  ["can you look up my address", "what-will-you-do-with-my-address"],
  ["is my data private?", "is-my-data-saved"],
  ["do you sell my information", "is-my-data-saved"],
  ["where is my data stored", "is-my-data-saved"],
  ["can I see my numbers on my other computer", "is-my-data-saved"],
  ["how do i delete my account", "delete-my-data"],
  ["remove my data please", "delete-my-data"],
  ["can i compare two homes", "can-i-track-more-than-one-home"],
  ["how many properties can I save", "can-i-track-more-than-one-home"],
  ["how do I print the report", "can-i-export-a-report"],
  ["can i download a pdf", "can-i-export-a-report"],
  ["what does sample data mean", "what-do-the-labels-mean"],
  ["how can i reset everything", "reset-the-numbers"],
  ["undo what i changed", "reset-the-numbers"],
  ["how much does it cost", "what-does-it-cost"],
  ["is it free?", "what-does-it-cost"],
  ["what are your prices", "what-does-it-cost"],
  ["do you need my credit card", "what-does-it-cost"],
  ["what's the difference between Pro and Max", "what-will-free-pro-and-max-include"],
  ["which plan is right for me", "what-will-free-pro-and-max-include"],
  ["what's included in max", "what-will-free-pro-and-max-include"],
  ["how can i subscribe to pro", "can-i-pay-for-pro-or-max-today"],
  ["how do i upgrade", "can-i-pay-for-pro-or-max-today"],
  ["I only need one report", "can-i-get-just-one-report"],
  ["i'm a real estate agent", "is-there-a-plan-for-professionals"],
  ["do you have something for brokers", "is-there-a-plan-for-professionals"],
  ["how do i cancel", "what-about-cancellation-and-refunds"],
  ["can i get a refund", "what-about-cancellation-and-refunds"],
  ["how do you make money", "how-does-evalative-make-money"],
  ["do you take a commission", "how-does-evalative-make-money"],
  ["how do i use the dashboard", "find-my-way"],
  ["i don't understand this dashboard", "find-my-way"],
  ["what if prices drop 10%", ["what-if", "ask-about-one-home"]],
  ["can i test different scenarios", "what-if"],
  ["what happens if interest rates go up", "what-if-rates-change"],
  ["how much rent can i get", "what-could-it-rent-for"],
  ["how much house can i afford", "can-i-afford-it"],
  ["what would my monthly payment be", "can-i-afford-it"],
  ["how much is a new kitchen", "kitchen-cost"],
  ["can i track my renovation budget", "track-a-renovation"],
  ["is there flood risk information", "neighborhood-facts"],
  ["do you show schools nearby", "neighborhood-facts"],
  ["will you email me updates", ["will-you-tell-me-when-something-changes"]],
  ["can i get alerts", "will-you-tell-me-when-something-changes"],
  ["what is cap rate", "word-capRate"],
  ["what does ltv mean?", "word-ltv"],
  ["explain cash on cash return", "word-cashOnCash"],
  ["whats equity", "word-equity"],
  ["what are closing costs", "word-closingCosts"],
  ["meaning of dscr", "word-dscr"],
  ["how do i contact you", "contact-a-person"],
  ["is there a phone number", "contact-a-person"],
  ["i want to talk to a real person", "contact-a-person"],
  ["are you a bot?", "are-you-a-robot"],
  ["is this chat ai", "are-you-a-robot"],
  ["what is the drone thing", "the-3d-flight"],
  ["show me the 3d house", "the-3d-flight"],
  ["are the houses in the pictures for sale", "photos-on-the-site"],
  ["where is your privacy policy", "terms-and-privacy"],
  ["i forgot my password", "cannot-log-in"],
  ["hi!", "hello"],
  ["thanks!!", "thanks"],
];

/** The same with slips of the finger. */
const MISTYPED: readonly [string, string][] = [
  ["how acurate is it", "how-accurate-is-it"],
  ["how much dose it cots", "what-does-it-cost"],
  ["is this an apraisal", "is-this-an-appraisal"],
  ["can i refinace", "when-is-refinance-coming"],
  ["prnt a reprot", "can-i-export-a-report"],
  ["do i need an acount", "do-i-need-an-account"],
  ["differnce between pro and max", "what-will-free-pro-and-max-include"],
  ["is a rennovation worth it", "renovate-or-not"],
  ["what is a vacency allowance", "word-vacancyAllowance"],
  ["wat is evalative", "what-is-evalative"],
];

/** Nothing on the site answers these. Guessing would be worse than saying so. */
const OUTSIDE = [
  "what's the weather tomorrow",
  "write me a poem",
  "who won the game last night",
  "how do i cook rice",
  "what is the capital of france",
  "tell me a joke",
  "asdkjhasd",
  "bitcoin prediction",
  "translate this sentence",
  "my cat is sick",
];

describe("the assistant finds the answer", () => {
  it.each(ASKED)("%s", (text, ids) => {
    expect([ids].flat()).toContain(found(text));
  });
  it.each(MISTYPED)("mistyped: %s", (text, id) => {
    expect(found(text)).toBe(id);
  });
  it("answers every question it lists, and every way of asking it knows, with that very answer", () => {
    const wrong = TOPICS.flatMap((topic) => [topic.question, ...topic.asks].filter((text) => found(text) !== topic.id).map((text) => `${text} -> ${found(text)}, not ${topic.id}`));
    expect(wrong).toEqual([]);
  });
  it.each(OUTSIDE)("does not guess: %s", (text) => {
    expect(found(text)).toBeNull();
  });
  it("names what might be meant when it has no answer", () => {
    const { topic, near } = finder.find("the report, the tax, the kitchen, the flood and the loan");
    expect(topic).toBeNull();
    expect(near.length).toBeGreaterThan(0);
    expect(near.length).toBeLessThanOrEqual(3);
  });
  it("takes nothing, and a lot, without falling over", () => {
    expect(found("")).toBeNull();
    expect(found("   ?!  ")).toBeNull();
    expect(() => finder.find("rent ".repeat(400))).not.toThrow();
  });
});

describe("slips of the finger", () => {
  it("counts a letter missing, extra, wrong or swapped once", () => {
    for (const typed of ["apraisal", "apppraisal", "apprausal", "appriasal"]) expect(slips(typed, "appraisal", 2)).toBe(1);
    expect(slips("rent", "refinance", 2)).toBeGreaterThan(2);
  });
});

describe("another language", () => {
  it.each(["kaç para", "bu site ne işe yarıyor", "¿cuánto cuesta?", "сколько это стоит", "これは何ですか", "nedir bu fiyat"])("is noticed: %s", (text) => {
    expect(isOtherLanguage(text)).toBe(true);
  });
  it.each(["how much is it?", "What’s “Pass”?", "is it free 🙂", "I'm in Illinois", "rent vs buy – which one", "It is"])("is not seen in English: %s", (text) => {
    expect(isOtherLanguage(text)).toBe(false);
  });
});

describe("the answers themselves", () => {
  it("each have an id of their own, and lead only to answers and pages that exist", () => {
    expect(new Set(TOPICS.map(({ id }) => id)).size).toBe(TOPICS.length);
    for (const { id, next = [], links = [], group } of TOPICS) {
      for (const other of next) expect(topicOf(other), `${id} -> ${other}`).not.toBeNull();
      expect(next, id).not.toContain(id);
      expect(next.length, id).toBeLessThanOrEqual(4);
      for (const link of links) if ("view" in link) expect(isWorkspaceViewKey(link.view), `${id} -> ${link.view}`).toBe(true);
      if (group) expect(GROUP_LABELS[group]).toBeTruthy();
    }
  });
  it("are short enough to read in a small window", () => {
    for (const { id, answer } of TOPICS) for (const paragraph of answer) expect(paragraph.length, id).toBeLessThanOrEqual(440);
  });
  it("never say another price than the plans do", () => {
    const real = new Set([...PLANS.map(({ price }) => price), REPORT_PRICE]);
    for (const { id, answer, group } of TOPICS.filter((topic) => topic.group === "plans")) {
      for (const price of answer.join(" ").match(/\$\d+(?:\.\d\d)?/g) ?? []) expect(real, `${id}, ${group}: ${price}`).toContain(price);
    }
  });
  it("have something to begin with on every page", () => {
    for (const path of ["/", "/pricing", "/faq", "/about", "/privacy", "/contact-sales", "/demo-dashboard-max", "/demo-dashboard-pro", "/dashboard", "/nowhere"]) expect(startersFor(path), path).toHaveLength(4);
  });
});

describe("what is said back", () => {
  it.each(["bu site kaç para", "¿cuánto cuesta?", "wie viel kostet das"])("never guesses at another language: %s", (text) => {
    expect(answerTo(text)).toMatchObject({ topic: null, isForeign: true, near: [] });
  });
  it("keeps the question as it was typed, but not without end", () => {
    expect(answerTo("  how much is it  ")).toMatchObject({ asked: "how much is it", topic: { id: "what-does-it-cost" } });
    expect(answerTo("rent ".repeat(200)).asked).toHaveLength(LONGEST);
  });
});
