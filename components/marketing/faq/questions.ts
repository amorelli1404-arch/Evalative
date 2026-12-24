// components/marketing/faq/questions.ts
//
// Every question on /faq, once, in its group. Answers must
// agree with the homepage's (homeQuestions.ts): short, plain and
// about what one can do today. Nothing is promised for later, nothing promises
// refund or cancellation terms, and nothing is charged today.
//
// The ids are addresses (/faq#can-i-export-a-report): do not rename them.

import { REPORT_PRICE } from "../../../lib/offers";
import { HOME_QUESTIONS } from "./homeQuestions";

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

const fromHome = (id: string, { q, a }: { q: string; a: string }): Question => ({ id, question: q, answer: a });

export const GROUPS: Group[] = [
  {
    id: "getting-started",
    label: "Getting started",
    questions: [
      fromHome("what-does-evalative-calculate", HOME_QUESTIONS.calculates),
      fromHome("can-i-use-my-own-figures", HOME_QUESTIONS.ownHome),
      fromHome("what-information-do-i-need", HOME_QUESTIONS.information),
      fromHome("do-i-need-an-account", HOME_QUESTIONS.account),
    ],
  },
  {
    id: "the-verdict",
    label: "The answer",
    questions: [
      {
        id: "is-this-an-appraisal",
        question: "Is this an appraisal?",
        answer:
          "No. It's a second opinion to help you think a decision through. It isn't an appraisal by a licensed appraiser, and a lender or a court won't accept it as one. It isn't financial, legal or tax advice either. Check big decisions with a licensed professional.",
      },
      {
        id: "how-accurate-is-it",
        question: "How accurate are the estimates?",
        answer:
          "The math is exact, and you can check every line. The answer is still an estimate: it's as good as the numbers you put in, such as the rent or how fast home prices rise. We haven't tested our answers against real home sales, so we don't quote an accuracy figure.",
      },
      {
        id: "does-ai-make-up-the-numbers",
        question: "Does AI make up the numbers?",
        answer: "No. Every answer comes from formulas you can see. There's no AI in it.",
      },
      {
        id: "what-does-not-enough-data-mean",
        question: "What does \u201cNeeds more information\u201d mean?",
        answer:
          "A number we need was left blank, such as the home's value or the rent. The dashboard tells you which one to add. Numbers you haven't changed use our starting values, and the dashboard marks them.",
      },
    ],
  },
  {
    id: "the-data",
    label: "Your numbers",
    questions: [
      {
        id: "where-does-the-data-come-from",
        question: "Where do the numbers come from?",
        answer:
          "From you, or from our sample home. The dashboard also uses some published US averages, such as renovation costs, and names the source. The similar homes and neighborhood facts you see are examples.",
      },
      {
        id: "what-will-you-do-with-my-address",
        question: "What do you do with my address?",
        answer: "Nothing. Evalative doesn't look up addresses. What you type into a sample dashboard stays in your own browser.",
      },
      {
        id: "can-i-track-more-than-one-home",
        question: "Can I compare more than one home?",
        answer: "Yes. In the dashboard, open My Properties, then All properties. You can save up to 12 homes in your browser, with your own numbers, and see them side by side in one table.",
      },
      {
        id: "can-i-export-a-report",
        question: "Can I print or save a report?",
        answer:
          "Yes. Open Reports in either sample dashboard, choose what to include, and print it. To keep a file, pick \u201cSave as PDF\u201d in your browser's print window.",
      },
      {
        id: "when-is-refinance-coming",
        question: "Can I check a refinance?",
        answer:
          "Yes, in the Max dashboard. Type in what you still owe, your current rate, and the new rate and fees a lender offered you.",
      },
    ],
  },
  {
    id: "the-plans",
    label: "Plans and money",
    questions: [
      {
        id: "what-will-free-pro-and-max-include",
        question: "What do Free, Pro and Max include?",
        answer:
          "Free answers one question at a time, for our sample home. Pro ($9.99 a month) shows all the numbers behind a home: monthly costs and rental return, similar homes and neighborhood facts (example figures), a what-if calculator, a kitchen cost planner and a report to print. Max ($19.99 a month) adds four big decisions side by side, including refinancing, and renovation costs brought up to date.",
      },
      {
        id: "can-i-get-just-one-report",
        question: "Can I get just one report?",
        answer: `Yes. A one-time report covers one property and costs ${REPORT_PRICE}, with no subscription. You can't pay for it on this site: ask for one, and we'll reply by email.`,
      },
      {
        id: "is-there-a-plan-for-professionals",
        question: "I'm a real estate professional. Is there a plan for me?",
        answer:
          "Yes, with custom pricing for agents, brokers, investors and teams. The dashboard already prints reports with your company name and contact details, and compares up to 12 saved properties. For team access or higher volumes, contact Sales.",
      },
      {
        id: "can-i-pay-for-pro-or-max-today",
        question: "Do I have to pay today?",
        answer: "No. Nothing is charged today, and you can't buy Pro or Max yet. You can open both sample dashboards for free, without an account.",
      },
      {
        id: "what-about-cancellation-and-refunds",
        question: "What about cancellation and refunds?",
        answer: "Nothing is charged today, so there's nothing to cancel or refund. You'll see the full terms before you ever pay.",
      },
      {
        id: "how-does-evalative-make-money",
        question: "How does Evalative make money?",
        answer:
          "Our business is our plans and reports, not commissions or referral fees. We don't sell homes, loans or renovations. Nothing we earn depends on what you decide.",
      },
    ],
  },
];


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
