/**
 * components/assistant/topicsPricing.ts
 *
 * The assistant's answers about getting started and about pricing a listing:
 * the seven steps of a valuation, the sales it rests on and what comes out.
 */

import { whenServiceIsOn } from "../../lib/api/config";
import { SEE_SAMPLE } from "../../lib/plan";
import { EVIDENCE_LEVELS, MIN_SALES } from "../../lib/valuationRange";
import { MAX_VALUATION_COMPARABLES, VALUATION_STEPS, type ValuationStep } from "../../lib/valuations";
import { HOW_IT_WORKS } from "../marketing/site-header/navItems";
import { faq, type Topic } from "./topicParts";

export const START: readonly Topic[] = [
  {
    id: "what-is-evalative",
    group: "start",
    question: "What is Evalative?",
    asks: ["what does evalative do", "what is this site", "what is this", "explain this website to me", "who are you", "what do you do", "tell me about evalative", "purpose of this site", "what features are there"],
    answer: [
      "Evalative is a dashboard for real estate agencies in the United States. It turns comparable sales into a value range, three list prices and a listing presentation your client can follow.",
      "It also holds your clients and listings, market medians from the sales you import, and investor figures for clients who buy to rent out.",
    ],
    links: [SEE_SAMPLE, { label: "Show me around", act: "walk" }],
    next: ["how-does-a-valuation-work", "what-does-it-cost", "who-is-it-for"],
  },
  {
    id: "who-is-it-for",
    group: "start",
    question: "Who is Evalative for?",
    asks: ["who uses evalative", "is it for real estate agents", "i am a realtor", "i am a broker", "is this for homeowners", "i am a homeowner", "i want to sell my own house", "what is my home worth", "how much is my house worth"],
    answer: ["Real estate agencies: agents, brokers and their teams. It is a tool for pricing your clients' homes, not for looking up what a home of your own is worth. For that, ask a local agent or an appraiser."],
    links: [SEE_SAMPLE],
    next: ["what-is-evalative", "how-many-agents"],
  },
  {
    id: "show-me-around",
    group: "start",
    question: "Can you show me around?",
    asks: ["show me around", "give me a tour", "guide me", "walk me through the site", "take a tour", "i am new here", "i am lost", "help me", "help"],
    answer: ["Yes. I'll walk you through the homepage, one chapter at a time. You press Next, and you can stop at any time."],
    links: [{ label: "Show me around", act: "walk" }],
    next: ["can-i-try-it-first", "what-is-evalative"],
    isPublicOnly: true,
  },
  {
    ...faq("can-i-try-it-first"),
    group: "start",
    asks: ["sample dashboard", "see an example", "can i try the dashboard", "try before i buy", "free trial", "test it first", "open the dashboard", "what is the sample agency", "is the sample property real"],
    links: [SEE_SAMPLE],
    next: ["what-happens-in-the-sample-dashboard", "how-do-we-start"],
  },
  {
    ...faq("what-happens-in-the-sample-dashboard"),
    group: "start",
    asks: ["is what i type in the sample dashboard saved", "do you see what i enter in the sample", "can i enter my own numbers in the sample", "is the sample dashboard private"],
    links: [SEE_SAMPLE],
    next: ["is-my-data-saved", "can-i-try-it-first"],
  },
  {
    id: "do-i-need-an-account",
    group: "start",
    question: "Do I need an account?",
    asks: ["do i have to sign up", "register", "create an account", "without an account", "do i need to log in", "why sign up"],
    answer: ["Not to look around: the sample dashboard opens without one. In your agency's own dashboard, each agent has their own login."],
    links: [SEE_SAMPLE],
    next: ["how-do-we-start", "agency-workspace"],
  },
  {
    id: "find-my-way",
    group: "start",
    question: "How do I use the dashboard?",
    asks: ["how does the dashboard work", "dashboard help", "where do i start in the dashboard", "guide to the dashboard", "i do not understand the dashboard", "where is everything", "dashboard menu", "navigate the dashboard"],
    answer: ["The menu follows an agent's work. Help has the steps from the first meeting to a priced listing. The search field at the top finds any client, listing, valuation or page."],
    list: [
      { term: "Dashboard", text: "What needs your attention." },
      { term: "Pipeline", text: "Your leads, listings, clients and properties." },
      { term: "Valuations", text: "Price a listing in seven steps." },
      { term: "Market", text: "Medians from the sales you import." },
      { term: "Deal Analyzer", text: "Rental figures for an investor." },
      { term: "Reports", text: "What you hand to your client." },
    ],
    links: [{ label: "Open Help", view: "help" }],
    next: ["how-does-a-valuation-work", "clients-and-listings", "agency-workspace"],
  },
  {
    id: "does-it-work-on-a-phone",
    group: "start",
    question: "Does it work on my phone?",
    asks: ["is there an app", "mobile app", "ios android app", "can i use it on a tablet", "app store"],
    answer: ["Yes, in your phone's browser. There's no app to install. The dashboard has its menu at the foot of the screen there."],
    next: ["find-my-way", "is-my-data-saved"],
  },
  {
    id: "which-countries",
    group: "start",
    question: "Does it work outside the United States?",
    asks: ["which countries", "is it only for the us", "canada", "uk", "europe", "which states", "does it work in california", "does it work in texas", "my city"],
    answer: ["It's made for agencies in the United States. Any state is fine, because you bring the comparable sales yourself."],
    next: ["where-does-the-data-come-from", "who-is-it-for"],
  },
];

