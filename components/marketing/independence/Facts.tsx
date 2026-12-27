"use client";

// components/marketing/independence/Facts.tsx
//
// Two figures at the start of "For your whole agency". They are facts about
// Evalative, not sample data: the plan is the whole price.
//
// Motion, once, when first seen: the lines are drawn and the figures rise out
// of theirs (independence.css). Reduced motion, the failsafe or no JS: there.

import { useRef } from "react";
import { useSeen } from "../cards/useSeen";

const FACTS = [
  { figure: "$0", label: "of your commission goes to us" },
  { figure: "$0", label: "in referral fees. You pay one monthly price" },
];

export default function Facts() {
  const ref = useRef<HTMLUListElement>(null);
  useSeen(ref);
  return (
    <ul ref={ref} aria-label="What we never take" className="facts needs-seen">
      {FACTS.map((f) => (
        <li key={f.label}>
          <span className="figure facts__figure">
            <span>{f.figure}</span>
          </span>{" "}
          <span className="facts__label">{f.label}</span>
        </li>
      ))}
    </ul>
  );
}
