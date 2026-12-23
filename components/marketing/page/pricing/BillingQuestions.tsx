"use client";

// components/marketing/page/pricing/BillingQuestions.tsx
//
// The billing questions from the FAQ page, kept short here. Native <details>,
// so they work without JavaScript and with find in page; the first is open.

import Link from "next/link";
import LineReveal from "../../motion/LineReveal";
import { toggleSmoothly } from "./accordion";

const BILLING_FAQ: { question: string; answer: string }[] = [
  {
    question: "Will I be charged today?",
    answer: "No. You can't buy Pro or Max yet. You can open both dashboards for free, without a credit card or an account.",
  },
  {
    question: "Is there anything to cancel?",
    answer: "No. Nothing is charged, so there's nothing to cancel or refund. You'll see the full terms before you ever pay.",
  },
  {
    question: "Can I compare more than one home?",
    answer: "Yes. In the dashboard, open My Properties, then All properties. You can save up to 12 homes in your browser, with your own numbers, and see them side by side in one table.",
  },
];

export default function BillingQuestions() {
  return (
    <section aria-labelledby="billing-title" className="wrap pricing-ask">
      <div className="pricing-ask__head">
        <h2 id="billing-title" className="title">
          <LineReveal text="Billing questions, answered" />
        </h2>
        <p>
          More questions about the plans?{" "}
          <Link href="/faq" className="text-link">
            Read the full FAQ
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
