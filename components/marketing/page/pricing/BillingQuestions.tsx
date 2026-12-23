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
      "No. A free account needs no card, and you can open the demo and the sample dashboards without an account. Once real market data is connected, Free is planned to include 3 verdicts a month.",
  },
  {
    question: "Can I pay for Pro or Max today?",
    answer: "Not yet. They'll go on sale once real market data is connected and we can take payments. Until then, nothing is charged.",
  },
  {
    question: "What will the billing terms be?",
    answer: "They aren't final yet. Before anyone is charged, our Terms page will explain how renewal, cancellation and refunds work.",
  },
  {
    question: "Can I track more than one home?",
    answer: "Yes, with your own numbers. In a sample dashboard you can save up to 12 homes in your browser and compare them. Looking up real homes by address is planned: one home on Pro, up to five on Max.",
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
