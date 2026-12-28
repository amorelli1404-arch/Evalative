"use client";

// components/marketing/page/pricing/PlanQuestions.tsx
//
// A few questions about the plan, in the words of /faq (page/faq/questions.ts;
// the page picks them). Native <details>, so they work without JavaScript and
// with find in page; the first is open.

import Link from "next/link";
import type { Question } from "../faq/questions";
import LineReveal from "../../motion/LineReveal";
import { toggleSmoothly } from "./accordion";

export default function PlanQuestions({ questions }: { questions: readonly Question[] }) {
  return (
    <section aria-labelledby="plan-questions-title" className="wrap pricing-ask">
      <div className="pricing-ask__head">
        <h2 id="plan-questions-title" className="title">
          <LineReveal text="Questions about the plan" />
        </h2>
        <p>
          Looking for something else?{" "}
          <Link href="/faq" className="text-link">
            Read all the questions
          </Link>
        </p>
      </div>
      <div className="pricing-ask__list">
        {questions.map((item, i) => (
          <details key={item.id} open={i === 0}>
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
