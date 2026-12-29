"use client";

// components/marketing/chapters/ChMethod.tsx
//
// Chapter "Our purpose". Night, over the lights of Los Angeles.
//
//   ChapterFrame #our-purpose
//     the city behind the whole chapter; it pulls back from a few streets
//       to the whole basin
//     Methodology: the purpose, the three questions with their answers, and
//       the link to how it works

import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import Methodology from "../Methodology";

const PULL_BACK = { from: 2.2, origin: "44% 62%", settle: "-20%" };

export default function ChMethod() {
  return (
    <ChapterFrame id="our-purpose" backdrop={<ChapterBackdrop photo="city" zoom={PULL_BACK} />}>
      <Methodology />
    </ChapterFrame>
  );
}
