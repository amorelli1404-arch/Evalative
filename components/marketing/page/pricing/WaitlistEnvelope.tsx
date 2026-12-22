"use client";

// components/marketing/page/pricing/WaitlistEnvelope.tsx
//
// The founding list of the homepage (the deeds link to #founding-list). Here
// "Compare the plans" goes to the comparison itself.

import FoundingOffer from "../../FoundingOffer";
import { jumpTo } from "./JumpLink";

export default function WaitlistEnvelope() {
  return <FoundingOffer onSeePricing={() => jumpTo("compare", "compare-title")} />;
}
