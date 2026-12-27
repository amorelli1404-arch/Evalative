"use client";

import { useRef } from "react";
import Link from "next/link";
import { useSeen } from "./cards/useSeen";
import Question from "./closing/Question";
import { useFolds } from "./closing/useFolds";
import { HOME_QUESTIONS } from "./page/faq/homeQuestions";
import "./faq.css";

/**
 * components/marketing/HomeFaq.tsx
 *
 * The questions of the homepage's last chapter (chapters/ChFaq.tsx supplies the
 * section, the h2 and the night around it): a list between hairlines, each
 * question a native <details> (closing/Question.tsx). Short and plain, in the
 * same words as /faq (page/faq/questions.ts), which has more of them.
 *
 * Motion: the list comes up once, when it is seen; answers open and shut
 * smoothly (useFolds). Reduced motion, the failsafe or no JS: still.
 */
const QA = Object.values(HOME_QUESTIONS);

/** Addresses the chapter had before: links to them still land here. */
const OLDER_NAMES = ["works-today", "roadmap"];

export default function HomeFaq({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useSeen(rootRef, 0.2);
  useFolds(rootRef);

  return (
    <div ref={rootRef} className={`qa ${className}`}>
      {OLDER_NAMES.map((name) => (
        <span key={name} id={name} aria-hidden="true" className="block h-0" />
      ))}
      <ul>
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
