"use client";

// components/marketing/chapters/ChIndependence.tsx
//
// Chapter 06 "Independent by design" (build-spec §1, §6 WP-E). Ink, the
// second of the page's two dark chapters.
//
//   ChapterFrame #independence (ink, mk-focus-dark)
//     full opener: photo F (dark farmhouse) full-bleed in a 100svh box,
//       with the §5.4 scrims (inside ChapterPhoto) and the art-directed
//       portrait master on phones. The opener text sits bottom-left inside
//       the 1200px container, on the darkest part of the scrim (its box
//       stays within the left 7/12, where the 90deg scrim is 82% -> 62%).
//       Parallax on the photo (06's one scrubbed layer).
//     ValueProps body: statement (LineReveal) + ledger (StaggerRise).
//     ComparisonMatrix (inner id "compare"), re-skinned for ink.
//
// Primary action "Compare plans" (#pricing): ChapterIntro prevents the
// default jump and calls onComparePlans (HomePageContent scrolls to 07).
// Without JS it is a plain #pricing link.
//
// Contrast: the promise line uses onDark on the photo (ChapterIntro
// overPhoto), because the §5.4 scrim rule guarantees 4.5:1 only for onDark
// (#F7F5EF needs a background luminance <= 0.16; tested by Playwright T9).

import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import ChapterPhoto from "./ChapterPhoto";
import ValueProps from "../ValueProps";
import ComparisonMatrix from "../ComparisonMatrix";

export default function ChIndependence({ onComparePlans }: { onComparePlans: () => void }) {
  return (
    <ChapterFrame id="independence">
      <div className="relative flex min-h-[100svh] items-end">
        <ChapterPhoto photo="independence" variant="full">
          {/* Extra shade on the left from 1024px, so the muted "of 08" (onDarkMuted) also clears 4.5:1
              where the photo's lighter sheds sit behind it on short laptop screens. It only darkens. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden lg:block"
            style={{ background: "linear-gradient(90deg, rgba(14,14,14,.45) 0%, rgba(14,14,14,.35) 40%, rgba(14,14,14,0) 65%)" }}
          />
          {/* Blend the photo's foot into the solid ink below (only darkens, so contrast can only improve). */}
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-28" style={{ background: "linear-gradient(180deg, rgba(26,26,26,0) 0%, #1A1A1A 100%)" }} />
        </ChapterPhoto>
        <div className="relative z-[1] mx-auto w-full max-w-[1200px] px-5 pb-16 pt-40 sm:px-8 lg:px-12 lg:pb-24">
          <ChapterIntro id="independence" onCtaClick={() => onComparePlans()} className="max-w-[640px]" />
        </div>
      </div>
      <ValueProps className="pt-16 lg:pt-24" />
      <ComparisonMatrix className="pb-[72px] pt-20 md:pb-24 lg:pt-28 xl:pb-32" />
    </ChapterFrame>
  );
}
