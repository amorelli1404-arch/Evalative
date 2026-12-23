"use client";

// components/marketing/page/pricing/FoundingList.tsx
//
// The waitlist of the homepage (the links in the plans point to
// #founding-list). Here "Compare the plans" goes to the comparison itself.

import FoundingOffer from "../../FoundingOffer";
import { flyTo } from "../../light/scroll";

/** Flies to the comparison and hands it the focus; false leaves the jump to the browser. */
function toComparison() {
  const place = document.getElementById("compare");
  if (!place) return false;
  void flyTo(place).then(() => document.getElementById("compare-title")?.focus({ preventScroll: true }));
  return true;
}

export default function FoundingList() {
  return <FoundingOffer onSeePricing={toComparison} />;
}
