"use client";

// components/marketing/independence/Facts.tsx
//
// The statement in three figures. They are facts about Evalative, not sample
// data: "No commissions and no referral fees" (chapters.ts) and "We don't sell
// homes, loans or renovations" (ValueProps.tsx), counted.
//
// Motion, once, when first seen: the lines are drawn and the figures rise out
// of theirs (independence.css). Reduced motion, the failsafe or no JS: there.

import { useRef } from "react";
import { useSeen } from "../cards/useSeen";

const FACTS = [
  { figure: "$0", label: "in commissions" },
  { figure: "$0", label: "in referral fees" },
  { figure: "0", label: "homes, loans or renovations for sale" },
];

export default function Facts() {
  const ref = useRef<HTMLUListElement>(null);
  useSeen(ref);
  return (
    <ul ref={ref} className="facts needs-seen">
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
