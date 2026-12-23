"use client";

import { useRef } from "react";
import { useStaggerRise } from "./motion/StaggerRise";
import "./independence.css";

/**
 * components/marketing/ValueProps.tsx
 *
 * The close of chapter 01 "Independent by design": what having no stake means
 * for the verdict and for the numbers, as plain lines of type.
 *
 * Independence is stated as a fact about Evalative, never as a criticism
 * of agents, lenders or contractors, and in words that stay true under a
 * disclosed future partnership: no "only way we get paid", no promise
 * about future prices (those live in Pricing).
 *
 * Deliberately left out until the founder confirms them: the
 * "Your details are: Not sold" group and the "if we ever partner" footer.
 * The "not enough data" refusal is not built in the engine yet, so its line
 * is worded as design intent, not as something that happens today.
 *
 * The group reads on from its heading: "Our numbers are | Made by formulas,
 * not by AI". The lines keep the columns of the table above them. That no
 * commission and no referral fee is paid stands in the three figures at the
 * chapter's start (independence/Facts.tsx) and in the table, and not again here.
 */

const GROUPS: { label: string; lines: string[] }[] = [
  {
    label: "Our numbers are",
    lines: ["Made by formulas, not by AI", "Shown with a confidence score", "Designed to be withheld when the data is too thin"],
  },
];

export default function ValueProps({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);

  return (
    <div ref={rootRef} className={`means ${className}`}>
      <div data-rise="" className="ind-head">
        <h3 className="title">So the answer has no one else to please.</h3>
        <p className="lede">
          We don&apos;t sell homes, loans or renovations, and a verdict is not a lead form for anyone else. Agents, lenders and
          contractors do valuable work; Evalative is the second opinion you check before you call them.
        </p>
      </div>

      {GROUPS.map((group, g) => {
        const headingId = `independence-means-${g}`;
        return (
          <div key={group.label} className="means__group">
            <h4 id={headingId} data-rise="">
              {group.label}
            </h4>
            <ul aria-labelledby={headingId}>
              {group.lines.map((line) => (
                <li key={line} data-rise="">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
