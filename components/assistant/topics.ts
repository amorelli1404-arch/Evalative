// components/assistant/topics.ts
//
// Everything the site's assistant can answer. Ready answers, no AI: each one is
// short, plain and about what one can do today. Whatever another page says
// already comes from that page's own source (the FAQ, the plans, the glossary,
// the labels beside the figures), so the assistant can never say something else.
//
// `asks` are other ways to put the question (lib/assistant/match.ts compares
// what is typed with them). `next` names the questions people tend to ask after.
//
// Never here: anything the site can't do yet as if it could. Where an answer
// depends on whether homes can be looked up by address, both wordings stand
// here (lib/api/config.ts), the one for when they can first.

import { whenServiceIsOn } from "../../lib/api/config";
import type { Askable } from "../../lib/assistant/match";
import { FIGURE_KIND_ORDER, FIGURE_KINDS, FIGURE_SOURCES } from "../../lib/figureKinds";
import { GLOSSARY_TERMS, glossaryEntry, type GlossaryTerm } from "../../lib/glossary";
import { COMPANY_EMAIL } from "../../lib/inquiry";
import { MAX_LOCAL_PROPERTIES } from "../../lib/localPortfolio";
import { REPORT_PRICE } from "../../lib/offers";
import { DEFAULT_ASSUMPTIONS as SAMPLE } from "../../lib/premiumTypes";
import type { DecisionChoice } from "../../lib/viewUrl";
import { ASSESSMENT_THRESHOLDS } from "../../lib/workspaceAnalytics";
import type { WorkspaceViewKey } from "../../lib/workspaceNav";
import { HOME_QUESTIONS } from "../marketing/page/faq/homeQuestions";
import { PLANS_ANSWER, GROUPS } from "../marketing/page/faq/questions";

export type TopicGroup = "start" | "answer" | "numbers" | "plans" | "dashboard" | "words" | "more";

/** Something the assistant does instead of leading somewhere. */
export type AssistantAct = "walk";

export type TopicLink =
  | { label: string; href: string }
  /** A page of the dashboard: the one that is open, or the sample. */
  | { label: string; view: WorkspaceViewKey; decision?: DecisionChoice }
  | { label: string; act: AssistantAct };

export interface Topic extends Askable {
  /** Null: answered when asked, but not in the list of questions. */
  group: TopicGroup | null;
  /** Paragraphs. */
  answer: readonly string[];
  /** Set under the answer as a list. */
  list?: readonly { term: string; text: string }[];
  links?: readonly TopicLink[];
  next?: readonly string[];
}

export const GROUP_LABELS: Record<TopicGroup, string> = {
  start: "Getting started",
  answer: "The answer",
  numbers: "Your numbers",
  plans: "Plans and money",
  dashboard: "Finding your way in the dashboard",
  words: "Words explained",
  more: "Contact and the site",
};

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

/** A question of /faq, with its answer as it stands there. */
function faq(id: string): { id: string; question: string; answer: readonly string[] } {
  const found = GROUPS.flatMap((group) => group.questions).find((q) => q.id === id);
  if (!found) throw new Error(`No such question on /faq: ${id}`);
  return { id, question: found.question, answer: [found.answer] };
}

