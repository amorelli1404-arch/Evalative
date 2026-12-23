// components/marketing/page/faq/questions.ts
//
// Every question on /faq, once, in its group. Answers must
// agree with the homepage's (components/marketing/HomeFaq.tsx): anything a
// visitor can't use yet is written as planned, nothing promises refund or
// cancellation terms, and nothing is charged today.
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
          "No. Evalative gives you estimates to help you think a decision through. It isn't an appraisal by a licensed appraiser, and a lender or a court won't accept it as one. It isn't financial, legal or tax advice either. Check big decisions with a licensed professional.",
      },
      {
        id: "how-accurate-is-it",
        question: "How accurate is it?",
        answer:
          "We don't know yet, so we won't quote a figure. Once real market data is connected, we plan to compare our results with real home sales, explain how we did it, and publish what we find, whatever it shows.",
      },
      {
        id: "does-ai-make-up-the-numbers",
        question: "Does AI make up the numbers?",
        answer:
          "No. The answers come from formulas, and neither the demo nor the sample dashboards use AI. Later, AI may help put a result into words. If it does, we'll check the dollar amounts and percentages it writes against our own.",
      },
      {
        id: "what-does-not-enough-data-mean",
        question: "What does \u201cnot enough data\u201d mean?",
        answer:
          "It means a figure we need is missing, such as the home's value or the rent. We'd rather say so than guess. The demo always has an answer, because its sample home has every figure filled in. In a sample dashboard, you'll see which figure to add.",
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
          "Today, from a sample home or from numbers you type in. The sample dashboards also use some published US averages, such as renovation costs. Later, RentCast, a US property data company, will supply home details, estimated values and rents. Mortgage rates will come from Freddie Mac. Price trends, building costs, flood zones and most neighborhood facts will come from US government agencies. None of these is connected yet.",
      },
      {
        id: "what-will-you-do-with-my-address",
        question: "What will you do with my address?",
        answer:
          "Nothing today. The site doesn't look up addresses, and what you type into a sample dashboard stays in your own browser. Later, we'll send the address you enter to our property data provider to get the home's details, estimated value and rent. We'll also use its location to look up the neighborhood and the flood zone.",
      },
      {
        id: "will-my-property-refresh-over-time",
        question: "Will you keep my home's figures up to date?",
        answer:
          "That's planned for Pro and Max. About once a month, we'd update prices, rents and mortgage rates, so you can see whether a verdict still holds. It needs live data, which isn't connected yet.",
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
          "Free: the quick demo and an account, with no credit card. Three verdicts a month on real data are planned. Pro ($9.99 a month): monthly costs and rental return, prices of similar homes, a what-if calculator, neighborhood facts, a kitchen cost planner and a report you can print. Max ($19.99 a month): everything in Pro, plus four big decisions compared, including refinancing, and what a renovation costs at today's prices. Pro and Max aren't on sale yet, but you can open a sample of each.",
      },
      {
        id: "can-i-pay-for-pro-or-max-today",
        question: "Can I pay for Pro or Max today?",
        answer: "Not yet, so nothing is charged. In the meantime you can open the sample Pro and Max dashboards for free, without an account.",
      },
      {
        id: "what-about-cancellation-and-refunds",
        question: "What about cancellation and refunds?",
        answer:
          "There's nothing to cancel yet, because Pro and Max aren't on sale. Before anyone is charged, our Terms page will explain how renewal, cancellation and refunds work.",
      },
      {
        id: "how-does-evalative-make-money",
        question: "How does Evalative make money?",
        answer:
          "From subscriptions, once Pro and Max open. We take no commissions or referral fees, and we don't sell homes, loans or renovations. Nothing we earn depends on what you decide.",
      },
    ],
  },
  {
    id: "what-comes-next",
    label: "Homes, reports and refinancing",
    questions: [
      {
        id: "can-i-track-more-than-one-home",
        question: "Can I track more than one home?",
        answer:
          "Yes, with your own numbers. In a sample dashboard you can save up to 12 homes in your browser and compare them. Looking up real homes by address is planned: one home on Pro, up to five on Max.",
      },
      {
        id: "can-i-export-a-report",
        question: "Can I print or save a report?",
        answer:
          "Yes, from either sample dashboard. Open Reports, choose what to include, and print it. To keep a file, pick \u201cSave as PDF\u201d in your browser's print window. Saving reports to your account and sharing them by link are planned.",
      },
      {
        id: "what-is-the-decision-journal",
        question: "What is the decision journal?",
        answer: "A dated record of each verdict on your home and what has changed since the last one. It's planned, so you can't use it yet. The sample dashboards show example entries.",
      },
      {
        id: "when-is-refinance-coming",
        question: "Can I check a refinance?",
        answer: "Yes, in the sample Max dashboard. Enter what you still owe, your current rate, and the new rate and fees a lender offered you. It isn't in the quick demo yet, and it doesn't look up today's mortgage rates.",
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
