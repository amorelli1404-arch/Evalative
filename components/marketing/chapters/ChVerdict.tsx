"use client";

// components/marketing/chapters/ChVerdict.tsx
//
// Chapter 03 "Get your verdict".
//
//   <section id="verdict" data-chapter="03" data-theme="ivory">
//     facade photo (Lake Nona, FL) behind the whole chapter
//     opener
//     InstantSampleReportPreview body: the four-part card in tabs, THE
//       NUMBER counting up once on the first view of the default tab
//
// The opener's primary action "Open the full sample report" opens
// SampleReportModal (a <button>, since the CTA has no href). The dialog
// returns focus to that button when it closes. onGetStarted ("Try the
// sample" in the body) scrolls back to the demo.

import { useState } from "react";
import InstantSampleReportPreview from "../InstantSampleReportPreview";
import ChapterFrame from "./ChapterFrame";
import ChapterBackdrop, { IllustrativeChip } from "./ChapterBackdrop";
import ChapterOpener from "./ChapterOpener";

export interface ChVerdictProps {
  onGetStarted: () => void;
}

export default function ChVerdict({ onGetStarted }: ChVerdictProps) {
  const [reportOpen, setReportOpen] = useState(false);
  return (
    <ChapterFrame id="verdict" backdrop={<ChapterBackdrop photos={["facade"]} />}>
      <ChapterOpener id="verdict" onCtaClick={() => setReportOpen(true)} ctaProps={{ "aria-haspopup": "dialog" }}>
        <IllustrativeChip />
      </ChapterOpener>
      <div className="photo-body">
        <InstantSampleReportPreview onGetStarted={onGetStarted} reportOpen={reportOpen} onReportOpenChange={setReportOpen} />
      </div>
    </ChapterFrame>
  );
}
