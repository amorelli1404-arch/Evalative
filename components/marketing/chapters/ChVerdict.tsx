"use client";

// components/marketing/chapters/ChVerdict.tsx
//
// Chapter 04 "Get your verdict" (build-spec §1, §1.1 layout "split", §6.1;
// numbering per the OWNER FINAL DECISIONS).
//
//   <section id="verdict" data-chapter="04" data-theme="ivory">
//     split opener: facade photo (C-ru, Lake Nona, FL) in columns 6-12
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
import { SplitOpener } from "./ChSample";

export interface ChVerdictProps {
  onGetStarted: () => void;
}

export default function ChVerdict({ onGetStarted }: ChVerdictProps) {
  const [reportOpen, setReportOpen] = useState(false);
  return (
    <ChapterFrame id="verdict">
      <SplitOpener id="verdict" photo="facade" onCtaClick={() => setReportOpen(true)} ctaProps={{ "aria-haspopup": "dialog" }} />
      <InstantSampleReportPreview onGetStarted={onGetStarted} reportOpen={reportOpen} onReportOpenChange={setReportOpen} />
    </ChapterFrame>
  );
}
