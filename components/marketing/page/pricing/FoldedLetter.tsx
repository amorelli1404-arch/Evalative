"use client";

// components/marketing/page/pricing/FoldedLetter.tsx
//
// "Why we priced it this way": one letter, folded in thirds as it came out of
// the envelope, a reason on each third. It opens once when it is seen.

import { useRef } from "react";
import { useSeen } from "../../cards/useSeen";

const PRINCIPLES: { title: string; body: string }[] = [
  {
    title: "Independent by design",
    body:
      "We don't sell homes, loans or renovations, and we don't take commissions or referral fees. A clear, reasoned answer on a big property decision shouldn't depend on who you happen to know, so the plans are designed to be priced for an individual homeowner.",
  },
  {
    title: "Try it before you pay",
    body:
      "That's why the Free plan exists: an account with no card needed, so you can judge the method first. Today it runs on the sample demo; a limit of 3 evaluations a month is planned for when real market data launches. Paid plans aren't on sale yet, and their terms will be published before anyone is charged.",
  },
  {
    title: "Built to stay with you",
    body:
      "A single evaluation is a snapshot. Pro and Max are designed to stay with you as the market shifts, with monthly refreshes and a decision journal planned, so a verdict can be checked again before you act.",
  },
];

export default function FoldedLetter() {
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref, 0.3);
  return (
    <div className="page-wrap reasons">
      <div className="reasons__head" data-quiet="">
        <h2 id="thinking-title" className="solid page-h2">
          Why we priced it this way
        </h2>
      </div>
      <div ref={ref} className="letter">
        {PRINCIPLES.map((p) => (
          <div key={p.title} className="letter__third">
            <div className="letter__side">
              <h3>{p.title}</h3>
              <p>{p.body}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