/** What happens at each step, in a few words. */
const STEP_TEXT: Record<ValuationStep, string> = {
  property: "The address, size and rooms, and the client it is for.",
  comparables: "Homes that sold nearby: suggested from your records, typed in or from a CSV file.",
  adjustments: "Dollars added or taken off for each difference, with a reason.",
  range: "The lowest, the middle and the highest adjusted price, and how strong the evidence is.",
  prices: "A lower, a middle and a higher price, set by you, and the one you recommend.",
  proceeds: "What your client keeps at each price.",
  approval: "You approve it, and the listing presentation is ready.",
};

export const PRICING: readonly Topic[] = [
  {
    ...faq("how-does-a-valuation-work"),
    group: "pricing",
    asks: ["how does it work", "how does evalative work", "how do i make a valuation", "how do i start a cma", "steps of a valuation", "the seven steps", "price a home", "set a price for a listing", "how do you calculate the value", "make a comparative market analysis"],
    list: VALUATION_STEPS.map(({ key, label }, index) => ({ term: `${index + 1}. ${label}`, text: STEP_TEXT[key] })),
    links: [{ label: "Open Valuations", view: "valuations" }, HOW_IT_WORKS],
    next: ["import-sales", "adjustments", "three-list-prices", "can-i-export-a-report"],
  },
  {
    ...faq("where-does-the-data-come-from"),
    group: "pricing",
    asks: ["data sources", "where do you get your data", "source of the numbers", "what data do you use", "are the comps real", "do you supply the comps"],
    next: ["import-sales", "data-rights", "is-evalative-connected-to-my-mls"],
  },
  {
    id: "import-sales",
    group: "pricing",
    question: "How do I import sales from a CSV file?",
    asks: ["import comps", "upload a csv", "import from excel", "upload a spreadsheet", "add comparable sales", "import comparables", "csv import", "export from my mls and import it here", "enter comps by hand"],
    answer: [
      "Start a valuation and open Comparables. Confirm that you may use the data, choose Import a CSV file, name the source and tick the homes you want. Only the address and the price need a column of their own.",
      `A home that is there already is marked as a duplicate, so no sale counts twice. A valuation holds up to ${MAX_VALUATION_COMPARABLES} homes. You can also type them in one by one.`,
    ],
    links: [{ label: "Open Valuations", view: "valuations" }],
    next: ["data-rights", "adjustments", "market-figures"],
  },
  {
    id: "data-rights",
    group: "pricing",
    question: "May I use my MLS data here?",
    asks: ["data rights", "am i allowed to use mls data", "is it legal to import mls data", "right to use the sales", "mls rules", "who owns the comps"],
    answer: ["That depends on your MLS and its rules, so check them first. In a valuation, you confirm that you have the right to use the data before you add a sale. You also name its source, and the source is printed in the presentation made from that valuation."],
    next: ["is-evalative-connected-to-my-mls", "import-sales"],
  },
  {
    ...faq("is-evalative-connected-to-my-mls"),
    group: "pricing",
    asks: ["mls", "mls integration", "idx feed", "connect my mls", "live listings", "is the data live", "sync with the mls"],
    next: ["import-sales", "data-rights"],
  },
  {
    id: "adjustments",
    group: "pricing",
    question: "How do adjustments work?",
    asks: ["adjust a comp", "adjust a sale for a garage", "adjust the comparables", "how much should i adjust", "why does an adjustment need a reason", "leave out a comp", "exclude a sale", "rate per square foot", "set my rates", "adjust every sale the same way"],
    answer: [
      "Add dollars where a sale lacks something your listing has, and take dollars off where it has more. You set every amount and write the reason, such as “No garage”. Your client sees both.",
      "Or set your own rates per square foot, bedroom, bathroom or feature, and every sale is adjusted alike. Where one sale needs another amount, you give the reason.",
      "You can also leave a sale out and note why.",
    ],
    links: [{ label: "Open Valuations", view: "valuations" }],
    next: ["value-range", "evidence-rating"],
  },
  {
    id: "value-range",
    group: "pricing",
    question: "How is the value range worked out?",
    asks: ["what is the value range", "value range formula", "how many comps do i need", "midpoint", "median of the sales", "why is there no value range"],
    answer: [`From the adjusted prices of the sales you include: the lowest, the highest, and the median as the midpoint. It takes at least ${MIN_SALES} homes that sold. Homes still for sale show what your client competes with, and never count toward the range.`],
    links: [{ label: "Open Valuations", view: "valuations" }],
    next: ["evidence-rating", "three-list-prices", "how-accurate-is-it"],
  },
  {
    id: "evidence-rating",
    group: "pricing",
    question: "What does the evidence rating mean?",
    asks: ["evidence rating", "strong moderate limited", "how strong is the evidence", "why is my evidence limited", "how is the evidence rated", "improve the evidence rating"],
    answer: [
      `It says how well the sales support your range: ${Object.values(EVIDENCE_LEVELS).join(", ").replace(/, (\w+)$/, " or $1")}. Five things are rated: how many sales there are, how recent they are, how close in size, how much you adjusted, and how closely the prices agree.`,
      "The weakest of the five decides. The rules are the same for every valuation, and the value range step shows them beside your own figures.",
    ],
    links: [{ label: "Open Valuations", view: "valuations" }],
    next: ["value-range", "how-accurate-is-it"],
  },
  {
    id: "three-list-prices",
    group: "pricing",
    question: "How do the three list prices work?",
    asks: ["three list prices", "pricing strategy", "lower middle higher price", "which list price should i choose", "pick a list price", "do you recommend a list price", "suggest a list price"],
    answer: ["You set all three: a lower, a middle and a higher price. Evalative shows where each one stands beside the value range and the adjusted sales, and what your client keeps at each. The choice stays with you and your client."],
    links: [{ label: "Open Valuations", view: "valuations" }],
    next: ["net-sheet", "approval"],
  },
  {
    id: "net-sheet",
    group: "pricing",
    question: "What is the seller net sheet?",
    asks: ["net sheet", "net proceeds", "seller net sheet", "what does my client keep", "how much will the seller walk away with", "proceeds after commission and closing costs"],
    answer: [
      "It shows what your client keeps at each list price, after the mortgage payoff, the commission, the closing costs and any other costs.",
      "You enter every cost. A cost you leave out is named as missing, never guessed. It is an estimate, not a settlement statement.",
    ],
    links: [{ label: "Open Valuations", view: "valuations" }, { label: "Open Listings", view: "listings" }],
    next: ["three-list-prices", "approval"],
  },
  {
    id: "approval",
    group: "pricing",
    question: "What happens when I approve a valuation?",
    asks: ["approve a valuation", "approval step", "why do i have to approve", "change an approved valuation", "edit after approval", "finish the valuation"],
    answer: ["The listing presentation made from this valuation is ready to print. By approving, you confirm that the comparables, adjustments, prices and costs are your own professional judgment. If you change the valuation afterwards, its presentation is marked out of date until you approve it again. You then see what changed between the versions."],
    links: [{ label: "Open Valuations", view: "valuations" }],
    next: ["can-i-export-a-report", "is-this-an-appraisal"],
  },
  {
    ...faq("can-i-export-a-report"),
    group: "pricing",
    asks: ["listing presentation", "make a listing presentation", "print a report", "download pdf", "save as pdf", "what reports are there", "share the report with my client", "where is the report", "what does my client see"],
    links: [{ label: "Open the presentation", view: "presentation" }, { label: "Open the property report", view: "export" }],
    next: ["branding", "investor-report", "does-it-send-anything"],
  },
  {
    ...faq("is-this-an-appraisal"),
    group: "pricing",
    asks: ["appraisal", "will a bank accept this", "can i use it for a lender", "is it an official valuation", "difference between a cma and an appraisal", "are you licensed appraisers"],
    next: ["how-accurate-is-it", "how-does-a-valuation-work"],
  },
  {
    ...faq("how-accurate-is-it"),
    group: "pricing",
    asks: ["can i trust the results", "how reliable is this", "is this accurate", "how precise are the estimates", "margin of error", "is it legit", "is this a scam", "have you tested it"],
    next: ["evidence-rating", "is-this-an-appraisal", "does-ai-make-up-the-numbers"],
  },
  {
    ...faq("does-ai-make-up-the-numbers"),
    group: "pricing",
    asks: ["do you use ai", "is it ai", "is this chatgpt", "does ai write the reports", "artificial intelligence", "are the numbers generated", "hallucinate"],
    next: ["value-range", "where-does-the-data-come-from"],
  },
  {
    id: "different-from-home-value-sites",
    group: "pricing",
    question: "How is this different from a home value website?",
    asks: ["difference from zillow", "zillow", "redfin", "zestimate", "why not use an online estimate", "competitors"],
    answer: ["A home value website gives a computer estimate. Here, you choose the sales, give a reason for every adjustment and set the prices yourself. So you can explain each line when your client asks."],
    next: ["how-does-a-valuation-work", "can-i-export-a-report"],
  },
  {
    id: "look-up-an-address",
    group: "pricing",
    question: "Can I look up a property by its address?",
    asks: ["address lookup", "look up an address", "search an address", "find a property", "zip code search", "how many lookups do i get"],
    answer: whenServiceIsOn(
      [
        "Yes, in your own dashboard, under All properties. Where we find them, you get an estimated value, an estimated rent, the home's facts and similar listings from RentCast, and neighborhood facts from public sources.",
        "Each account can keep a limited number of these properties, and the number of lookups is limited each month. In the sample dashboard you type the figures in.",
      ],
      ["No. Evalative doesn't look up addresses. You type in the property, and the sales come from you, by hand or from a CSV file."],
    ),
    links: [{ label: "All properties", view: "properties" }],
    next: ["what-will-you-do-with-my-address", "where-does-the-data-come-from"],
  },
  {
    ...faq("what-will-you-do-with-my-address"),
    group: "pricing",
    asks: ["who gets the address", "is the address private", "do you share the address", "where does the address go"],
    links: [{ label: "Privacy Policy", href: "/privacy" }],
    next: ["is-my-data-saved", "look-up-an-address"],
  },
];
