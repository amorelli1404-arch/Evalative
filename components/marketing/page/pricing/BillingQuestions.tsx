"use client";

// components/marketing/page/pricing/BillingQuestions.tsx
//
// The billing questions from the FAQ page, kept short here, on one long bill
// that comes out of a slot (pricing-page.css). Native <details>, so they work
// without JavaScript and with find in page; the first is open. An opened
// question feeds out more paper: the layout changes once, what stands below
// slides to its new place, only transforms move.

import Link from "next/link";
import { useRef, type MouseEvent } from "react";
import { useSeen } from "../../cards/useSeen";
import { motionAllowed } from "../../motion/gsap";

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

const SLIDE = { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)", id: "slide" } as const;

export default function BillingQuestions() {
  const billRef = useRef<HTMLDivElement>(null);
  useSeen(billRef, 0.2);

  /** Runs before the browser opens or closes the question that was pressed. */
  const slide = (e: MouseEvent<HTMLDivElement>) => {
    if (!motionAllowed() || !(e.target instanceof Element && e.target.closest("summary"))) return;
    // In the order of the page: the questions, the torn end, the last invitation.
    const parts = Array.from(e.currentTarget.closest(".chapter")?.querySelectorAll<HTMLElement>("[data-slide]") ?? []);
    const top = (el: HTMLElement) => el.getBoundingClientRect().top;
    const from = parts.map(top);
    requestAnimationFrame(() => {
      // Take over from a slide that is still under way.
      parts.forEach((el) => el.getAnimations({ subtree: true }).forEach((a) => a.id === "slide" && a.cancel()));
      const gaps = parts.map(top).map((to, i) => from[i] - to);
      parts.forEach((el, i) => {
        if (Math.abs(gaps[i]) > 0.5) el.animate([{ transform: `translateY(${gaps[i]}px)` }, { transform: "none" }], SLIDE);
        // A closed question is short at once: its paper fills the gap until the next one is back.
        const bare = (gaps[i + 1] ?? 0) - gaps[i];
        if (bare < 0.5 || !(el instanceof HTMLDetailsElement)) return;
        el.style.setProperty("--sheet", `${bare}px`);
        el.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], { ...SLIDE, pseudoElement: "::after" });
      });
    });
  };

  return (
    <section aria-labelledby="billing-title" className="page-wrap billing">
      <div className="billing__head" data-quiet="">
        <h2 id="billing-title" className="solid page-h2">
          Billing questions, answered
        </h2>
        <p>
          More questions about the plans?{" "}
          <Link href="/faq">Read the full FAQ</Link>
        </p>
      </div>
      <div ref={billRef} className="bill">
        <span aria-hidden="true" className="bill__slot" />
        <div className="bill__feed">
          <div onClick={slide} className="bill__paper">
            {BILLING_FAQ.map((item, i) => (
              <details key={item.question} open={i === 0} className="mk-faq question" data-slide="">
                <summary>
                  <h3>{item.question}</h3>
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="question__mark" shapeRendering="crispEdges">
                    <path d="M0 8h20v4H0z" />
                    <path d="M8 0h4v20H8z" />
                  </svg>
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
            <span aria-hidden="true" className="bill__end" data-slide="" />
          </div>
        </div>
      </div>
    </section>
  );
}
