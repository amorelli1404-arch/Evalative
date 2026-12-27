"use client";

import { useRef } from "react";
import Link from "next/link";
import { AskLink } from "../assistant/AskButton";
import { useSeen } from "./cards/useSeen";
import Question from "./closing/Question";
import { useFolds } from "./closing/useFolds";
import { useLinkedFold } from "./closing/useLinkedFold";
import { HOME_QUESTIONS } from "./page/faq/homeQuestions";
import { WORKS_TODAY } from "./roadmapData";
import "./faq.css";

/**
 * components/marketing/HomeFaq.tsx
 *
 * The questions below the plans of chapter 04 (closing/Questions.tsx supplies the
 * section, the h2 and the night around it): a list between hairlines, each
 * question a native <details> (closing/Question.tsx).
 *
 * Short and plain, in the same words as /faq (page/faq/questions.ts), which has
 * more of them. What the chapters above have said already (who pays us, no AI)
 * is one sentence inside an answer here. What the product can't do is said once,
 * as a fact, and never as a promise.
 *
 * The first item, "What can I do here today?", renders WORKS_TODAY from
 * roadmapData.ts (never typed twice). Anchors: #works-today on the <details>,
 * plus the alias #roadmap just before it so old /#roadmap links still land
 * somewhere true. A link to either opens it (closing/useLinkedFold.ts).
 *
 * Motion: the list comes up once, when it is seen; answers open and shut
 * smoothly (useFolds). Reduced motion, the failsafe or no JS: still.
 */
const QA = Object.values(HOME_QUESTIONS);

/** The first question's address, and its older one. */
const FIRST = ["works-today", "roadmap"];

export default function HomeFaq({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useSeen(rootRef, 0.2);
  useFolds(rootRef);
  useLinkedFold(FIRST);

  return (
    <div ref={rootRef} className={`qa ${className}`}>
      {/* Alias for old /#roadmap links. Outside the <details> so it has a box to scroll to while closed. */}
      <span id="roadmap" aria-hidden="true" className="block h-0" />
      <ul>
        <Question id={FIRST[0]} question="What can I do here today?">
          <ul className="today">
            {WORKS_TODAY.map((item) => (
              <li key={item.title}>
                <b>{item.title}</b>
                {item.body}
                <br />
                {/* Plain <a> on purpose: the hash links stay on this page. */}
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
      <p className="qa__more">
        <Link href="/faq" className="text-link">
          More questions
        </Link>
        <AskLink className="text-link" />
      </p>
    </div>
  );
}