const START: Topic[] = [
  {
    id: "what-is-evalative",
    group: "start",
    question: "What is Evalative?",
    asks: ["what does evalative do", "what is this site", "what is this", "explain this website to me", "who are you", "what do you do", "tell me about evalative", "purpose of this site"],
    answer: [
      "Evalative helps you decide whether to renovate, sell, rent or buy a home in the United States. It adds up what each choice would cost or earn you, and shows the math.",
      "It helps you compare before you decide. We take no commissions and no referral fees.",
    ],
    links: [{ label: "Show me around", act: "walk" }, { label: "About Evalative", href: "/about" }],
    next: ["how-it-works", "what-can-i-do-today", "how-does-evalative-make-money"],
  },
  {
    id: "how-it-works",
    group: "start",
    question: "How does it work?",
    asks: ["how it works", "how do you calculate the answer", "how is the answer calculated", "what formulas do you use", "explain the math", "methodology"],
    answer: ["You give the numbers: the price, the loan, the rent and how long you plan to stay. We do the math with formulas you can see. You get the choice that leaves you better off, by how much, and why."],
    links: [{ label: "See the steps", href: "/#how-it-works" }, { label: "Pick a question", href: "/#demo" }],
    next: ["can-i-use-my-own-home", "how-accurate-is-it", "where-does-the-data-come-from"],
  },
  {
    id: "show-me-around",
    group: "start",
    question: "Can you show me around?",
    asks: ["show me around", "give me a tour", "guide me", "walk me through the site", "take a tour", "quick tour", "i am new here", "i am lost", "help me", "help"],
    answer: ["Yes. I'll walk you through the homepage in seven short stops. You press Next, and you can stop at any time."],
    links: [{ label: "Show me around", act: "walk" }],
    next: ["what-can-i-do-today", "find-my-way", "what-is-evalative"],
  },
  {
    id: "what-can-i-do-today",
    group: "start",
    question: "What can I do here today?",
    asks: ["what works today", "what features are there", "what can i do on this site", "is it finished", "is this a prototype", "is this real", "beta", "is it ready", "what is not working yet"],
    answer: whenServiceIsOn(
      [
        "Look up your home by its address, open a full dashboard, see a sample answer, print a report, and fly through a home in 3D. All of it is free, and only looking up a home needs an account.",
        "Results come from the home you add, from our sample home or from numbers you type in.",
      ],
      [
        "Four things: open a full dashboard, see a sample answer, print a report, and fly through a home in 3D. All of it is free and needs no account.",
        "Every result comes from our sample home, sample market data or numbers you type in.",
      ],
    ),
    links: [{ label: "Open the dashboard", view: "capital_decision" }, { label: "What you can do today", href: "/#works-today" }],
    next: ["can-i-use-my-own-home", "is-the-data-live", "what-does-it-cost"],
  },
  {
    id: "can-i-use-my-own-home",
    group: "start",
    question: HOME_QUESTIONS.ownHome.q,
    asks: ["use my own numbers", "enter my own house", "add my property", "can i put in my own figures", "try it with my home", "type in my numbers", "evaluate my house", "analyze my property", "where do i enter my numbers", "type in my price and rent", "change the numbers"],
    answer: [HOME_QUESTIONS.ownHome.a, "In the dashboard, Investment returns has all the numbers in one place. Each figure you change is marked, so you can see which ones are still starting values."],
    links: [{ label: "Enter my numbers", view: "financial" }],
    next: ["where-do-i-find-my-numbers", "is-my-data-saved", "reset-the-numbers"],
  },
  {
    id: "do-i-need-an-account",
    group: "start",
    question: "Do I need an account?",
    asks: ["do i have to sign up", "register", "create an account", "without an account", "do i need to log in", "what do i get when i log in", "why sign up"],
    answer: whenServiceIsOn(
      ["Only to look up a home by its address. A free account can add one home, and keeps it for you. The sample dashboard opens without an account."],
      ["No. The sample dashboard opens without one. You can create an account, but today it opens the same one, so there's nothing to miss."],
    ),
    links: [{ label: "Open the dashboard", view: "capital_decision" }],
    next: ["what-does-it-cost", "is-my-data-saved"],
  },
  {
    id: "what-is-the-sample-home",
    group: "start",
    question: "What is the sample agency?",
    asks: ["what is the sample home", "is the sample property real", "are the sample clients real", "what is the example house", "demo home", "sample property", "whose house is this", "why does it say sample data"],
    answer: [
      "The sample dashboard belongs to a made-up agency, with made-up clients and listings. No person or address in it is real, and all of it is marked as sample data.",
      `Its sample property has these starting values: ${usd(SAMPLE.homeValue)}, ${SAMPLE.livingAreaSqft.toLocaleString("en-US")} sq ft, ${usd(SAMPLE.monthlyRent)} rent a month, ${SAMPLE.downPaymentPercent}% down at ${SAMPLE.interestRatePercent}%, kept for ${SAMPLE.holdingYears} years. Type over any of them and the answer changes.`,
    ],
    links: [{ label: "See the sample property", view: "overview" }],
    next: ["clients-and-listings", "can-i-use-my-own-home", "what-do-the-labels-mean"],
  },
  {
    id: "does-it-work-on-a-phone",
    group: "start",
    question: "Does it work on my phone?",
    asks: ["is there an app", "mobile app", "ios android app", "can i use it on a tablet", "app store"],
    answer: ["Yes, in your phone's browser. There's no app to install. The dashboard has its menu at the foot of the screen there."],
    next: ["show-me-around", "is-my-data-saved"],
  },
  {
    id: "which-countries",
    group: "start",
    question: "Does it work outside the United States?",
    asks: ["which countries", "is it only for the us", "canada", "uk", "europe", "which states", "does it work in california", "does it work in texas", "my city"],
    answer: [`It's made for homes in the United States: the taxes, loans and costs work the way they do there. Any state is fine${whenServiceIsOn("", ", because you type in the numbers yourself")}.`],
    next: ["where-do-i-find-my-numbers", "can-i-use-my-own-home"],
  },
];

