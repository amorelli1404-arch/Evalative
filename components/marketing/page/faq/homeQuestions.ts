// components/marketing/page/faq/homeQuestions.ts
//
// The four questions the homepage answers itself (HomeFaq.tsx), short and in
// the same words as /faq (questions.ts). The site's assistant gives the same
// answers (lib/assistant/topics.ts), so they stand here once.

import { whenServiceIsOn } from "../../../../lib/api/config";
import { REPORT_PRICE } from "../../../../lib/offers";

export const HOME_QUESTIONS = {
  ownHome: {
    q: "Can I use my own home?",
    a: whenServiceIsOn(
      "Yes. With a free account you can add one home by its address, and the dashboard fills in its estimated value, size, rent and similar listings where we find them. Or type in your own numbers, with or without an account.",
      "Yes. Type your price, loan, rent and costs into the dashboard, and it does the math for your home. Evalative doesn't look up addresses, so you type in the numbers yourself.",
    ),
  },
  accuracy: {
    q: "How accurate is it?",
    a: "The math is exact, you can check every line, and there's no AI in it. The answer is still an estimate: it's as good as the numbers you put in, such as the rent or how fast home prices rise. We haven't tested our answers against real home sales, so we don't quote an accuracy figure.",
  },
  appraisal: {
    q: "Is this an appraisal?",
    a: "No. It helps you compare your choices before you decide. It isn't an appraisal, and it isn't financial, legal or tax advice. Check big decisions with a licensed professional.",
  },
  cost: {
    q: "What does it cost?",
    a: `Nothing today. You can open the sample dashboard for free, without an account. Evalative Max is $19.99 a month, but you can't buy it yet, and you'll see the full terms before you ever pay. Need just one report? It covers one home and costs ${REPORT_PRICE}, arranged by email. Real estate professionals get custom pricing. We earn money only from subscriptions and reports, not from commissions or referral fees.`,
  },
} as const;
