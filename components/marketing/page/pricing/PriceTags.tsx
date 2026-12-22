"use client";

// components/marketing/page/pricing/PriceTags.tsx
//
// What the visitor wants to be told before any price: four shop tags on
// strings, with a promise where the price would be. They swing out once when
// the page opens (pricing-page.css); without motion they hang still.

import { useRef } from "react";
import { useSeen } from "../../cards/useSeen";

const REASSURANCES = [
  "Nothing is charged today",
  "Paid plans aren't on sale yet",
  "Terms will be published before anyone is charged",
  "No commissions or referral fees",
];

export default function PriceTags() {
  const ref = useRef<HTMLUListElement>(null);
  useSeen(ref, 0.2);
  return (
    <ul ref={ref} className="tags">
      {REASSURANCES.map((item) => (
        <li key={item} className="tags__hang">
          <span className="tag">
            <span className="tag__card">{item}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
