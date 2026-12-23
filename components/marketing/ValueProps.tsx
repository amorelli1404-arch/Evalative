"use client";

import { useRef } from "react";
import { useStaggerRise } from "./motion/StaggerRise";
import "./independence.css";

/**
 * components/marketing/ValueProps.tsx
 *
 * What stands below the opening screen of chapter 01 "About Evalative": what
 * Evalative is for, in one heading and one short paragraph, and what holds for
 * every answer, in one row.
 *
 * Independence is stated as a fact about Evalative, never as a criticism
 * of agents, lenders or contractors, and in words that stay true under a
 * disclosed future partnership: no "only way we get paid", no promise
 * about future prices (those live in Pricing).
 *
 * Deliberately left out until the founder confirms them: the
 * "Your details are: Not sold" group and the "if we ever partner" footer.
 * The dashboards mark every figure one has not changed as a starting value;
 * that is what the last point says.
 *
 * That no commission and no referral fee is paid stands in the three figures at
 * the chapter's start (independence/Facts.tsx), and not again here.
 */

const POINTS = ["Worked out by formulas, not by AI", "The math is shown with every answer", "You see which numbers are yours"];

export default function ValueProps() {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);

  return (
    <div ref={rootRef}>
      <div data-rise="" className="ind-head">
        <h3 className="title">
          <span>Most tools price the house.</span> <span>Evalative weighs the decision.</span>
        </h3>
        <p className="lede">
          <span>It&apos;s the second opinion you get before you call an agent, a lender or a contractor.</span>{" "}
          <span>We don&apos;t sell homes, loans or renovations.</span>
        </p>
      </div>
      <ul data-rise="" aria-label="Our answers" className="points">
        {POINTS.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </div>
  );
}
