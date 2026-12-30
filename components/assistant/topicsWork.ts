/**
 * components/assistant/topicsWork.ts
 *
 * The assistant's answers about the pages of the dashboard beside the
 * valuations: clients and listings, the market, the Deal Analyzer and the
 * reports for an investor.
 */

import { whenServiceIsOn } from "../../lib/api/config";
import { FIGURE_KIND_ORDER, FIGURE_KINDS } from "../../lib/figureKinds";
import { LISTING_STAGES } from "../../lib/listings";
import { MIN_SAMPLE } from "../../lib/marketRecords";
import { ASSESSMENT_THRESHOLDS } from "../../lib/workspaceAnalytics";
import { faq, helpAnswer, type Topic } from "./topicParts";

const STAGES = Object.values(LISTING_STAGES).join(", ");

export const WORK: readonly Topic[] = [
  {
    id: "clients-and-listings",
    group: "work",
    question: "Can I keep my clients and listings here?",
    asks: ["add a client", "client list", "add a listing", "pipeline", "listing stages", "crm", "track my listings", "next task for a listing", "days on market of my listing", "manage my clients"],
    answer: [
      "Yes, under Pipeline. A client has contact details, a goal and your next step. A listing has its stage, the next task, the list price and the days on market.",
      `The stages are ${STAGES}.`,
    ],
    links: [{ label: "Open Clients", view: "clients" }, { label: "Open Listings", view: "listings" }],
    next: ["agency-workspace", "is-my-data-saved", "how-does-a-valuation-work"],
  },
  {
    id: "prepare-an-appointment",
    group: "work",
    question: "How do I prepare for a listing appointment?",
    asks: ["appointment brief", "listing appointment", "win a listing", "win more listings", "meet a seller for the first time", "history of the home"],
    answer: helpAnswer("appointment"),
    links: [{ label: "Open Pipeline", view: "listings" }],
    next: ["keep-a-listing-moving", "clients-and-listings"],
  },
  {
    id: "keep-a-listing-moving",
    group: "work",
    question: "How do I keep an active listing moving?",
    asks: ["sell a listing faster", "record a showing", "record an offer", "weekly seller update", "which buyers fit my listing", "match buyers", "competing homes for sale", "my listing is not selling", "the listing ended without a sale"],
    answer: helpAnswer("sell-faster"),
    links: [{ label: "Open Pipeline", view: "listings" }],
    next: ["prepare-an-appointment", "what-is-due-today"],
  },
  {
    id: "what-is-due-today",
    group: "work",
    question: "How do I see what is due today?",
    asks: ["today's list", "my tasks", "to do list", "what should i do today", "follow ups", "reminders", "next steps with clients", "overdue calls"],
    answer: ["The first page of the dashboard lists it under Today: next steps with clients, tasks for your listings and your own follow-ups that are due or overdue. Under Pipeline, Tasks also shows what has no date, such as a listing to review or a report still in draft. There you add your own follow-ups."],
    links: [{ label: "Open Dashboard", view: "home" }, { label: "Open Tasks", view: "tasks" }],
    next: ["what-are-opportunities", "clients-and-listings", "does-it-send-anything"],
  },
  {
    ...faq("what-are-opportunities"),
    group: "work",
    asks: ["opportunities", "find new listings", "who should i call", "leads to contact", "expired listings", "withdrawn listings", "find sellers", "who wants to sell", "past clients"],
    links: [{ label: "Open Opportunities", view: "opportunities" }],
    next: ["what-is-due-today", "import-sales", "market-figures"],
  },
  {
    id: "leads",
    group: "work",
    question: "How do leads work?",
    asks: ["leads", "new lead", "website form", "contact form on my website", "who gets a new lead", "lead routing", "unanswered lead", "how fast do my agents answer", "record first contact"],
    answer: [
      "Somebody who writes through the form on your website becomes a lead under Pipeline. It goes to one agent, with a time to answer. If nobody records a call, an email or a meeting in time, it goes to the next agent. After ten agents, or when none is left, the owners are told.",
      "Leads need your agency's workspace. An owner sets them up in Settings.",
    ],
    links: [{ label: "Open Leads", view: "leads" }],
    next: ["agency-workspace", "clients-and-listings", "does-it-send-anything"],
  },
  {
    id: "can-i-track-more-than-one-home",
    group: "work",
    question: "Can I compare properties?",
    asks: ["compare two houses", "several properties", "multiple homes", "save a property", "add another property", "compare properties side by side"],
    answer: ["Yes. Under Pipeline, All properties lists every property you have saved. In the Deal Analyzer, Compare properties sets them side by side."],
    links: [{ label: "All properties", view: "properties" }, { label: "Compare properties", view: "compare" }],
    next: ["clients-and-listings", "deal-analyzer"],
  },
  {
    id: "does-it-send-anything",
    group: "work",
    question: "Does Evalative send anything to my clients?",
    asks: ["do you email my clients", "send a report to my client", "will my client get an email", "alerts", "notifications", "email me", "price alerts", "do you contact my clients"],
    answer: ["Not to your clients. You print a report, save it as a PDF or copy a private link to the presentation, and pass it on yourself. The one exception is the automatic reply to somebody who writes through your website form, once an owner has approved its text. Notifications are for you and your team only."],
    links: [{ label: "Open the presentation", view: "presentation" }],
    next: ["client-update", "can-i-export-a-report"],
  },
  {
    id: "client-update",
    group: "work",
    question: "What is the client update?",
    asks: ["monthly report", "client update", "monthly update for a client", "keep past clients informed", "update for my client"],
    answer: ["A monthly summary about a client's property that you can print or save as a PDF. It is prepared from the saved figures and kept up to date until the month ends. While the dashboard is closed, it stays as it is."],
    links: [{ label: "Open Client update", view: "monthly" }],
    next: ["does-it-send-anything", "can-i-export-a-report"],
  },
  {
    id: "what-do-the-labels-mean",
    group: "work",
    question: "What do the labels beside the numbers mean?",
    asks: ["what does sample data mean", "what does estimate mean", "your figure label", "external data", "labels next to figures", "colored tags", "why does it say sample data"],
    answer: ["Each label says where a number comes from:"],
    list: FIGURE_KIND_ORDER.map((kind) => ({ term: FIGURE_KINDS[kind].label, text: FIGURE_KINDS[kind].meaning })),
    next: ["where-does-the-data-come-from", "can-i-try-it-first"],
  },
];

