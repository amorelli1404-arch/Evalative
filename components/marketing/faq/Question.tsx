// components/marketing/faq/Question.tsx
//
// A question that opens on its answer: a native <details>, so it works without
// JavaScript and with the browser's own search.

import type { ReactNode } from "react";

export interface QuestionProps {
  question: string;
  /** The question's address (/faq#is-this-an-appraisal). */
  id?: string;
  children: ReactNode;
}

export default function Question({ question, id, children }: QuestionProps) {
  return (
    <details id={id} className="question">
      <summary>
        <span>{question}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </summary>
      <div className="question__answer">{children}</div>
    </details>
  );
}
