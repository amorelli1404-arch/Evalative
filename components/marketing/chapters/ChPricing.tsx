"use client";

// components/marketing/chapters/ChPricing.tsx
//
// Chapter 06 "Plans and pricing" (build-spec §1, §6 WP-E). Late evening: the
// windows are lit.
//
//   ChapterFrame #pricing
//     lake-house photo behind the whole chapter
//     opener
//     PricingSection body: a street of three plots, a house and a deed on
//       each (prices never count), the Nearby Match rider under Max (D8)
//       and the payments note beside the prices.
//     FoundingOffer: the sealed envelope (inner id "founding-list"),
//       always the last thing in the chapter (the conversion point).
//
// Primary action: chapters.ts computes the label from
// NEXT_PUBLIC_WAITLIST_ENDPOINT (the same rule as roadmapData's
// WAITLIST_OPEN): "Join the founding list" only when the form can store an
// email, otherwise "See the founding list". It is a plain #founding-list
// link, so it works without JS. "Compare the plans" on the envelope scrolls
// back to the chapter top.

import { useRef } from "react";
import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterOpener from "./ChapterOpener";
import PricingSection from "../PricingSection";
import FoundingOffer from "../FoundingOffer";
import { useStaggerRise } from "../motion/StaggerRise";

function scrollToChapterTop() {
  const target = document.getElementById("pricing");
  if (!target) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

export default function ChPricing() {
  const bodyRef = useRef<HTMLDivElement>(null);
  // The payments note and the rider carry data-rise; the deeds have their own
  // entrance (pricing.css). PricingSection itself stays GSAP-free for /pricing.
  useStaggerRise(bodyRef);

  return (
    <ChapterFrame id="pricing" backdrop={<ChapterBackdrop photos={["lakeHouse"]} />}>
      <ChapterOpener id="pricing" />
      <div className="photo-body">
        {/* street-wrap: not a layer of its own, so the lots can lie under the storm (pricing.css).
            Bottom padding (not a margin on FoundingOffer): a margin would collapse out of the chapter. */}
        <div className="street-wrap mx-auto w-full max-w-[1200px] px-5 pb-[88px] pt-6 sm:px-8 md:pb-28 lg:px-12 xl:pb-36">
          <div ref={bodyRef}>
            <PricingSection variant="body" />
          </div>
          <FoundingOffer onSeePricing={scrollToChapterTop} className="mt-20 md:mt-28" />
        </div>
      </div>
    </ChapterFrame>
  );
}
