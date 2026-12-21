"use client";

// components/marketing/chapters/ChMethod.tsx
//
// Chapter 04 "How it works". White, over the aerial street-grid photo.
//
//   ChapterFrame #how-it-works
//     aerial photo behind the whole chapter
//     opener
//     Methodology body (the five-step timeline with a scrubbed vertical
//       RuleDraw, the planned data sources with "None of these is
//       connected yet").
//
// Primary action "See it on the sample home" (#demo): ChapterIntro prevents
// the default jump and calls onTrySample, which scrolls to the demo card
// and focuses it (HomePageContent). Without JS it is a plain #demo link.

import type { CSSProperties } from "react";
import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterOpener from "./ChapterOpener";
import Methodology from "../Methodology";

/** The street grid is the busiest photo on the page, so its body text gets a denser veil. */
const VEIL = { "--veil-body": 0.88 } as CSSProperties;

export default function ChMethod({ onTrySample }: { onTrySample: () => void }) {
  return (
    <ChapterFrame id="how-it-works" backdrop={<ChapterBackdrop photos={["aerial"]} />} style={VEIL}>
      <ChapterOpener id="how-it-works" onCtaClick={() => onTrySample()} />
      <div className="photo-body">
        <Methodology className="pb-[72px] pt-12 md:pb-24 lg:pt-16 xl:pb-32" />
      </div>
    </ChapterFrame>
  );
}
