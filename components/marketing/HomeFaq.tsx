"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { REPORT_PRICE } from "../../lib/offers";
import { useSeen } from "./cards/useSeen";
import Question from "./closing/Question";
import { useFolds } from "./closing/useFolds";
import { WORKS_TODAY } from "./roadmapData";
import "./faq.css";

/**
 * components/marketing/HomeFaq.tsx
 *
 * The questions of chapter 07 "FAQ" (chapters/ChFaq.tsx supplies the section,
 * the h2 and the night around it): a list between hairlines, each
 * question a native <details> (closing/Question.tsx).
 *
 * Short and plain, in the same words as /faq (page/faq/questions.ts). What the
 * product can't do is said once, as a fact, and never as a promise.
 *
 * The first item, "What can I do here today?", renders WORKS_TODAY from
 * roadmapData.ts (never typed twice). Anchors: #works-today on the <details>,
 * plus the alias #roadmap just before it so old /#roadmap links still land
 * somewhere true. When the URL hash is either of them, or a link to either is
 * clicked, a script opens it.
 *
 * Motion: the list comes up once, when it is seen; answers open and shut
 * smoothly (useFolds). Reduced motion, the failsafe or no JS: still.
 */
const QA = [
  {
    q: "Can I use my own home?",
    a: "Yes. Type your price, loan, rent and costs into the dashboard, and it does the math for your home. Evalative doesn't look up addresses, so you stay in charge of the numbers.",
  },
  {
    q: "How accurate is it?",
    a: "The math is exact, and you can check every line. The answer is still an estimate: it's as good as the numbers you put in, such as the rent or how fast home prices rise. We haven't tested our answers against real home sales, so we don't quote an accuracy figure.",
  },
  {
    q: "Is this an appraisal?",
    a: "No. It's a second opinion to help you think a decision through. It isn't an appraisal, and it isn't financial, legal or tax advice. Check big decisions with a licensed professional.",
  },
  {
    q: "Does AI make up the numbers?",
    a: "No. Every answer comes from formulas you can see. There's no AI in it.",
  },
  {
    q: "What does it cost?",
    a: `Nothing today. You can open every dashboard for free, without an account. Pro is $9.99 a month and Max is $19.99 a month, but you can't be charged yet, and you'll see the full terms before you ever pay. Need just one report? It's ${REPORT_PRICE}, arranged by email. Real estate professionals get custom pricing.`,
  },
  {
    q: "How does Evalative make money?",
    a: "Our business is our plans and reports, not commissions or referral fees. We don't sell homes, loans or renovations.",
  },
];

const WORKS_TODAY_ID = "works-today";
const WORKS_TODAY_HASHES = new Set(["#works-today", "#roadmap"]);

export default function HomeFaq({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useSeen(rootRef, 0.2);
  useFolds(rootRef);

  // Open the first question for #works-today and the #roadmap alias: on
  // load, on hash changes, and on clicks of links to either (a click on a
  // link to the current hash fires no hashchange).
  useEffect(() => {
    const open = () => {
      const el = document.getElementById(WORKS_TODAY_ID);
      if (el instanceof HTMLDetailsElement && !el.open) el.open = true;
    };
    const fromHash = () => {
      if (WORKS_TODAY_HASHES.has(window.location.hash)) open();
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!target) return;
      const href = target.getAttribute("href") ?? "";
      const hash = href.slice(href.indexOf("#"));
      if (href.includes("#") && WORKS_TODAY_HASHES.has(hash)) open();
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return (
    <div ref={rootRef} className={`qa ${className}`}>
      {/* Alias for old /#roadmap links. Outside the <details> so it has a box to scroll to while closed. */}
      <span id="roadmap" aria-hidden="true" className="block h-0" />
      <ul>
        <Question id={WORKS_TODAY_ID} question="What can I do here today?">
          <ul className="today">
            {WORKS_TODAY.map((item) => (
              <li key={item.title}>
                <b>{item.title}</b>
                {item.body}
                <br />
                {/* Plain <a> on purpose: /tours must be a hard navigation, and the hash links stay on this page. */}
                <a href={item.href.replace(/^\/#/, "#")}>{item.linkLabel}</a>
              </li>
            ))}
          </ul>
        </Question>
        {QA.map((item) => (
          <Question key={item.q} question={item.q}>
            <p>{item.a}</p>
          </Question>
        ))}
      </ul>
      <Link href="/faq" className="text-link qa__more">
        More questions
      </Link>
    </div>
  );
}
