"use client";

// components/marketing/chapters/ChMethod.tsx
//
// Chapter 04 "How it works". Night, over the lights of Los Angeles.
//
//   ChapterFrame #how-it-works
//     the city behind the whole chapter; it pulls back from a few streets
//       (03 ends on one house) to the whole basin
//     opener, with the first model of the body already standing in it
//     Methodology body (the five steps beside the model that is rebuilt for
//       each, the planned data sources with "None of these is connected
//       yet").
//
// Primary action "See it on the sample home" (#demo): ChapterIntro prevents
// the default jump and calls onTrySample, which scrolls to the demo card
// and focuses it (HomePageContent). Without JS it is a plain #demo link.

import type { CSSProperties } from "react";
import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterOpener from "./ChapterOpener";
import Methodology from "../Methodology";

/** The text lies on paper and wood here, so the city may show through a thinner veil. */
const VEIL = { "--veil-body": 0.7 } as CSSProperties;

const PULL_BACK = { from: 2.2, origin: "44% 62%", settle: "-20%" };

export default function ChMethod({ onTrySample }: { onTrySample: () => void }) {
  return (
    <ChapterFrame id="how-it-works" backdrop={<ChapterBackdrop photos={["city"]} zoom={PULL_BACK} />} style={VEIL}>
      <ChapterOpener id="how-it-works" onCtaClick={() => onTrySample()} />
      <div className="photo-body">
        <Methodology />
      </div>
    </ChapterFrame>
  );
}
