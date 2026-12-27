"use client";

// components/marketing/independence/Trust.tsx
//
// The last part of chapter 01: why one can trust an answer (it can be checked),
// what an answer is and isn't, the comparison in a fold, and the way to /about.
//
// The dashboards mark every figure one has not changed as a starting value;
// that is what the last point says.

import Link from "next/link";
import { useRef } from "react";
import ComparisonMatrix from "../ComparisonMatrix";
import { useStaggerRise } from "../motion/StaggerRise";

const POINTS = ["Worked out by formulas, not by AI", "The math is shown with every answer", "Example numbers are clearly marked"];

export default function Trust() {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);
  return (
    <div className="trust">
      <div ref={rootRef}>
        <div data-rise="" className="ind-head">
          <h3 className="title">
            <span>Why trust the answer?</span> <span>You can check it yourself.</span>
          </h3>
          <p className="lede">
            <span>An answer is an estimate, as good as the numbers you put in.</span> <span>It isn&apos;t an appraisal or financial advice.</span>
          </p>
        </div>
        <ul data-rise="" aria-label="Our answers" className="points">
          {POINTS.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </div>
      <ComparisonMatrix />
      <Link href="/about" className="text-link trust__more">
        More about Evalative
      </Link>
    </div>
  );
}
