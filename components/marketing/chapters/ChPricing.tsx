"use client";

// components/marketing/chapters/ChPricing.tsx
//
// Chapter "One plan": a house on a lake at dusk, its windows lit.
//
//   ChapterFrame #pricing
//     lake-house photo behind the whole chapter
//     the name and the promise
//     PricingSection   the plan on one sheet of glass, with the chapter's two
//                      buttons; /pricing shows the same sheet
//     (the photo, clear, then it goes out)

import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import PricingSection from "../PricingSection";

export default function ChPricing() {
  return (
    <ChapterFrame id="pricing" backdrop={<ChapterBackdrop photo="lakeHouse" />}>
      <div className="plans-open">
        <div className="wrap">
          <ChapterIntro id="pricing" className="plans-intro" />
          <PricingSection />
        </div>
      </div>
    </ChapterFrame>
  );
}