const ANSWER: Topic[] = [
  {
    id: "which-decisions",
    group: "answer",
    question: "Which decisions can it help with?",
    asks: ["what questions can it answer", "what decisions", "should i sell or keep my house", "what should i do with my house", "options for my home"],
    answer: ["Four decisions: buy or keep renting, sell or rent out, renovate or sell as it is, and refinance or keep the loan. Each one compares both choices in dollars over the years planned. Sellers and buyers each have their own page under Property Analysis."],
    links: [{ label: "Sell, rent out or renovate", view: "capital_decision", decision: "all" }, { label: "Buy or keep renting", view: "affordability" }],
    next: ["rent-or-buy", "sell-or-rent-out", "renovate-or-not", "when-is-refinance-coming"],
  },
  {
    id: "rent-or-buy",
    group: "answer",
    question: "Should I buy or keep renting?",
    asks: ["rent vs buy", "is it better to rent or buy", "should i buy a house", "buying versus renting", "is now a good time to buy", "stop renting"],
    answer: ["It depends on your price, your rent, your rate and how long you'll stay. Evalative adds up both sides and shows from which year buying comes out ahead, if it does. Start with the sample home, then type in your own numbers."],
    links: [{ label: "Compare buying and renting", view: "affordability" }],
    next: ["word-breakEven", "word-closingCosts", "can-i-afford-it"],
  },
  {
    id: "sell-or-rent-out",
    group: "answer",
    question: "Should I sell or rent it out?",
    asks: ["sell vs rent", "should i sell my house", "rent out my house", "become a landlord", "keep it as a rental", "sell now or wait", "is now a good time to sell"],
    answer: ["Evalative compares the money from a sale today with years of rent, minus the costs, plus what the home is worth at the end. It names the number that would flip the answer."],
    links: [{ label: "Compare selling and renting out", view: "capital_decision", decision: "sell_vs_rent" }],
    next: ["word-sellingCosts", "what-could-it-rent-for", "word-vacancyAllowance"],
  },
  {
    id: "renovate-or-not",
    group: "answer",
    question: "Should I renovate or sell as it is?",
    asks: ["is a renovation worth it", "renovation roi", "should i remodel", "does renovating pay off", "which renovation adds the most value", "renovate before selling", "return on a new kitchen", "cost of a new kitchen", "bathroom remodel"],
    answer: ["Put in what the work costs, and Evalative sets it against what tends to come back at sale. For most projects that is less than the cost. The figures are published US averages with the source named, so check them against your own quotes."],
    links: [{ label: "Compare renovating and selling", view: "capital_decision", decision: "renovate_vs_sell" }, { label: "Work before listing", view: "renovation" }],
    next: ["sell-or-rent-out", "can-i-export-a-report"],
  },
  {
    ...faq("when-is-refinance-coming"),
    group: "answer",
    asks: ["refinance", "should i refinance my mortgage", "refinance or keep my rate", "lower my interest rate", "is refinancing worth it", "new mortgage rate"],
    links: [{ label: "Compare loans", view: "capital_decision", decision: "refinance" }],
    next: ["todays-mortgage-rates", "where-do-i-find-my-numbers"],
  },
  {
    ...faq("is-this-an-appraisal"),
    group: "answer",
    asks: ["appraisal", "will a bank accept this", "can i use it for my lender", "is this financial advice", "legal advice", "official valuation"],
    next: ["how-accurate-is-it", "what-is-my-home-worth"],
  },
  {
    id: "how-accurate-is-it",
    group: "answer",
    question: HOME_QUESTIONS.accuracy.q,
    asks: ["can i trust the results", "how reliable is this", "is this accurate", "how precise are the estimates", "margin of error", "is it legit", "is this a scam", "have you tested it"],
    answer: [HOME_QUESTIONS.accuracy.a],
    links: [{ label: "See the math", href: "/#how-it-works" }],
    next: ["does-ai-make-up-the-numbers", "where-does-the-data-come-from", "is-this-an-appraisal"],
  },
  {
    ...faq("does-ai-make-up-the-numbers"),
    group: "answer",
    asks: ["do you use ai", "is it ai", "is this chatgpt", "does ai write the answers", "artificial intelligence", "are the numbers generated", "hallucinate"],
    next: ["how-it-works", "are-you-a-robot"],
  },
  {
    id: "what-does-the-verdict-mean",
    group: "answer",
    question: "What do Buy, Investigate and Pass mean?",
    asks: ["what does pass mean", "what does the verdict mean", "what does investigate mean", "verdict", "is pass good or bad", "did my house pass", "recommendation meaning"],
    answer: [
      "These words say what the numbers think of buying the home as a rental at this price. Buy: they support it. Investigate: they're mixed, so look closer. Pass: they don't support it, so you'd leave it.",
      `Pass doesn't mean the home passed a test. The word follows the score: ${ASSESSMENT_THRESHOLDS.buy} and more is Buy, ${ASSESSMENT_THRESHOLDS.hold} to ${ASSESSMENT_THRESHOLDS.buy - 1} is Investigate, below ${ASSESSMENT_THRESHOLDS.hold} is Pass.`,
    ],
    links: [{ label: "See the verdict", view: "overview" }],
    next: ["how-is-the-score-made", "why-is-the-sample-a-pass"],
  },
  {
    id: "how-is-the-score-made",
    group: "answer",
    question: "What is the score made of?",
    asks: ["score out of 100", "how is the score calculated", "investment score", "what does 36 mean", "why is my score low", "improve my score", "rating"],
    answer: ["The score adds up three things: the price against the estimated value, the cash return on what you put in, and the rent against the price. Each earns points, up to 100 together. The dashboard shows which one lifts the score and which one pulls it down, and what would change the verdict."],
    links: [{ label: "See the score", view: "overview" }],
    next: ["what-does-the-verdict-mean", "word-cashOnCash", "word-grossYield"],
  },
  {
    id: "why-is-the-sample-a-pass",
    group: "answer",
    question: "Why does the sample say Pass if buying comes out ahead?",
    asks: ["verdict says pass but buying is ahead", "contradiction between answers", "two different answers", "results do not match", "why do the answers disagree"],
    answer: [
      "The dashboard answers two questions. The verdict looks at the home as an investment to rent out: the sample's rent doesn't cover its costs, so it's a Pass.",
      "“Buy or keep renting” looks at a buyer who will live there. Then owning replaces the rent they would pay anyway, and buying comes out ahead.",
    ],
    next: ["what-does-the-verdict-mean", "rent-or-buy"],
  },
  {
    ...faq("what-does-not-enough-data-mean"),
    group: "answer",
    asks: ["needs more information", "not enough data", "missing number", "why is there no answer", "why is it blank", "it says i need to add something", "data not available"],
    links: [{ label: "Enter my numbers", view: "financial" }],
    next: ["where-do-i-find-my-numbers"],
  },
  {
    id: "different-from-home-value-sites",
    group: "answer",
    question: "How is this different from a home value website?",
    asks: ["difference from zillow", "zillow", "redfin", "zestimate", "compared to a realtor", "do i still need an agent", "why not just ask an agent", "competitors"],
    answer: ["Those sites estimate what a home might sell for. Evalative compares your choices in dollars and shows the math, and it earns nothing from what you decide. It doesn't replace an agent, a lender or an appraiser: take the report to them."],
    next: ["how-does-evalative-make-money", "is-this-an-appraisal", "can-i-export-a-report"],
  },
];

