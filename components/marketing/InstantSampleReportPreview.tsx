"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { SAMPLES, SAMPLE_ORDER, type SampleDecision } from "../../lib/marketingSamples";
import { useSeen } from "./cards/useSeen";
import { SAMPLE_PLACE, toCardContent } from "./SampleEvaluations";
import { Button, StatusTag } from "./ui";
import Parts from "./verdict/Parts";
import Tabs from "./verdict/Tabs";

// In a file of its own, fetched once the page runs: keeps it out of the homepage's First Load JS.
const SampleReportModal = dynamic(() => import("./SampleReportModal"), { ssr: false });

/**
 * components/marketing/InstantSampleReportPreview.tsx
 *
 * The sheet of chapter 04 "Get your verdict" (chapters/ChVerdict.tsx has the
 * photo and the opener): the product's output, typeset on dark glass, for the
 * sample home. Every figure comes from lib/marketingSamples.ts, which runs the
 * engine of the interactive demo, so it always matches what a visitor gets
 * there, and what the cover shows.
 *
 * - Three tabs, in the order of the cover. The sheet stands still when one is
 *   picked; its words and figures crossfade.
 * - One entrance (verdict/verdict.css): the sheet rises, the line of the
 *   confidence is drawn, the figure counts once. Reduced motion or no JS: the
 *   finished sheet.
 * - "Open the full sample report" opens the report of the picked decision.
 */

const CARDS = SAMPLE_ORDER.map((id) => toCardContent(SAMPLES[id]));

/** "Rent or buy", in two pieces: on small phones each has its own line. */
const TABS = SAMPLE_ORDER.map((id) => {
  const at = SAMPLES[id].tab.indexOf(" or ");
  return {
    id,
    label: (
      <>
        <span>{SAMPLES[id].tab.slice(0, at)}</span> <span>{SAMPLES[id].tab.slice(at + 1)}</span>
      </>
    ),
  };
});

export interface InstantSampleReportPreviewProps {
  /** "Try the sample": scroll to the demo (chapter 03). */
  onGetStarted: () => void;
}

export default function InstantSampleReportPreview({ onGetStarted }: InstantSampleReportPreviewProps) {
  const [picked, setPicked] = useState<SampleDecision>(SAMPLE_ORDER[0]);
  const [reportOpen, setReportOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useSeen(sheetRef, 0.05); // it rises as soon as its edge is in view
  useSeen(panelRef, 0.5); // the line is drawn once it can be watched

  return (
    <div ref={sheetRef} className="verdict-sheet glass">
      <div className="verdict-sheet__head">
        <Tabs label="Sample decisions" items={TABS} active={picked} onSelect={setPicked} idPrefix="verdict-tab-" panelId="verdict-panel" />
        <StatusTag tone="sample" onDark />
      </div>

      <div ref={panelRef} id="verdict-panel" role="tabpanel" aria-labelledby={`verdict-tab-${picked}`} tabIndex={0} className="verdict-sheet__panel">
        <Parts
          cards={CARDS}
          active={SAMPLE_ORDER.indexOf(picked)}
          play
          place={SAMPLE_PLACE}
          note="A sample score. When the data is too thin, the card is designed to say so instead of guessing."
        />
      </div>

      <div className="verdict-sheet__foot">
        <p>
          <span>An estimate, not an appraisal or financial advice.</span> <span>Illustrative photo.</span>
        </p>
        <div>
          <button type="button" className="text-link" onClick={onGetStarted}>
            Try the sample
          </button>
          <Button variant="gold" onClick={() => setReportOpen(true)} aria-haspopup="dialog">
            Open the full sample report
          </Button>
        </div>
      </div>

      <SampleReportModal open={reportOpen} onClose={() => setReportOpen(false)} decision={picked} />
    </div>
  );
}
