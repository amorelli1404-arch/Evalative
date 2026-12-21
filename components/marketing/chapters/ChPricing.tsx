"use client";

// components/marketing/chapters/ChPricing.tsx
//
// Chapter 07 "Plans and pricing" (build-spec §1, §6 WP-E). Ivory.
//
//   ChapterFrame #pricing
//     split opener: ChapterIntro (columns 1-5; tag "Not on sale yet") + the
//       lake-room photo (G, columns 6-12 at 4:3, bleeding right; 16:9 on
//       top on mobile), with reveal and parallax.
//     PricingSection body: old headline as h3, the three plan cards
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
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import ChapterPhoto from "./ChapterPhoto";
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
    <ChapterFrame id="pricing">
      {/* Bottom padding (not a margin on FoundingOffer): a margin would collapse out of the chapter. */}
      <div className="mx-auto w-full max-w-[1200px] px-5 pb-[72px] sm:px-8 md:pb-24 lg:px-12 xl:pb-32">
        <div className="grid items-center gap-y-10 pb-16 lg:min-h-[88svh] lg:grid-cols-12 lg:gap-x-12 lg:py-24">
          <ChapterIntro id="pricing" className="lg:col-span-5 lg:col-start-1 lg:row-start-1" />
          {/* Decorative photo (alt ""): visually first on mobile, right-hand bleed on desktop. */}
          <div className="order-first -mx-5 sm:-mx-8 lg:order-none lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:ml-0 lg:mr-[calc(-48px_-_max(0px,(100vw_-_1200px)/2))]">
            <ChapterPhoto photo="lakeRoom" variant="split" />
          </div>
        </div>

        <div ref={bodyRef} className="pt-4 lg:pt-8">
          <PricingSection variant="body" />
        </div>

        <FoundingOffer onSeePricing={scrollToChapterTop} className="mt-16 md:mt-20" />
      </div>
    </ChapterFrame>
  );
}