const NUMBERS: Topic[] = [
  {
    ...faq("where-does-the-data-come-from"),
    group: "numbers",
    asks: ["data sources", "where do you get your data", "source of the numbers", "what data do you use", "similar homes real"],
    next: ["is-the-data-live", "what-do-the-labels-mean", "where-do-i-find-my-numbers"],
  },
  {
    id: "is-the-data-live",
    group: "numbers",
    question: "Is the market data live?",
    asks: ["real time data", "is it up to date", "live listings", "current prices", "how often is it updated", "mls", "real listings", "connect my property", "real data evaluation"],
    answer: whenServiceIsOn(
      ["For a home you add by its address, yes: its value, rent and similar listings are looked up when you add it, and you can update them after 30 days, as long as lookups are left that month. The sample dashboard uses examples, marked as sample data."],
      ["Not today. The listings, neighborhood facts and market figures you see are examples, and they're marked as sample data. Your own answers come from the numbers you type in."],
    ),
    next: ["can-i-use-my-own-home", "where-does-the-data-come-from"],
  },
  {
    id: "where-do-i-find-my-numbers",
    group: "numbers",
    question: "Where do I find my numbers?",
    asks: ["what information do i need", "what do i need to get started", "where do i get the rent", "i do not know my property tax", "how do i find my home value", "what numbers should i enter", "find my mortgage balance"],
    answer: ["Most of your numbers are in papers you have. For the rest, one call is enough:"],
    list: FIGURE_SOURCES.map(({ figure, where }) => ({ term: figure, text: where })),
    links: [{ label: "Enter my numbers", view: "financial" }],
    next: ["can-i-use-my-own-home", "what-does-not-enough-data-mean"],
  },
  {
    id: "what-is-my-home-worth",
    group: "numbers",
    question: "What is my home worth?",
    asks: ["home value estimate", "how much is my house worth", "value of my property", "price of my house", "can you value my home", "how much can i sell my house for"],
    answer: whenServiceIsOn(
      ["Add your home by its address, and the dashboard shows a computer estimate with a low and a high figure, where we find one. It isn't an appraisal. For a price to rely on, ask an appraiser, or a local agent for a comparison with homes that sold nearby."],
      ["Evalative can't look that up: it doesn't use addresses. An appraisal tells you, or a local agent's comparison with homes that sold nearby. If you know the prices of similar homes, the Comparables page turns them into an estimate for our sample property, so you can see how it works."],
    ),
    links: [{ label: "Open Comparables", view: "cma" }],
    next: ["what-will-you-do-with-my-address", "is-this-an-appraisal"],
  },
  {
    id: "todays-mortgage-rates",
    group: "numbers",
    question: "What are today's mortgage rates?",
    asks: ["current interest rate", "mortgage rates today", "what rate can i get", "30 year fixed rate", "will rates go down"],
    answer: whenServiceIsOn(
      [`For a home you add by its address, the dashboard shows Freddie Mac's average for a 30-year fixed loan and the date it is from. The sample home uses ${SAMPLE.interestRatePercent}%. For your own rate and fees, ask a lender for a Loan Estimate, the standard form they must give you after you apply. Then type it in.`],
      [`I don't have today's rates. The sample home uses ${SAMPLE.interestRatePercent}%. For your own rate and fees, ask a lender for a Loan Estimate, the standard form they must give you after you apply. Then type it in.`],
    ),
    links: [{ label: "What if rates change?", view: "micro_market" }],
    next: ["when-is-refinance-coming", "where-do-i-find-my-numbers"],
  },
  {
    ...faq("what-will-you-do-with-my-address"),
    group: "numbers",
    asks: ["enter my address", "search an address", "look up my address", "address lookup", "find my property", "zip code"],
    next: ["is-my-data-saved", "can-i-use-my-own-home"],
  },
  {
    id: "is-my-data-saved",
    group: "numbers",
    question: "Where are my numbers saved?",
    asks: ["is my data safe", "privacy", "who can see my information", "do you store my data", "do you sell my data", "is it secure", "will my numbers be lost", "see my numbers on another device", "sync between devices", "backup"],
    answer: [
      whenServiceIsOn(
        "A home you add by its address is saved in your account, with its mortgage, alerts and decisions, so you see it wherever you log in. Homes you type in yourself, and other numbers you change, are saved in your web browser, on your own device. They stay there until you remove them or clear this site's data.",
        "Your numbers are saved on your own device, in your web browser. They are not sent to us. They stay there until you remove them or clear this site's data. They don't follow you to another device.",
      ),
      whenServiceIsOn(
        "Anyone who uses the same browser can see what is saved there. If you work in an agency's workspace, your clients, listings and properties are saved with your agency instead, and your team sees them. We don't run analytics, and we don't use ad-tracking cookies.",
        "Anyone who uses the same browser can see them. We don't run analytics, and we don't use ad-tracking cookies.",
      ),
    ],
    links: [{ label: "Privacy Policy", href: "/privacy" }],
    next: ["delete-my-data", "what-will-you-do-with-my-address"],
  },
  {
    id: "delete-my-data",
    group: "numbers",
    question: "How do I delete my data?",
    asks: ["remove my information", "erase everything", "delete a saved home", "clear my numbers", "delete my account", "close my account"],
    answer: [
      whenServiceIsOn(
        "Remove a home under All properties. That deletes it from your account, or from your browser if you typed it in yourself. Numbers you changed for a home in your account stay in the browser. To remove everything there, clear this site's data in its settings.",
        "Your homes and numbers are in your browser: remove a home under All properties, or clear this site's data in your browser's settings.",
      ),
      `To delete an account, use its settings, or write to ${COMPANY_EMAIL}.`,
    ],
    links: [{ label: "All properties", view: "properties" }, { label: "Privacy Policy", href: "/privacy" }],
    next: ["is-my-data-saved", "reset-the-numbers"],
  },
  {
    ...faq("can-i-track-more-than-one-home"),
    group: "numbers",
    answer: [
      `Yes. Under Property Analysis, All properties lists every property you have saved, and Compare properties sets them side by side. You can keep up to ${MAX_LOCAL_PROPERTIES} with figures you type in, on your own device.${whenServiceIsOn(" A free account can also look up one by its address, and that one is saved in your account.", "")}`,
    ],
    asks: ["compare two houses", "several properties", "multiple homes", "save a home", "add another property", "how many homes can i save", "compare properties side by side"],
    links: [{ label: "All properties", view: "properties" }, { label: "Compare properties", view: "compare" }],
    next: ["is-my-data-saved", "can-i-export-a-report"],
  },
  {
    ...faq("can-i-export-a-report"),
    group: "numbers",
    answer: ["Yes. In the dashboard, open Reports, then Property report. Choose what to include, and print it. To keep a file, pick “Save as PDF” in your browser's print window."],
    asks: ["print a report", "download pdf", "save as pdf", "export my analysis", "share the report with my partner", "send this to my agent", "where is the report"],
    links: [{ label: "Open the report", view: "export" }],
    next: ["can-i-get-just-one-report", "can-i-track-more-than-one-home"],
  },
  {
    id: "what-do-the-labels-mean",
    group: "numbers",
    question: "What do the labels beside the numbers mean?",
    asks: ["what does sample data mean", "what does estimate mean", "your figure label", "external data", "labels next to figures", "colored tags"],
    answer: ["Each label says where a number comes from:"],
    list: FIGURE_KIND_ORDER.map((kind) => ({ term: FIGURE_KINDS[kind].label, text: FIGURE_KINDS[kind].meaning })),
    next: ["where-does-the-data-come-from", "is-the-data-live"],
  },
  {
    id: "reset-the-numbers",
    group: "numbers",
    question: "How do I put the numbers back?",
    asks: ["reset", "undo my changes", "start over", "go back to the sample", "restore the original values", "clear what i typed"],
    answer: ["Open Investment returns. Under Your figures, press “Put every figure back to its starting value”. The starting numbers come back everywhere."],
    links: [{ label: "Open Investment returns", view: "financial" }],
    next: ["what-is-the-sample-home", "delete-my-data"],
  },
];

