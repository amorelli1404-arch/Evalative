"use client";

// components/marketing/chapters/ChMethod.tsx
//
// Chapter 06 "How it works". Night, over the lights of Los Angeles.
//
//   ChapterFrame #how-it-works
//     the city behind the whole chapter; it pulls back from a few streets
//       to the whole basin
//     Methodology: the opener with the three steps, and the chapter's action
//
// "Try it on the sample home" (#demo) calls onTrySample, which scrolls to
// the demo card and focuses it (HomePageContent).

import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import Methodology from "../Methodology";

const PULL_BACK = { from: 2.2, origin: "44% 62%", settle: "-20%" };

export default function ChMethod({ onTrySample }: { onTrySample: () => void }) {
  return (
    <ChapterFrame id="how-it-works" backdrop={<ChapterBackdrop photo="city" zoom={PULL_BACK} />}>
      <Methodology onTrySample={onTrySample} />
    </ChapterFrame>
  );
}
