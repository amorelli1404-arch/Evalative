"use client";

import { useRef } from "react";
import { useSeen } from "./cards/useSeen";
import LineReveal from "./motion/LineReveal";
import { useStaggerRise } from "./motion/StaggerRise";
import HouseSlot from "./voxels/HouseSlot";
import "./independence.css";

/**
 * components/marketing/ValueProps.tsx
 *
 * The statement and the ledger of chapter 05 "Independent by design". The
 * chapter wrapper (chapters/ChIndependence.tsx) supplies the section, the
 * photo with the opener and, after this, the comparison.
 *
 * Independence is stated as a fact about Evalative, never as a criticism
 * of agents, lenders or contractors, and in words that stay true under a
 * disclosed future partnership: no "only way we get paid", no promise
 * about future prices (those live in Pricing).
 *
 * Deliberately left out until the founder confirms them: the
 * "Your details are: Not sold" group and the "if we ever partner" footer.
 * The "not enough data" refusal is not built in the engine yet, so its row
 * is worded as design intent, not as something that happens today.
 *
 * The two sentences weigh the same: one over each pan of the scales, which
 * stay level between a home and a heap of coins. In front of them lies the
 * ledger, open at two pages.
 *
 * Motion: the statement rises line by line (LineReveal: an sr-only copy is
 * read, only an aria-hidden copy is moved); the ledger opens once, when first
 * seen. Reduced motion, the failsafe or no JS: final state.
 */

const LEDGER: { label: string; rows: string[] }[] = [
  {
    label: "Your verdict is",
    rows: ["Not paid for by a commission", "Not paid for by a referral fee", "Not a lead form for anyone else"],
  },
  {
    label: "Our numbers are",
    rows: ["Made by formulas, not by AI", "Shown with a confidence score", "Designed to be withheld when the data is too thin"],
  },
];

/** Ticked by hand, so no two are the same. The row's text carries the meaning. */
const TICKS = [
  "M3 15.5c2 1.5 4 4 5.5 7C12 15 17 8 25 3",
  "M4 14c2 2 3.5 4.5 4.5 7.5C12.5 14 18.5 7.5 26 4.5",
  "M3 13.5c2.5 1.5 4.5 4.5 6 8C13 13 17.5 6.5 24 2.5",
];

function Tick({ n }: { n: number }) {
  return (
    <svg className="ledger__tick" viewBox="0 0 28 26" aria-hidden="true" focusable="false">
      <path d={TICKS[n % TICKS.length]} />
    </svg>
  );
}

export default function ValueProps({ className = "" }: { className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  useStaggerRise(rootRef);
  useSeen(bookRef);

  return (
    <div ref={rootRef} className={`stake ${className}`}>
      <h3 id="independence-statement" className="stake__words" data-quiet="">
        <LineReveal text="Evalative has no stake in what you decide." />{" "}
        <LineReveal text="So the answer has no one else to please." />
      </h3>
      <p data-rise="" className="stake__more" data-quiet="">
        <span>We don&apos;t sell homes, loans or renovations.</span>{" "}
        <span>
          Agents, lenders and contractors do valuable work; Evalative is the second opinion you check before you call them.
        </span>
      </p>

      <HouseSlot house="scales" hour="night" yaw={0.19} className="stake__scales" />

      <div ref={bookRef} className="ledger needs-seen">
        <div className="ledger__book" data-tilt="1.5">
          {LEDGER.map((group, g) => {
            const headingId = `independence-ledger-${g}`;
            return (
              <div key={group.label} className="ledger__page">
                <h4 id={headingId}>{group.label}</h4>
                <ul aria-labelledby={headingId}>
                  {group.rows.map((row, i) => (
                    <li key={row}>
                      <Tick n={i + g} />
                      <span>{row}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