const PLANS: Topic[] = [
  {
    id: "what-does-it-cost",
    group: "plans",
    question: HOME_QUESTIONS.cost.q,
    asks: ["how much is it", "is it free", "price", "pricing", "how much does evalative cost", "is there a free version", "free trial", "subscription price", "monthly fee", "do i need a credit card"],
    answer: [HOME_QUESTIONS.cost.a],
    links: [{ label: "See the plans", href: "/pricing" }],
    next: ["what-will-free-and-max-include", "can-i-get-just-one-report", "can-i-pay-for-max-today"],
  },
  {
    ...faq("what-will-free-and-max-include"),
    // The dashboard has no kitchen planner any more.
    answer: PLANS_ANSWER.map((paragraph) => paragraph.replace(", a kitchen cost planner and a report", " and a report")),
    group: "plans",
    asks: ["difference between free and max", "what is in evalative max", "what is in max", "compare plans", "which plan should i choose", "best plan for me", "the right plan", "free vs max", "is there a pro plan", "what do i get with max"],
    links: [{ label: "Compare every feature", href: "/pricing" }, { label: "Open the dashboard", view: "capital_decision" }],
    next: ["what-does-it-cost", "can-i-pay-for-max-today"],
  },
  {
    ...faq("can-i-pay-for-max-today"),
    group: "plans",
    asks: ["how do i buy max", "how do i subscribe", "upgrade to max", "where do i pay", "can i buy a plan", "payment methods", "will i be charged", "checkout"],
    links: [{ label: "Open the dashboard", view: "capital_decision" }],
    next: ["what-will-free-and-max-include", "what-about-cancellation-and-refunds"],
  },
  {
    ...faq("can-i-get-just-one-report"),
    group: "plans",
    asks: ["one time report", "single report", "buy one report", `${REPORT_PRICE} report`, "report without a subscription", "order a report"],
    links: [{ label: "Ask for a report", href: "/property-report" }],
    next: ["can-i-export-a-report", "what-does-it-cost"],
  },
  {
    ...faq("is-there-a-plan-for-professionals"),
    group: "plans",
    answer: [`Yes, with custom pricing for agents, brokers, investors and teams. The dashboard already keeps your clients, your listings and up to ${MAX_LOCAL_PROPERTIES} properties, and prints reports with your company name and contact details. For team access or more properties, use Contact Sales.`],
    asks: ["i am a realtor", "plan for agents", "broker", "investor", "team plan", "business plan", "enterprise", "white label", "my company logo on reports", "api access", "volume pricing"],
    links: [{ label: "Contact Sales", href: "/contact-sales" }],
    next: ["what-will-free-and-max-include", "can-i-export-a-report"],
  },
  {
    ...faq("what-about-cancellation-and-refunds"),
    group: "plans",
    asks: ["cancel my subscription", "refund", "money back", "how do i cancel", "stop my plan"],
    links: [{ label: "Terms of Service", href: "/terms" }],
    next: ["can-i-pay-for-max-today", "contact-a-person"],
  },
  {
    ...faq("how-does-evalative-make-money"),
    group: "plans",
    asks: ["do you get commissions", "referral fees", "are you independent", "what is the catch", "why is it free", "are you paid by agents", "conflict of interest", "business model", "biased"],
    links: [{ label: "About Evalative", href: "/about" }],
    next: ["what-does-it-cost", "different-from-home-value-sites"],
  },
];

