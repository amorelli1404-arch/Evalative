// components/marketing/page/faq/questions.ts
//
// Every question on /faq, once, in its group. Answers must agree with the
// homepage's (homeQuestions.ts): short, plain, spoken to the agent, and about
// what the dashboard does today. Nothing is promised for later, and nothing
// states refund or cancellation terms. Where an answer depends on whether
// homes can be looked up by address, both wordings stand here
// (lib/api/config.ts), the one for when they can first.
//
// The ids are addresses (/faq#is-this-an-appraisal): do not rename them.

import { whenServiceIsOn } from "../../../../lib/api/config";
import { PLAN_CUSTOM_LINE, PLAN_LINE, PLAN_MAX_AGENTS, PLAN_NAME, PLAN_PRICE } from "../../../../lib/plan";

export interface Question {
  id: string;
  question: string;
  answer: string;
}

export interface Group {
  id: string;
  label: string;
  questions: Question[];
}

export const GROUPS: Group[] = [
  {
    id: "pricing-a-listing",
    label: "Pricing a listing",
    questions: [
      {
        id: "how-does-a-valuation-work",
        question: "How do I price a listing?",
        answer:
          "Enter the property, then the homes that sold nearby, by hand or from a CSV file. Adjust each sale for what makes it different. Evalative works out the value range and rates how strong the evidence is. You set three list prices, see what your client keeps at each one, and approve the valuation.",
      },
      {
        id: "is-this-an-appraisal",
        question: "Is this an appraisal?",
        answer:
          "No. It is a comparative market analysis that you prepare from the sales you choose. It isn't made by a licensed appraiser, and a lender or a court won't accept it as an appraisal. Every report says so.",
      },
      {
        id: "how-accurate-is-it",
        question: "How accurate is the value range?",
        answer:
          "The math is exact, and you can check every line. The range is still an estimate: it is as good as the sales you choose and the adjustments you make. We haven't tested it against final sale prices, so we don't quote an accuracy figure.",
      },
      {
        id: "does-ai-make-up-the-numbers",
        question: "Does AI make up the numbers?",
        answer: whenServiceIsOn(
          "No. The value range comes from the sales and adjustments you enter and formulas you can see. There's no AI in it. If you look up a property, you also see RentCast's own computer estimate, marked as an estimate.",
          "No. The value range comes from the sales and adjustments you enter and formulas you can see. There's no AI in it.",
        ),
      },
      {
        id: "can-i-export-a-report",
        question: "What can I give my client?",
        answer:
          "A listing presentation with your agency's name and logo and your contact details. Once you approve a valuation, it shows the value range, the list price you recommend, the sales and adjustments behind it, your three list prices and, from the costs you enter, what your client keeps at each one. Print it, save it as a PDF or send it as a private link. There are also an investor report, a property report and a client update.",
      },
    ],
  },
  {
    id: "the-dashboard",
    label: "The dashboard",
    questions: [
      {
        id: "what-else-is-in-the-dashboard",
        question: "What can I do besides price a listing?",
        answer:
          "Keep your clients, listings and tasks in one pipeline, and see what is due today. See what you could act on next, and the market figures from the sales you import. For a client who buys to rent out, the Deal Analyzer works out the cap rate and the cash flow.",
      },
      {
        id: "what-are-opportunities",
        question: "What are Opportunities?",
        answer:
          "A list of what you could act on, made by simple rules from your own records and the files you import. An active listing that has been on the market longer than the local median, for example, or a listing that expired. Each one shows its evidence. Evalative doesn't predict who wants to sell.",
      },
    ],
  },
  {
    id: "the-data",
    label: "Data and privacy",
    questions: [
      {
        id: "where-does-the-data-come-from",
        question: "Where do the comparable sales come from?",
        answer: whenServiceIsOn(
          "From you. Type them in, or import a CSV file you have the right to use, such as an export from your MLS. You can also look up a property by its address: the estimated value, the rent, the home's facts and the similar listings come from RentCast, a US property data company, and the neighborhood facts from public sources. Each account can keep a limited number of these properties, and the number of lookups is limited each month. The dashboard shows where each figure comes from.",
          "From you. Type them in, or import a CSV file you have the right to use, such as an export from your MLS. Evalative doesn't look up addresses. The dashboard shows where each figure comes from.",
        ),
      },
      {
        id: "is-evalative-connected-to-my-mls",
        question: "Does Evalative connect to my MLS?",
        answer: "No. You bring the sales as a CSV file or type them in. In a valuation, you confirm that you have the right to use them.",
      },
      {
        id: "what-will-you-do-with-my-address",
        question: "What do you do with an address I look up?",
        answer: whenServiceIsOn(
          "We use it to look up that home. We send the address to RentCast, a US property data company, and the address or its map location to the U.S. Census Bureau. A flood map service run by FEMA or Esri gets the map location. None of them gets your name, your client's name or your email. The home is saved in your account until you remove it. In an agency's workspace your colleagues see it too, and it stays with the agency if you leave.",
          "Nothing. Evalative doesn't look up addresses.",
        ),
      },
      {
        id: "what-happens-in-the-sample-dashboard",
        question: "What happens to what I type into the sample dashboard?",
        answer: "It stays in your own browser. It isn't sent to us. The clients, listings and figures you find there are made up, as the line at the top of the page says. Once you add a client, listing or valuation of your own, you see your records instead.",
      },
    ],
  },
  {
    id: "the-plan",
    label: "The plan",
    questions: [
      {
        id: "what-does-it-cost",
        question: "What does it cost?",
        answer: `${PLAN_NAME} is ${PLAN_LINE}. ${PLAN_CUSTOM_LINE}. Everything in the dashboard is included either way.`,
      },
      {
        id: "how-do-we-start",
        question: "How do we start?",
        answer: "Book a demo. Tell us about your agency, and we reply by email. You can't pay on this site, so nothing is charged when you ask.",
      },
      {
        id: "can-i-try-it-first",
        question: "Can I look around first?",
        answer: "Yes. The sample dashboard opens without an account. It shows a made-up agency with its clients, listings and valuations, and you can type in your own figures.",
      },
      {
        id: "how-many-agents",
        question: "How many agents can use it?",
        answer: `Up to ${PLAN_MAX_AGENTS} people in one agency, the owner included, for the same ${PLAN_PRICE} a month. A bigger agency can have more, with custom pricing: book a demo and tell us how many agents you have. Each agent has their own login. Everyone sees the same clients, listings and valuations, unless an owner chooses that agents see only their own.`,
      },
      {
        id: "what-about-cancellation-and-refunds",
        question: "What about cancellation and refunds?",
        answer: "You see the full terms, including cancellation and refunds, before you pay anything.",
      },
      {
        id: "how-does-evalative-make-money",
        question: "How does Evalative make money?",
        answer: "From the plan, and nothing else. We take no share of your commission and no referral fees, and we don't sell homes or loans.",
      },
    ],
  },
];

export const QUESTION_COUNT = GROUPS.reduce((n, d) => n + d.questions.length, 0);

/** One spelling for what is typed and what is searched: small letters, straight quotes, single spaces. */
export const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ");

export const wordsOf = (query: string) => plain(query).trim().split(" ").filter(Boolean);

/** Every word typed has to be in the question or in its answer. */
export const mentions = (q: Question, words: string[]) => {
  const text = plain(`${q.question} ${q.answer}`);
  return words.every((w) => text.includes(w));
};
