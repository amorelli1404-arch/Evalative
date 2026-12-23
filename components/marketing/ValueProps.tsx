"use client";

import { useRef } from "react";
import { useStaggerRise } from "./motion/StaggerRise";
import "./independence.css";

/**
 * components/marketing/ValueProps.tsx
 *
 * The close of chapter 01 "About Evalative": what having no stake means
 * for the verdict and for the numbers, as plain lines of type.
 *
 * Independence is stated as a fact about Evalative, never as a criticism
 * of agents, lenders or contractors, and in words that stay true under a
 * disclosed future partnership: no "only way we get paid", no promise
 * about future prices (those live in Pricing).
 *
 * Deliberately left out until the founder confirms them: the
 * "Your details are: Not sold" group and the "if we ever partner" footer.
 * The sample dashboards leave a result out when a figure it needs is missing;
 * that is what the last line says.
 *
 * The group reads on from its heading: "Our answers are | Worked
 * out by formulas, not by AI". The lines keep the columns of the table above them. That no
 * commission and no referral fee is paid stands in the three figures at the
 * chapter's start (independence/Facts.tsx) and in the table, and not again here.
 */

const GROUPS: { label: string; lines: string[] }[] = [
  {
    label: "Our answers are",
    lines: ["Worked out by formulas, not by AI", "Shown with the math behind them", "Left out when a figure we need is missing"],
  },
];

export default function ValueProps({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);

  return (
    <div ref={rootRef} className={`means ${className}`}>
      <div data-rise="" className="ind-head">
        <h3 className="title">So we have no reason to steer you.</h3>
        <p className="lede">
          We don&apos;t sell homes, loans or renovations, and a verdict never comes with a salesperson. Agents, lenders and
          contractors do valuable work. Evalative is the second opinion you get before you call them.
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
