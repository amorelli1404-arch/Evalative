// components/marketing/page/faq/questions.ts
//
// Every question on /faq, once, in its group. Answers must
// agree with the homepage's (components/marketing/HomeFaq.tsx): short, plain and
// about what one can do today. Nothing is promised for later, nothing promises
// refund or cancellation terms, and nothing is charged today. Where an answer
// depends on whether homes can be looked up by address, both wordings stand
// here (lib/api/config.ts), the one for when they can first.
//
// The ids are addresses (/faq#can-i-export-a-report): do not rename them.

import { whenServiceIsOn } from "../../../../lib/api/config";
import { REPORT_PRICE } from "../../../../lib/offers";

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

/** What each plan includes, in paragraphs: the help window shows them one by one. */
export const PLANS_ANSWER: readonly string[] = [
  `${whenServiceIsOn("Free answers one question at a time, and looks up one home by its address.", "Free answers one question at a time, for our sample home.")} Pro ($9.99 a month) shows all the numbers behind a home: monthly costs and rental income, similar homes and neighborhood facts${whenServiceIsOn("", " (example figures)")}, a way to try out different numbers, a kitchen cost planner and a report to print.`,
  `Max ($19.99 a month) adds four big decisions side by side, including refinancing (getting a new loan), and renovation costs brought up to date.${whenServiceIsOn(" Until paid plans open, a free account opens the full dashboard for the one home it looks up.", "")}`,
];

export const GROUPS: Group[] = [
  {
    id: "the-verdict",
    label: "The answer",
    questions: [
      {
        id: "is-this-an-appraisal",
        question: "Is this an appraisal?",
        answer:
          "No. It helps you compare your choices before you decide. It isn't an appraisal by a licensed appraiser, and a lender or a court won't accept it as one. It isn't financial, legal or tax advice either. Check big decisions with a licensed professional.",
      },
      {
        id: "how-accurate-is-it",
        question: "How accurate is it?",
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
          "A number we need was left blank, such as the home's value or the rent. The dashboard tells you which one to add. Numbers you haven't changed use our starting values, and the dashboard marks the ones you change.",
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
        answer: whenServiceIsOn(
          "For a home you add by its address, the value, the rent, the home's size, age and taxes, and the similar listings come from RentCast, a US property data company, and the neighborhood facts from public sources. Everything else comes from you or from published US averages, and the dashboard names the source. In the sample dashboards, the similar homes and neighborhood facts are examples.",
          "From you, or from our sample home. The dashboard also uses some published US averages, such as renovation costs, and names the source. The similar homes and neighborhood facts you see are examples.",
        ),
      },
      {
        id: "what-will-you-do-with-my-address",
        question: "What do you do with my address?",
        answer: whenServiceIsOn(
          "We use it to look up that home. We send the address to RentCast, a US property data company, and the address or its map location to the U.S. Census Bureau. A flood map service run by FEMA or Esri gets the map location. None of them gets your name or email. The home stays in your account until you remove it. What you type into a sample dashboard stays on your own device.",
          "Nothing. Evalative doesn't look up addresses. What you type into a sample dashboard stays on your own device. It is not sent to us.",
        ),
      },
      {
        id: "can-i-track-more-than-one-home",
        question: "Can I compare more than one home?",
        answer: whenServiceIsOn(
          "Yes. In the dashboard, open My Properties, then All properties. You can save up to 12 homes, with your own numbers, and see them side by side in one table. Those are kept on your own device. A free account can also look up one home by its address, and that one is saved in your account.",
          "Yes. In the dashboard, open My Properties, then All properties. You can save up to 12 homes, with your own numbers, and see them side by side in one table. They are kept on your own device.",
        ),
      },
      {
        id: "can-i-export-a-report",
        question: "Can I print or save a report?",
        answer:
          "Yes. Open Reports in either sample dashboard, choose what to include, and print it. To keep a file, pick \u201cSave as PDF\u201d in your browser's print window.",
      },
      {
        id: "when-is-refinance-coming",
        question: "Can I compare a new loan with my current one?",
        answer:
          "Yes, in the Max dashboard. This is called refinancing. Type in what you still owe, your current rate, and the new rate and fees a lender offered you.",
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
        answer: PLANS_ANSWER.join(" "),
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
          "Yes, with custom pricing for agents, brokers, investors and teams. The dashboard already prints reports with your company name and contact details, and compares up to 12 saved properties. For team access or more properties, use Contact Sales.",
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
          "We earn money only from our plans and reports, not from commissions or referral fees. We don't sell homes, loans or renovations. Nothing we earn depends on what you decide.",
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