const DASHBOARD: Topic[] = [
  {
    id: "find-my-way",
    group: "dashboard",
    question: "How do I use the dashboard?",
    asks: ["how does the dashboard work", "dashboard help", "where do i start in the dashboard", "guide to the dashboard", "i do not understand the dashboard", "where is everything", "dashboard menu", "navigate the dashboard"],
    answer: [
      "The menu follows an agent's day. Today shows what needs attention. Clients and Listings hold the people and properties you work for. Property Analysis has the value, the comparables and the returns of one property. Market and Reports have the local figures and what you hand over.",
      "Settings holds your name and the agency details printed on reports. The search field at the top finds any page, client or property by name.",
    ],
    links: [{ label: "Open Today", view: "home" }, { label: "Open Settings", view: "profile" }],
    next: ["clients-and-listings", "which-decisions", "can-i-export-a-report"],
  },
  {
    id: "clients-and-listings",
    group: "dashboard",
    question: "Can I keep my clients and listings here?",
    asks: ["add a client", "client list", "add a listing", "seller net sheet", "net proceeds", "listing presentation", "pricing strategy for a listing"],
    answer: ["Yes. Add a client, then the properties you handle for them. A listing holds its list price, its dates and a net sheet that shows what the seller keeps after costs. They are kept in your browser, on this computer. If you work in an agency's workspace, they are saved with your agency instead, and your team sees them."],
    links: [{ label: "Open Clients", view: "clients" }, { label: "Open Listings", view: "listings" }],
    next: ["is-my-data-saved", "can-i-export-a-report"],
  },
  {
    id: "ask-about-one-home",
    group: "dashboard",
    question: "Can I ask about one property?",
    asks: ["property advisor", "ask a question about my home", "what happens if i sell in 7 years", "what if prices fall 10 percent", "how much equity will i have", "advisor"],
    answer: ["Yes, under Questions and answers. Pick a property and a question, such as what happens if prices fall 10%, and it answers from that property's numbers with set formulas. I answer questions about the site itself."],
    links: [{ label: "Open Questions and answers", view: "advisor" }],
    next: ["what-if", "word-equity"],
  },
  {
    id: "what-if",
    group: "dashboard",
    question: "Can I try different numbers?",
    asks: ["what if calculator", "scenarios", "best case and worst case", "simulate", "stress test", "what if the price drops", "optimistic and conservative", "change the assumptions"],
    answer: ["Yes. Open Property Analysis, then Best and worst cases. Change a number and see what happens to the profit and the monthly cash flow, in three cases: Conservative (careful), Expected and Optimistic (hopeful)."],
    links: [{ label: "Try different numbers", view: "simulator" }],
    next: ["what-if-rates-change", "reset-the-numbers"],
  },
  {
    id: "what-if-rates-change",
    group: "dashboard",
    question: "What if mortgage rates change?",
    asks: ["rate sensitivity", "interest rates go up", "effect of rates on the price", "rates drop"],
    answer: whenServiceIsOn(
      ["The dashboard has a page for it. You choose how strongly prices react to rates, and it shows what that would do to the property. In the sample dashboard, the rates are examples."],
      ["The dashboard has a page for it. You choose how strongly prices react to rates, and it shows what that would do to the sample property. The rates there are sample data, not today's."],
    ),
    links: [{ label: "Open Mortgage rate changes", view: "micro_market" }],
    next: ["todays-mortgage-rates", "what-if"],
  },
  {
    id: "what-could-it-rent-for",
    group: "dashboard",
    question: "What could a home rent for?",
    asks: ["rental income", "how much rent can i charge", "monthly rent estimate", "rental analysis", "rental return", "is it a good rental", "airbnb", "short term rental", "cash flow"],
    answer: whenServiceIsOn(
      ["For a home you add by its address, the dashboard shows RentCast's rent estimate, where there is one. A local property manager can tell you what similar homes go for. Type that in, and the Rental income page shows what is left after every cost."],
      ["Evalative doesn't look up rents. A local property manager can tell you what similar homes go for. Type that in, and the Rental income page shows what is left after every cost."],
    ),
    links: [{ label: "Open Rental income", view: "rental" }],
    next: ["word-netYield", "word-vacancyAllowance", "sell-or-rent-out"],
  },
  {
    id: "can-i-afford-it",
    group: "dashboard",
    question: "Can I afford this home?",
    asks: ["how much house can i afford", "affordability", "monthly payment", "mortgage calculator", "what will my mortgage be", "income needed", "debt to income", "down payment needed"],
    answer: ["Under Property Analysis, Buy or keep renting checks the monthly cost of a property against a buyer's income, debts and cash. Type them in. They stay in your browser. A lender decides what a buyer can really borrow."],
    links: [{ label: "Open Buy or keep renting", view: "affordability" }],
    next: ["rent-or-buy", "word-ltv", "is-my-data-saved"],
  },
  {
    id: "neighborhood-facts",
    group: "dashboard",
    question: "Can I see the neighborhood?",
    asks: ["flood risk", "schools", "crime", "is it a good area", "neighborhood data", "local market", "homes nearby", "area information", "days on market"],
    answer: whenServiceIsOn(
      ["Yes, for a home you add by its address: flood risk, home prices, housing and how fast homes sell, where we have the figures. Each one names its source. The sample dashboard uses example figures. Areas are not rated, and there are no school or crime scores."],
      ["The dashboard shows what that looks like: flood risk, home prices, housing and how fast homes sell. Today these are example figures for the sample property, not a real address. Areas are not rated, and there are no school or crime scores."],
    ),
    links: [{ label: "See the example", view: "neighborhood" }, { label: "Local market", view: "market_intelligence" }],
    next: ["is-the-data-live", "what-will-you-do-with-my-address"],
  },
  {
    id: "will-you-tell-me-when-something-changes",
    group: "dashboard",
    question: "Will you tell me when something changes?",
    asks: ["alerts", "email me", "notifications", "monitor my home", "monthly report", "client update", "send my client an update", "price alerts", "newsletter", "watch my home value"],
    answer: whenServiceIsOn(
      ["No emails and no push messages. For a home you add by its address, the alerts you set are checked once a day, and you see them when you open the dashboard. For properties you typed in yourself, the Client update is made in your browser when you open the dashboard in a new month."],
      ["No emails and no push messages. The alerts you see are examples. For properties you've saved, the Client update is made in your browser when you open the dashboard in a new month; nothing runs while it's closed."],
    ),
    links: [{ label: "Open Client update", view: "monthly" }],
    next: ["is-the-data-live", "can-i-track-more-than-one-home"],
  },
];

