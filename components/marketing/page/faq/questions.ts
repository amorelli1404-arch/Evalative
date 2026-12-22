// components/marketing/page/faq/questions.ts
//
// Every question on /faq, once, in its group. Answers must
// agree with the homepage's (components/marketing/HomeFaq.tsx): anything not
// built yet is written as planned, nothing promises refund or cancellation
// terms, and nothing is charged today.
//
// The ids are addresses (/faq#can-i-export-a-report): do not rename them.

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
    id: "the-verdict",
    label: "The verdict",
    questions: [
      {
        id: "is-this-an-appraisal",
        question: "Is this an appraisal?",
        answer:
          "No. Evalative gives estimates and scenario math, not an appraisal by a licensed appraiser, and not financial, legal or tax advice. It is meant to help you judge whether a move is worth pursuing, not to meet a lender's or court's appraisal requirement. Check big decisions with a licensed professional.",
      },
      {
        id: "how-accurate-is-it",
        question: "How accurate is it?",
        answer:
          "We haven't published an accuracy test yet, so we won't quote a figure. The first test compares predictions with about 50 real sales; we'll describe the method before we run it and publish the results whatever they show.",
      },
      {
        id: "does-ai-make-up-the-numbers",
        question: "Does AI make up the numbers?",
        answer:
          "No. Formulas compute every number. In the live version a language model will only write the card around them, and a validator will check that every number in the text matches the formulas. Today's demo doesn't use a language model at all; it uses plain templates.",
      },
      {
        id: "what-does-not-enough-data-mean",
        question: "What does \u201cnot enough data\u201d mean?",
        answer:
          "It's part of the planned live version. When there isn't enough recent local data to support a number we'd stand behind, the card will say so instead of guessing. The demo runs on a fixed sample home, so it always has a number.",
      },
    ],
  },
  {
    id: "the-data",
    label: "The data",
    questions: [
      {
        id: "where-does-the-data-come-from",
        question: "Where does the data come from?",
        answer:
          "The planned sources are public US data: FRED for mortgage rates, Zillow Research and the Redfin Data Center for prices and rents, the Bureau of Labor Statistics for construction costs and the Census Bureau for housing data. None is connected yet, so the demo runs on a fixed sample home and every figure on the site is sample data.",
      },
      {
        id: "what-will-you-do-with-my-address",
        question: "What will you do with my address?",
        answer:
          "Today the demo doesn't look up addresses: every result uses the same sample home. In the live version, your address will be used to place the home on a map and pick the local market data. The numbers will still come from the formulas.",
      },
      {
        id: "will-my-property-refresh-over-time",
        question: "Will my property refresh over time?",
        answer:
          "Monthly refreshes are planned for Pro and Max, with updated prices, rents and mortgage rates, so a verdict can follow the market. They need live data, which isn't connected yet. Today the demo runs on sample data.",
      },
    ],
  },
  {
    id: "the-plans",
    label: "The plans",
    questions: [
      {
        id: "what-will-free-pro-and-max-include",
        question: "What will Free, Pro and Max include?",
        answer:
          "Free: sign up with no credit card; during the prototype, evaluations use sample data, and a limit of three evaluations a month is planned. Pro ($9.99/month, planned): financial and ROI modeling, comparative market analysis, a what-if scenario builder and neighborhood analytics, with PDF export planned. Max ($19.99/month, planned): everything in Pro plus a capital decision engine, with cost-adjusted renovation returns, rate tracking and Nearby Match planned. Paid plans aren't on sale yet.",
      },
      {
        id: "can-i-pay-for-pro-or-max-today",
        question: "Can I pay for Pro or Max today?",
        answer: "Not yet. Payments aren't live, so nothing is charged. You can explore the sample Pro and Max dashboards in the meantime.",
      },
      {
        id: "what-about-cancellation-and-refunds",
        question: "What about cancellation and refunds?",
        answer:
          "Paid plans aren't on sale yet, so nothing is charged and there is nothing to cancel. Pricing, renewal, cancellation and refund terms will be published before anyone is charged.",
      },
      {
        id: "how-does-evalative-make-money",
        question: "How does Evalative make money?",
        answer:
          "From subscriptions, once paid plans open. No commissions or referral fees. We don't sell homes, loans or renovations, so nothing we earn depends on what you decide.",
      },
    ],
  },
  {
    id: "what-comes-next",
    label: "What comes next",
    questions: [
      {
        id: "can-i-track-more-than-one-home",
        question: "Can I track more than one home?",
        answer:
          "That's planned: Pro for one property, Max for up to five, with a side-by-side view. Tracking real homes isn't built yet. The sample dashboards compare three made-up homes, and you can keep homes with your own figures in your browser.",
      },
      {
        id: "can-i-export-a-report",
        question: "Can I export a report?",
        answer:
          "A PDF report export is planned for Pro and Max. It isn't built yet. Today you can print the sample report from a sample dashboard, or save it as a PDF from your browser's print window.",
      },
      {
        id: "what-is-the-decision-journal",
        question: "What is the decision journal?",
        answer: "A planned feature that will keep a dated record of each verdict and what changed since the last one. It isn't built yet.",
      },
      {
        id: "when-is-refinance-coming",
        question: "When is Refinance coming?",
        answer: "It's planned, and it's last in our build order. The sample Max dashboard has an early calculator that runs on sample figures or numbers you type in; it doesn't use live mortgage rates.",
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
