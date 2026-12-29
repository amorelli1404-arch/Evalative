import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerTo, LONGEST } from "../../components/assistant/conversation";
import { GROUP_LABELS, startersFor, TOPICS, topicOf } from "../../components/assistant/topics";
import { isChapterId } from "../../components/marketing/chapters/chapters";
import { PLAN_PRICE } from "../plan";
import { isWorkspaceViewKey } from "../workspaceNav";
import { finderFor, isOtherLanguage, slips } from "./match";

const finder = finderFor(TOPICS);
const found = (text: string) => finder.find(text).topic?.id ?? null;

/** What people type, in their own words. */
const ASKED: readonly [string, string | readonly string[]][] = [
  ["what's evalative?", "what-is-evalative"],
  ["how does evalative work", "how-does-a-valuation-work"],
  ["how do I price a home for my client", "how-does-a-valuation-work"],
  ["can u show me around the site", "show-me-around"],
  ["can i see the sample dashboard", "can-i-try-it-first"],
  ["do I have to create an account first?", "do-i-need-an-account"],
  ["does this work on mobile", "does-it-work-on-a-phone"],
  ["does it work in Canada?", "which-countries"],
  ["how do i use the dashboard", "find-my-way"],
  ["how do i upload my comps", "import-sales"],
  ["can I import an excel spreadsheet", "import-sales"],
  ["am I allowed to use my MLS data", "data-rights"],
  ["does it connect to the mls", "is-evalative-connected-to-my-mls"],
  ["where does your data come from", "where-does-the-data-come-from"],
  ["how do i adjust a comp for a garage", "adjustments"],
  ["how many comps do i need", "value-range"],
  ["why is the evidence limited", "evidence-rating"],
  ["which list price should i pick", "three-list-prices"],
  ["what will my seller net", "net-sheet"],
  ["how do i approve the valuation", "approval"],
  ["how do I print the report", "can-i-export-a-report"],
  ["can i download a pdf", "can-i-export-a-report"],
  ["is it an official appraisal", "is-this-an-appraisal"],
  ["how accurate are the results?", "how-accurate-is-it"],
  ["do you use AI", ["does-ai-make-up-the-numbers", "are-you-a-robot"]],
  ["how is this different from zillow?", "different-from-home-value-sites"],
  ["can you look up an address", "look-up-an-address"],
  ["what do you do with the address", "what-will-you-do-with-my-address"],
  ["how do i add a client", "clients-and-listings"],
  ["will my clients get emails from you", "does-it-send-anything"],
  ["where do the market medians come from", "market-figures"],
  ["do you show schools nearby", "neighborhood-facts"],
  ["can i print a market report for my clients", "market-report"],
  ["what do i need to do today", "what-is-due-today"],
  ["does it find expired listings", "what-are-opportunities"],
  ["who should i call next", "what-are-opportunities"],
  ["how is my team doing this month", "monthly-summary"],
  ["can i analyze a rental for an investor", ["deal-analyzer", "investor-report"]],
  ["what does pass mean", "what-does-the-verdict-mean"],
  ["what happens if interest rates go up", "what-if-rates-change"],
  ["what does sample data mean", "what-do-the-labels-mean"],
  ["do my colleagues see my listings", "agency-workspace"],
  ["how do i invite a new agent", "add-an-agent"],
  ["can we put our logo on it", "branding"],
  ["is my data private?", "is-my-data-saved"],
  ["can we export all our data", "export-our-data"],
  ["i deleted a client by mistake", "restore-removed"],
  ["how do i delete my account", "delete-my-data"],
  ["how much does it cost", "what-does-it-cost"],
  ["is it free?", "what-does-it-cost"],
  ["what's included in the plan", "what-does-the-plan-include"],
  ["i want to book a demo", "how-do-we-start"],
  ["do you need my credit card", "how-do-we-start"],
  ["how many people can use it", "how-many-agents"],
  ["can i get a refund", "what-about-cancellation-and-refunds"],
  ["do you take a commission", "how-does-evalative-make-money"],
  ["what is cap rate", "word-capRate"],
  ["explain cash on cash return", "word-cashOnCash"],
  ["i want to talk to a real person", "contact-a-person"],
  ["are you a bot?", "are-you-a-robot"],
  ["how do i start the 3d flight", "the-3d-flight"],
  ["can i fly through a house", "the-3d-flight"],
  ["i forgot my password", "cannot-log-in"],
  ["hi!", "hello"],
  ["thanks!!", "thanks"],
];

/** The same with slips of the finger. */
const MISTYPED: readonly [string, string][] = [
  ["how acurate is it", "how-accurate-is-it"],
  ["how much dose it cots", "what-does-it-cost"],
  ["is this an apraisal", "is-this-an-appraisal"],
  ["prnt a reprot", "can-i-export-a-report"],
  ["do i need an acount", "do-i-need-an-account"],
  ["how do adjustmnets work", "adjustments"],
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
    const { topic, near } = finder.find("the report, the tax, the kitchen, the flood and the logo");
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
  it("never say another price than the plan's", () => {
    const priced = TOPICS.filter((topic) => topic.group !== "words").flatMap(({ id, answer }) => (answer.join(" ").match(/\$\d+(?:\.\d\d)?/g) ?? []).map((price) => `${id}: ${price}`));
    expect(priced.length).toBeGreaterThan(0);
    for (const said of priced) expect(said).toMatch(new RegExp(`: \\${PLAN_PRICE}$`));
  });
  it("lead only to pages the site has", () => {
    const pages = ["/", "/about", "/pricing", "/faq", "/book-a-demo", "/sample-dashboard", "/sign-in", "/sign-up", "/privacy", "/terms", "/flight"];
    for (const { id, links = [] } of TOPICS) {
      for (const link of links) {
        if (!("href" in link) || link.href.startsWith("mailto:")) continue;
        const [path, anchor] = link.href.split("#");
        expect(pages, `${id} -> ${link.href}`).toContain(path);
        if (!anchor) continue;
        const there = path === "/" ? isChapterId(anchor) : readFileSync(`app${path}/page.tsx`, "utf8").includes(`id="${anchor}"`);
        expect(there, `${id} -> ${link.href}`).toBe(true);
      }
    }
  });
  it("have something to begin with on every page", () => {
    for (const path of ["/", "/pricing", "/faq", "/about", "/privacy", "/book-a-demo", "/sample-dashboard", "/dashboard", "/nowhere"]) expect(startersFor(path), path).toHaveLength(4);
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
