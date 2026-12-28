// components/marketing/page/faq/homeQuestions.ts
//
// The questions the homepage answers itself (HomeFaq.tsx), short and in
// the same words as /faq (questions.ts). The site's helper gives the same
// answers (components/assistant/topics.ts), so they stand here once.

import { whenServiceIsOn } from "../../../../lib/api/config";
import { PLAN_CUSTOM_LINE, PLAN_LINE, PLAN_NAME } from "../../../../lib/plan";

export const HOME_QUESTIONS = {
  data: {
    q: "Where do the comparable sales come from?",
    a: whenServiceIsOn(
      "From you. Type them in, or import a CSV file you have the right to use, such as an export from your MLS. You can also look up a limited number of properties by their address. The dashboard shows where each figure comes from.",
      "From you. Type them in, or import a CSV file you have the right to use, such as an export from your MLS. Evalative doesn't look up addresses. The dashboard shows where each figure comes from.",
    ),
  },
  appraisal: {
    q: "Is this an appraisal?",
    a: "No. It is a comparative market analysis that you prepare from the sales you choose. It isn't made by a licensed appraiser, and every report says so.",
  },
  accuracy: {
    q: "How accurate is the value range?",
    a: "The math is exact, you can check every line, and there's no AI in it. The range is still an estimate: it is as good as the sales you choose and the adjustments you make. We haven't tested it against final sale prices, so we don't quote an accuracy figure.",
  },
  client: {
    q: "What can I give my client?",
    a: "A listing presentation with your agency's name and logo. Once you approve a valuation, it shows the value range, the list price you recommend, the sales behind it and, from the costs you enter, what your client keeps at each price. Print it, save it as a PDF or send it as a private link.",
  },
  cost: {
    q: "What does it cost, and how do we start?",
    a: `${PLAN_NAME} is ${PLAN_LINE}. ${PLAN_CUSTOM_LINE}. To start, book a demo and we reply by email. You can't pay on this site, so nothing is charged when you ask.`,
  },
} as const;
