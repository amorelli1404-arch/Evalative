import type { ReactNode } from "react";
import "../faq.css";

/**
 * components/marketing/closing/Fold.tsx
 *
 * One thing that is a press away, outside a list of questions: what a plan
 * includes, a term, the comparison. The same native <details> and the same thin
 * plus as Question.tsx, so it works without JavaScript, with every screen
 * reader and with find in page, and is open on paper (faq.css .fold).
 * useFolds makes it open and shut smoothly, useLinkedFold opens it for a link.
 */
export default function Fold({
  label,
  id,
  className = "",
  children,
}: {
  label: ReactNode;
  /** Address of the whole fold. */
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    // A link to it: a script may have opened it before React arrives.
    <details id={id} suppressHydrationWarning className={`mk-faq fold ${className}`}>
      <summary>
        <span className="fold__label">{label}</span>
        <span aria-hidden="true" className="qa__mark" />
      </summary>
      <div className="fold__inside">{children}</div>
    </details>
  );
}
