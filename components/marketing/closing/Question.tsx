import type { ReactNode } from "react";

/**
 * components/marketing/closing/Question.tsx
 *
 * One question of a list (.qa in faq.css; the homepage's, below the plans, and /faq's):
 * a hairline, the question, a thin plus that turns to a minus.
 *
 * A native <details>, so it works without JavaScript, with every screen
 * reader and with find in page. useFolds makes it open and shut smoothly.
 */
export default function Question({
  question,
  id,
  answerId,
  hidden,
  children,
}: {
  question: ReactNode;
  /** Address of the whole item. */
  id?: string;
  /** Address of the answer: browsers open the item for a link to something inside it. */
  answerId?: string;
  hidden?: boolean;
  children: ReactNode;
}) {
  return (
    <li hidden={hidden}>
      {/* A link to an answer: the browser has opened it before React arrives. */}
      <details id={id} suppressHydrationWarning className="mk-faq qa__item">
        <summary>
          <span className="qa__question" data-find="">
            {question}
          </span>
          <span aria-hidden="true" className="qa__mark" />
        </summary>
        <div id={answerId} className="qa__answer">
          {children}
        </div>
      </details>
      <span aria-hidden="true" className="qa__end" />
    </li>
  );
}
