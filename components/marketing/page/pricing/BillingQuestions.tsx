"use client";

// components/marketing/page/pricing/BillingQuestions.tsx
//
// The billing questions from the FAQ page, kept short here. Native <details>,
// so they work without JavaScript and with find in page; the first is open.

import Link from "next/link";
import { REPORT_PRICE } from "../../../../lib/offers";
import LineReveal from "../../motion/LineReveal";
import { toggleSmoothly } from "./accordion";

const BILLING_FAQ: { question: string; answer: string }[] = [
  {
    question: "Will I be charged today?",
    answer: "No. You can't buy Evalative Max yet. You can open the sample dashboard for free, without a credit card or an account.",
  },
  {
    question: "Is there anything to cancel?",
    answer: "No. Nothing is charged, so there's nothing to cancel or refund. You'll see the full terms before you ever pay.",
  },
  {
    question: "How do I get a one-time report?",
    answer: `Ask for one on its page and tell us what you are deciding. A report covers one home and costs ${REPORT_PRICE}. You can't pay for it on this site: we reply by email and agree on everything first.`,
  },
  {
    question: "Can I compare more than one home?",
    answer: "Yes. In the dashboard, open My Properties, then All properties. You can save up to 12 homes, with your own numbers, and see them side by side in one table. They are kept on your own device.",
  },
];

export default function BillingQuestions() {
  return (
    <section aria-labelledby="billing-title" className="wrap pricing-ask">
      <div className="pricing-ask__head">
        <h2 id="billing-title" className="title">
          <LineReveal text="Questions about paying" />
        </h2>
        <p>
          More questions about the plans?{" "}
          <Link href="/faq" className="text-link">
            Read all the questions
          </Link>
        </p>
      </div>
      <div className="pricing-ask__list">
        {BILLING_FAQ.map((item, i) => (
          <details key={item.question} open={i === 0}>
            <summary onClick={toggleSmoothly}>
              <h3>{item.question}</h3>
              <span aria-hidden="true" className="pricing-ask__sign" />
            </summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
