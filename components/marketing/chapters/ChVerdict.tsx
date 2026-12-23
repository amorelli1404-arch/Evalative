"use client";

// components/marketing/chapters/ChVerdict.tsx
//
// Chapter 04 "See a sample verdict".
//
//   <section id="verdict" data-chapter="04" data-hour="blue">
//     a dining room above Malibu at dusk, behind the whole chapter
//     opener: the photo has the screen, the words stand low on the left
//     InstantSampleReportPreview: one large sheet of glass over the photo,
//       with the verdict typeset on it and the chapter's action at its foot
//
// Look and veils: ../verdict/verdict.css.

import InstantSampleReportPreview from "../InstantSampleReportPreview";
import ChapterFrame from "./ChapterFrame";
import ChapterBackdrop from "./ChapterBackdrop";
import ChapterIntro from "./ChapterIntro";
import "../verdict/verdict.css";

export interface ChVerdictProps {
  onGetStarted: () => void;
}

export default function ChVerdict({ onGetStarted }: ChVerdictProps) {
  return (
    <ChapterFrame id="verdict" backdrop={<ChapterBackdrop photo="living" />}>
      <div className="verdict-view">
        <div className="wrap verdict-view__open">
          {/* Its button is at the foot of the sheet. */}
          <ChapterIntro id="verdict" showCta={false} />
        </div>
        <div className="wrap">
          <InstantSampleReportPreview onGetStarted={onGetStarted} />
        </div>
      </div>
    </ChapterFrame>
  );
}
