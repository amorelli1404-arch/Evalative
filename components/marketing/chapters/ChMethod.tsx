"use client";

// components/marketing/chapters/ChMethod.tsx
//
// Chapter "Price a listing". Night, over the lights of Los Angeles.
//
//   ChapterFrame #how-it-works
//     the city behind the whole chapter; it pulls back from a few streets
//       to the whole basin
//     Methodology: the opener with the three steps, and the button to the
//       sample dashboard

import ChapterBackdrop from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import Methodology from "../Methodology";

const PULL_BACK = { from: 2.2, origin: "44% 62%", settle: "-20%" };

export default function ChMethod() {
  return (
    <ChapterFrame id="how-it-works" backdrop={<ChapterBackdrop photo="city" zoom={PULL_BACK} />}>
      <Methodology />
    </ChapterFrame>
  );
}