/** The words of the glossary, each a question of its own. */
const WORD_ASKS: Partial<Record<GlossaryTerm, readonly string[]>> = {
  appreciation: ["home price growth", "how fast do prices rise", "value goes up every year"],
  holdingPeriod: ["how long should i stay", "years i keep the home"],
  closingCosts: ["fees for buying a home", "closing fees"],
  sellingCosts: ["cost of selling a home", "agent commission", "fees when i sell"],
  breakEven: ["when does buying pay off", "breakeven year"],
  grossYield: ["rental yield", "yield"],
  netYield: ["yield after costs"],
  capRate: ["capitalization rate"],
  dscr: ["debt service coverage ratio", "does the rent cover the loan"],
  cashOnCash: ["cash return", "coc return"],
  equity: ["how much of my home do i own"],
  ltv: ["loan to value", "loan percentage"],
  avm: ["automated valuation model"],
  vacancyAllowance: ["empty months", "vacancy rate", "vacancy"],
  dataConfidence: ["confidence score", "high medium low confidence", "valuation reliability"],
  riskGrade: ["risk rating", "how risky is it", "is it risky"],
};

const WORDS: Topic[] = GLOSSARY_TERMS.map((term) => {
  const { label, definition, example } = glossaryEntry(term);
  // "Appreciation" inside a sentence, but "DSCR" and "LTV" as they are.
  const word = /^[A-Z]{2}/.test(label) ? label : label.toLowerCase();
  return {
    id: `word-${term}`,
    group: "words",
    question: `What does “${word}” mean?`,
    asks: [label, `what is ${word}`, `define ${word}`, `explain ${word}`, ...(WORD_ASKS[term] ?? [])],
    answer: example ? [definition, `For example: ${example}`] : [definition],
  };
});

