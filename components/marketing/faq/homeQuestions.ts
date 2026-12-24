// components/marketing/faq/homeQuestions.ts
//
// The questions the homepage answers itself, short and in the same words as
// /faq (questions.ts). The site's assistant gives the same answers
// (components/assistant/topics.ts), so they stand here once.

import { REPORT_PRICE } from "../../../lib/offers";

export const HOME_QUESTIONS = {
  calculates: {
    q: "What does Evalative calculate?",
    a: "It compares two choices in dollars over the years you plan to stay: buy or rent, sell or rent out, renovate or sell, and refinance or keep your mortgage. It counts loan payments, property tax, insurance, upkeep, selling costs and the change in the home's value, and shows how the total was reached.",
  },
  ownHome: {
    q: "Can I use my own property figures?",
    a: "Yes. Type your price, loan, rent and costs into the dashboard, and it does the math for your home. Evalative doesn't look up addresses, so you stay in charge of the numbers.",
  },
  accuracy: {
    q: "How accurate are the estimates?",
    a: "The math is exact, you can check every line, and there's no AI in it. The answer is still an estimate: it's as good as the numbers you put in, such as the rent or how fast home prices rise. We haven't tested our answers against real home sales, so we don't quote an accuracy figure.",
  },
  appraisal: {
    q: "Is this an appraisal?",
    a: "No. It's a second opinion to help you think a decision through. It isn't an appraisal, and it isn't financial, legal or tax advice. Check big decisions with a licensed professional.",
  },
  information: {
    q: "What information do I need?",
    a: "The home's price or value, the down payment or what you still owe, the mortgage rate and term, the rent, and how long you plan to keep the home. You can start with the sample home's figures and replace them one at a time.",
  },
  account: {
    q: "Can I use it without an account?",
    a: "Yes. Both sample dashboards open without an account. Your figures stay in your own browser.",
  },
  plans: {
    q: "What does each plan include?",
    a: "Free answers one question at a time for our sample home. Pro shows all the numbers behind a home, a what-if calculator and a report to print. Max adds four big decisions side by side, including refinancing, and renovation costs brought up to date.",
  },
  cost: {
    q: "What does it cost?",
    a: `Nothing today. You can open every dashboard for free, without an account. Pro is $9.99 a month and Max is $19.99 a month, but you can't be charged yet, and you'll see the full terms before you ever pay. Need just one report? It's ${REPORT_PRICE}, arranged by email. Real estate professionals get custom pricing. Our business is our plans and reports, not commissions or referral fees.`,
  },
} as const;
