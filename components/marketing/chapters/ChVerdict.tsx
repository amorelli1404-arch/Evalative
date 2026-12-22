"use client";

// components/marketing/chapters/ChVerdict.tsx
//
// Chapter 03 "Get your verdict".
//
//   <section id="verdict" data-chapter="03" data-hour="blue">
//     shingle house at dusk behind the whole chapter
//     opener, with a house of cubes on its lawn
//     InstantSampleReportPreview body: the four-part card on a paper sheet
//       with index tabs, and the adding-machine tape beside it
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
import HouseSlot from "../voxels/HouseSlot";

export interface ChVerdictProps {
  onGetStarted: () => void;
}

export default function ChVerdict({ onGetStarted }: ChVerdictProps) {
  const [reportOpen, setReportOpen] = useState(false);
  return (
    <ChapterFrame id="verdict" backdrop={<ChapterBackdrop photos={["facade"]} />}>
      <ChapterOpener id="verdict" onCtaClick={() => setReportOpen(true)} ctaProps={{ "aria-haspopup": "dialog" }}>
        <IllustrativeChip />
        <HouseSlot house="farmhouse" hour="dusk" yaw={0.12} className="verdict-house" />
      </ChapterOpener>
      <div className="photo-body">
        <InstantSampleReportPreview onGetStarted={onGetStarted} reportOpen={reportOpen} onReportOpenChange={setReportOpen} />
      </div>
    </ChapterFrame>
  );
}
