"use client";

// components/marketing/chapters/ChPricing.tsx
//
// Chapter 04 "Plans and pricing", and the questions one has before one starts.
//
//   ChapterFrame #pricing
//     a house on a lake at dusk, its windows lit, behind the plans
//       the name and the promise
//       PricingSection   one sheet of glass, three columns; what each plan
//                        includes is a press away (`brief`), and open on /pricing
//       (the photo, clear, then it goes out)
//       FoundingOffer    inner id "founding-list", only while the waitlist can
//                        store an email (roadmapData.ts WAITLIST_OPEN)
//     Questions          inner id "faq", at night
//
// The one gold button is the plan one can have today. "Compare the plans" on
// the waitlist scrolls back to the top.

import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import FoundingOffer from "../FoundingOffer";
import Questions from "../closing/Questions";
import { flyTo } from "../light/scroll";
import PricingSection from "../PricingSection";
import { WAITLIST_OPEN } from "../roadmapData";

function scrollToChapterTop() {
  const target = document.getElementById("pricing");
  if (target) void flyTo(target);
}

export default function ChPricing() {
  return (
    // chapter--photo without a backdrop prop: the photo belongs to the plans only.
    <ChapterFrame id="pricing" className="chapter--photo">
      <div className="plans-place">
        <ChapterBackdrop photo="lakeHouse" />
        <div className="plans-open">
          <div className="wrap">
            <ChapterIntro id="pricing" showCta={false} className="plans-intro" />
            <PricingSection brief />
          </div>
        </div>
        {WAITLIST_OPEN ? (
          <div className="plans-after">
            <div className="wrap">
              <FoundingOffer onSeePricing={scrollToChapterTop} />
            </div>
          </div>
        ) : null}
      </div>
      <Questions />
    </ChapterFrame>
  );
}