export const DEALS: readonly Topic[] = [
  {
    id: "market-figures",
    group: "deals",
    question: "Where do the market figures come from?",
    asks: ["market medians", "median sold price", "local market data", "market statistics", "median days on market", "import market records", "how is the median calculated", "market trends in my area"],
    answer: [
      "From the sales your agency imports as a CSV file, under Market. You get the median price, the price per square foot and the days on market for a ZIP code or town, with the source, the number of homes and the dates. After each import it lists what changed since the previous file.",
      `With fewer than ${MIN_SAMPLE} homes, no median is shown. The figures in the sample dashboard are made up.`,
    ],
    links: [{ label: "Open your market records", view: "market_records" }],
    next: ["import-sales", "data-rights", "neighborhood-facts"],
  },
  {
    id: "market-report",
    group: "deals",
    question: "Can I print a market report?",
    asks: ["one page market report", "market update for clients", "print the medians", "print the market figures", "hand out market statistics"],
    answer: ["Yes. Under Reports, open Market report. It puts one area on one page: the medians, what is new since the last file and the latest sales, with your agency's name and logo. Homes for sale are counted, never named, because they may be other brokers' listings."],
    links: [{ label: "Open the market report", view: "market_report" }],
    next: ["market-figures", "branding", "import-sales"],
  },
  {
    id: "neighborhood-facts",
    group: "deals",
    question: "Can I see facts about the area?",
    asks: ["flood risk", "schools", "crime", "is it a good area", "neighborhood data", "area information", "who lives there", "demographics"],
    answer: whenServiceIsOn(
      ["Yes, for a property you look up by its address: flood risk, home prices, housing and how fast homes sell, where we have the figures. Each one names its source. Areas are not rated, and there are no school or crime scores."],
      ["The sample dashboard shows example figures: flood risk, home prices, housing and how fast homes sell. They don't describe a real address. Areas are not rated, and there are no school or crime scores."],
    ),
    links: [{ label: "Open Area data", view: "neighborhood" }],
    next: ["market-figures", "look-up-an-address"],
  },
  {
    id: "deal-analyzer",
    group: "deals",
    question: "What does the Deal Analyzer do?",
    asks: ["deal analyzer", "rental property analysis", "investment property", "cash flow", "is it a good rental", "analyze a deal", "client who buys to rent out", "investor client", "return on investment"],
    answer: [
      "It works out a rental purchase for a client who invests: cap rate, monthly cash flow, cash-on-cash return and the rent that covers the costs. You also see what changes with a different price, rent or mortgage rate.",
      "The results are estimates from the figures you enter, not a promise of a return.",
    ],
    links: [{ label: "Open the Deal Analyzer", view: "overview" }, { label: "Open Investment returns", view: "financial" }],
    next: ["investor-report", "what-if", "word-capRate", "what-does-the-verdict-mean"],
  },
  {
    id: "investor-report",
    group: "deals",
    question: "Can I make a report for an investor?",
    asks: ["investor report", "report for a buyer of a rental", "print the deal analysis", "investment report"],
    answer: ["Yes. Under Reports, open Investor report. It prints the property's figures with your agency's name and logo, and lists every assumption with where it comes from. Figures nobody has confirmed are marked."],
    links: [{ label: "Open the investor report", view: "investor" }],
    next: ["deal-analyzer", "can-i-export-a-report"],
  },
  {
    id: "what-does-the-verdict-mean",
    group: "deals",
    question: "What do Buy, Investigate and Pass mean?",
    asks: ["what does pass mean", "what does the verdict mean", "what does investigate mean", "verdict", "score out of 100", "how is the score calculated", "investment score", "why is the score low"],
    answer: [
      "They say what the figures think of buying a property as a rental at this price. Buy: they support it. Investigate: they're mixed, so look closer. Pass: they don't support it.",
      `The word follows a score out of 100, made from the price against the estimated value, the cash return and the rent against the price. ${ASSESSMENT_THRESHOLDS.buy} and more is Buy, ${ASSESSMENT_THRESHOLDS.hold} to ${ASSESSMENT_THRESHOLDS.buy - 1} is Investigate, below ${ASSESSMENT_THRESHOLDS.hold} is Pass.`,
    ],
    links: [{ label: "See the verdict", view: "overview" }],
    next: ["deal-analyzer", "word-cashOnCash", "word-grossYield"],
  },
  {
    id: "what-if",
    group: "deals",
    question: "Can I try different numbers for a deal?",
    asks: ["what if calculator", "scenarios", "best case and worst case", "simulate", "stress test", "what if the price drops", "optimistic and conservative", "change the assumptions"],
    answer: ["Yes. In the Deal Analyzer, open Best and worst cases. Change a number and see what happens to the profit and the monthly cash flow in three cases: Conservative, Expected and Optimistic."],
    links: [{ label: "Open Best and worst cases", view: "simulator" }],
    next: ["what-if-rates-change", "reset-the-numbers"],
  },
  {
    id: "what-if-rates-change",
    group: "deals",
    question: "What if mortgage rates change?",
    asks: ["rate sensitivity", "interest rates go up", "effect of rates on the price", "rates drop", "todays mortgage rate", "current interest rate"],
    answer: whenServiceIsOn(
      ["Under Market, open Mortgage rate changes. You choose how strongly prices react, and it shows what that could do to the property. For a property you look up by its address, the average rate comes from Freddie Mac, with its date. In the sample dashboard the rates are examples."],
      ["Under Market, open Mortgage rate changes. You choose how strongly prices react, and it shows what that could do to the property. The rates there are sample data, not the current ones."],
    ),
    links: [{ label: "Open Mortgage rate changes", view: "micro_market" }],
    next: ["what-if", "deal-analyzer"],
  },
  {
    id: "what-could-it-rent-for",
    group: "deals",
    question: "What could a property rent for?",
    asks: ["rental income", "how much rent can the owner charge", "monthly rent estimate", "rental analysis", "market rent"],
    answer: whenServiceIsOn(
      ["For a property you look up by its address, the dashboard shows RentCast's rent estimate, where there is one. If you know the local rent better, type it in. The Rental income page then shows what is left after every cost."],
      ["Type in the rent you know from the local market. The Rental income page then shows what is left after every cost. Evalative doesn't look up rents."],
    ),
    links: [{ label: "Open Rental income", view: "rental" }],
    next: ["deal-analyzer", "word-netYield", "word-vacancyAllowance"],
  },
  {
    id: "reset-the-numbers",
    group: "deals",
    question: "How do I put the numbers of a deal back?",
    asks: ["reset the numbers", "undo my changes", "go back to the starting values", "restore the original values", "clear what i typed"],
    answer: ["In the Deal Analyzer, open Investment returns and press “Put every figure back to its starting value”. The starting numbers come back on every page."],
    links: [{ label: "Open Investment returns", view: "financial" }],
    next: ["what-if", "what-do-the-labels-mean"],
  },
];
