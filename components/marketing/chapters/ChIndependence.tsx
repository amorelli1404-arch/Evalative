"use client";

// components/marketing/chapters/ChIndependence.tsx
//
// Chapter 05 "Independent by design". Ink, the second of the page's two dark
// chapters, over the dark farmhouse photo.
//
//   ChapterFrame #independence (ink, mk-focus-dark)
//     farmhouse photo behind the whole chapter, "No stake." in its sky
//     opener: a full screen, text bottom-left on the darkest part of the veil
//     ValueProps body: statement (LineReveal) + ledger (StaggerRise)
//     ComparisonMatrix (inner id "compare")
//
// Primary action "Compare plans" (#pricing): ChapterIntro prevents the
// default jump and calls onComparePlans (HomePageContent scrolls to 06).
// Without JS it is a plain #pricing link.

import BackdropWord from "./BackdropWord";
import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import ValueProps from "../ValueProps";
import ComparisonMatrix from "../ComparisonMatrix";

export default function ChIndependence({ onComparePlans }: { onComparePlans: () => void }) {
  return (
    <ChapterFrame
      id="independence"
      backdrop={
        <ChapterBackdrop photos={["independence"]}>
          <BackdropWord>No stake.</BackdropWord>
        </ChapterBackdrop>
      }
    >
      <div className="photo-open photo-open--low flex min-h-[100svh] items-end">
        <div className="mx-auto w-full max-w-[1200px] px-5 pb-16 pt-40 sm:px-8 lg:px-12 lg:pb-24">
          <ChapterIntro id="independence" onCtaClick={() => onComparePlans()} className="max-w-[640px]" />
        </div>
      </div>
      <div className="photo-body">
        <ValueProps className="pt-16 lg:pt-24" />
        <ComparisonMatrix className="pb-[72px] pt-20 md:pb-24 lg:pt-28 xl:pb-32" />
      </div>
    </ChapterFrame>
  );
}
