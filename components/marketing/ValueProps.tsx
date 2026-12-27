"use client";

import { useRef } from "react";
import { useStaggerRise } from "./motion/StaggerRise";
import "./independence.css";

/**
 * components/marketing/ValueProps.tsx
 *
 * What stands below the opening screen of chapter 01 "About Evalative": what
 * Evalative is for and who it is for, in one heading and one short paragraph.
 * The steps (independence/Steps.tsx) and why to trust an answer
 * (independence/Trust.tsx) follow.
 *
 * Independence is stated as a fact about Evalative, never as a criticism
 * of agents, lenders or contractors, and in words that stay true under a
 * disclosed future partnership: no "only way we get paid", no promise
 * about future prices (those live in Pricing).
 *
 * Deliberately left out until the founder confirms them: the
 * "Your details are: Not sold" group and the "if we ever partner" footer.
 *
 * That no commission and no referral fee is paid stands in the three figures at
 * the chapter's start (independence/Facts.tsx), and not again here.
 */
export default function ValueProps() {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);

  return (
    <div ref={rootRef}>
      <div data-rise="" className="ind-head">
        <h3 className="title">
          <span>Many websites give you a price.</span> <span>Evalative helps you choose.</span>
        </h3>
        <p className="lede">
          <span>It&apos;s for anyone in the United States who owns a home, or is thinking of buying one.</span>{" "}
          <span>Use it to compare your choices before you call an agent, a lender or a contractor.</span>
        </p>
      </div>
    </div>
  );
}
