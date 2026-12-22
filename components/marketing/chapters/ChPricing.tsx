"use client";

// components/marketing/chapters/ChPricing.tsx
//
// Chapter 06 "Plans and pricing": a house on a lake at dusk, its windows lit.
//
//   ChapterFrame #pricing
//     lake-house photo behind the whole chapter
//     the name and the promise
//     PricingSection   one sheet of glass, three columns
//     (the photo, clear)
//     NearbyMatchFeature
//     FoundingOffer    inner id "founding-list", always the last thing in the
//                      chapter (the conversion point)
//
// The chapter's own action (chapters.ts: "Join the founding list" only when
// the form can store an email, otherwise "See the founding list") stands at
// the foot of the sheet, so the one gold button is the plan one can have
// today. "Compare the plans" on the founding list scrolls back to the top.

import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import FoundingOffer from "../FoundingOffer";
import NearbyMatchFeature from "../NearbyMatchFeature";
import PricingSection from "../PricingSection";

function scrollToChapterTop() {
  const target = document.getElementById("pricing");
  if (!target) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

export default function ChPricing() {
  return (
    <ChapterFrame id="pricing" backdrop={<ChapterBackdrop photo="lakeHouse" />}>
      <div className="plans-open">
        <div className="wrap">
          <ChapterIntro id="pricing" showCta={false} className="plans-intro" />
          <PricingSection />
        </div>
      </div>
      <div className="plans-after">
        <div className="wrap">
          <NearbyMatchFeature />
          <FoundingOffer onSeePricing={scrollToChapterTop} />
        </div>
      </div>
    </ChapterFrame>
  );
}
