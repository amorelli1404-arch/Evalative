"use client";

// components/marketing/page/pricing/FoundingList.tsx
//
// The founding list of the homepage (the links in the plans point to
// #founding-list). Here "Compare the plans" goes to the comparison itself.

import FoundingOffer from "../../FoundingOffer";
import { jumpTo } from "./JumpLink";

export default function FoundingList() {
  return <FoundingOffer onSeePricing={() => jumpTo("compare", "compare-title")} />;
}