const MORE: Topic[] = [
  {
    id: "contact-a-person",
    group: "more",
    question: "How do I reach a person?",
    asks: ["contact", "customer support", "email address", "phone number", "talk to a human", "i want to talk to a person", "live chat", "speak to someone", "complaint", "report a bug", "something is broken", "feedback", "i have a problem"],
    answer: [`Write to ${COMPANY_EMAIL}. There's no phone line or live chat. For a team or a company, use Contact Sales.`],
    links: [{ label: `Write to ${COMPANY_EMAIL}`, href: `mailto:${COMPANY_EMAIL}` }, { label: "Contact Sales", href: "/contact-sales" }],
    next: ["are-you-a-robot"],
  },
  {
    id: "are-you-a-robot",
    group: "more",
    question: "Are you a real person?",
    asks: ["are you a bot", "are you ai", "am i talking to a human", "who am i talking to", "what are you", "are you chatgpt", "how do you work", "do you save this chat", "is this an ai chat", "is this chat private", "who reads my messages"],
    answer: ["No, and I'm not AI either. I look for your question among ready answers taken from this site. What you type stays on this device, and nobody reads it."],
    next: ["contact-a-person", "show-me-around"],
  },
  {
    id: "the-3d-flight",
    group: "more",
    question: "What is the home in 3D?",
    asks: ["3d flight", "drone", "fly through a home", "3d tour", "virtual tour", "is the house in the flight real", "3d homes", "can you scan my home", "video of a house"],
    answer: ["A 39-second flight through a 3D scan of a home, with price tags on twelve pieces of furniture. The prices are samples, and it isn't a tour of your home. It downloads about 11 MB, so Wi-Fi is best."],
    links: [{ label: "Start the flight", href: "/flight" }],
    next: ["what-can-i-do-today"],
  },
  {
    id: "photos-on-the-site",
    group: "more",
    question: "Are the homes in the photos real listings?",
    asks: ["where are the photos from", "photo credits", "who took the pictures", "is that house for sale", "images"],
    answer: ["No. They're photos from Unsplash, there for the mood. None of them is for sale here, and none is the sample home. The photographers are named at the foot of the page."],
    next: ["what-is-the-sample-home"],
  },
  {
    id: "terms-and-privacy",
    group: "more",
    question: "Where are the terms and the privacy policy?",
    asks: ["terms of service", "privacy policy", "legal", "cookies", "gdpr", "conditions", "disclaimer", "liability", "are you licensed"],
    answer: [`The terms and the privacy policy are linked at the foot of every page. In short: nothing is charged today, an answer is an estimate and not advice, ${whenServiceIsOn("and only homes you add by their address are kept in your account", "and what you type into a dashboard stays in your browser")}.`],
    links: [{ label: "Terms of Service", href: "/terms" }, { label: "Privacy Policy", href: "/privacy" }],
    next: ["is-my-data-saved", "is-this-an-appraisal"],
  },
  {
    id: "cannot-log-in",
    group: "more",
    question: "I can't log in. What can I do?",
    asks: ["forgot my password", "reset password", "login does not work", "sign in problem", "locked out", "change my password", "too many attempts", "the code did not arrive"],
    answer: [
      "On the log in page, enter your email and choose Forgot password. You get a code by email and set a new password. After several wrong passwords an account is locked for a while, then it opens again. If a code doesn't arrive, look in your spam folder.",
      whenServiceIsOn(
        `The sample dashboard opens without an account. If you still can't get in, write to ${COMPANY_EMAIL}.`,
        `You don't need to log in: the sample dashboard opens without an account, and your numbers are in your browser. If you still want to get back in, write to ${COMPANY_EMAIL}.`,
      ),
    ],
    links: [{ label: "Open the dashboard", view: "capital_decision" }, { label: "Log in", href: "/sign-in" }],
    next: ["do-i-need-an-account"],
  },
];

/** Said rather than asked. */
const TALK: Topic[] = [
  {
    id: "hello",
    group: null,
    question: "Hello",
    asks: ["hi", "hey", "hi there", "hello there", "good morning", "good evening", "good afternoon", "yo"],
    answer: ["Hello. Ask me anything about the site, or let me show you around."],
    links: [{ label: "Show me around", act: "walk" }],
    next: ["what-is-evalative", "what-does-it-cost", "can-i-use-my-own-home"],
  },
  {
    id: "thanks",
    group: null,
    question: "Thank you",
    asks: ["thanks", "thank you very much", "thanks a lot", "thx", "great", "perfect", "ok", "okay", "cool", "bye", "goodbye", "good", "nice"],
    answer: ["You're welcome. I'm here if something else comes up."],
  },
];

export const TOPICS: readonly Topic[] = [...START, ...ANSWER, ...NUMBERS, ...PLANS, ...DASHBOARD, ...WORDS, ...MORE, ...TALK];

export const GROUPS_IN_ORDER = Object.keys(GROUP_LABELS) as TopicGroup[];

const BY_ID = new Map(TOPICS.map((topic) => [topic.id, topic]));

export const topicOf = (id: string): Topic | null => BY_ID.get(id) ?? null;

/** The questions to begin with, by where one is. */
export function startersFor(pathname: string): readonly Topic[] {
  const ids = pathname.startsWith("/demo-dashboard") || pathname.startsWith("/dashboard")
    ? ["find-my-way", "clients-and-listings", "can-i-export-a-report", "what-do-the-labels-mean"]
    : pathname.startsWith("/pricing")
      ? ["what-will-free-and-max-include", "can-i-pay-for-max-today", "can-i-get-just-one-report", "is-there-a-plan-for-professionals"]
      : pathname.startsWith("/property-report") || pathname.startsWith("/contact-sales")
        ? ["can-i-get-just-one-report", "is-there-a-plan-for-professionals", "is-this-an-appraisal", "contact-a-person"]
        : pathname.startsWith("/privacy") || pathname.startsWith("/terms")
          ? ["is-my-data-saved", "delete-my-data", "what-will-you-do-with-my-address", "contact-a-person"]
          : ["what-is-evalative", "what-does-it-cost", "how-accurate-is-it", "can-i-use-my-own-home"];
  return ids.map((id) => BY_ID.get(id)).filter((topic): topic is Topic => topic !== undefined);
}
