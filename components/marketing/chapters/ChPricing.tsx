"use client";

// components/marketing/chapters/ChPricing.tsx
//
// Chapter 06 "Plans and pricing" (build-spec §1, §6 WP-E). Ivory.
//
//   ChapterFrame #pricing
//     lake-room photo behind the whole chapter
//     opener
//     PricingSection body: the three plan cards
//       (StaggerRise; prices never count), the compact Nearby Match card
//       under Max (D8) and the payments footnote.
//     FoundingOffer: the goldSoft closing panel (inner id "founding-list"),
//       always the last thing in the chapter (the conversion point).
//
// Primary action: chapters.ts computes the label from
// NEXT_PUBLIC_WAITLIST_ENDPOINT (the same rule as roadmapData's
// WAITLIST_OPEN): "Join the founding list" only when the form can store an
// email, otherwise "See the founding list". It is a plain #founding-list
// link, so it works without JS. "Compare the plans" in the panel scrolls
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
  // The plan cards and the Nearby card carry data-rise (PricingSection "body"
  // variant); PricingSection itself stays GSAP-free for /pricing.
  useStaggerRise(bodyRef);

  return (
    <ChapterFrame id="pricing" backdrop={<ChapterBackdrop photos={["lakeRoom"]} />}>
      <ChapterOpener id="pricing" />
      {/* Bottom padding (not a margin on FoundingOffer): a margin would collapse out of the chapter. */}
      <div className="photo-body">
        <div className="mx-auto w-full max-w-[1200px] px-5 pb-[72px] pt-12 sm:px-8 md:pb-24 lg:px-12 lg:pt-16 xl:pb-32">
          <div ref={bodyRef}>
            <PricingSection variant="body" />
          </div>
          <FoundingOffer onSeePricing={scrollToChapterTop} className="mt-16 md:mt-20" />
        </div>
      </div>
    </ChapterFrame>
  );
}
