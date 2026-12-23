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
    question: "Do I need a credit card to start?",
    answer:
      "No. A free account needs no card. During the prototype, evaluations run on the sample demo; 3 evaluations a month are planned once real market data launches.",
  },
  {
    question: "Can I pay for Pro or Max today?",
    answer: "Not yet. Paid plans aren't on sale, so nothing is charged today. They will open once real market data and payments are in place.",
  },
  {
    question: "What will the billing terms be?",
    answer: "They aren't final yet. The full terms for paid plans, including how to stop a plan, will be published here before anyone is charged.",
  },
  {
    question: "Can I track multiple homes?",
    answer: "That is planned: Pro for one property, Max for up to five with a side-by-side view. It isn't built yet.",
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
