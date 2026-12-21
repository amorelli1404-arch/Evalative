"use client";

// components/marketing/chapters/ChDecisions.tsx
//
// Chapter 02 "Choose your decision": the decision picker and the sample in
// one place. It replaced two chapters (the decision rows and "Try the
// sample"), which asked the same question twice.
//
//   <section id="decisions" data-chapter="02" data-theme="ivory">
//     the photo behind the whole chapter crossfades to the decision the
//       visitor points at, focuses or picks
//     columns 1-5: opener (sticky); columns 6-12: InteractiveDemo
//       (id="demo"): the four decisions; picking one opens its questions,
//       then the verdict, in the same card
//   Phones: the photo clear on top, then the opener and the card.
//
// Never put overflow: hidden/auto on this section or the containers below:
// it would break the sticky opener and photo (.chapter uses overflow-x: clip).
//
// Hand-off helpers for HomePageContent:
//   setPrefill({ goal }); scrollToDemoCard(demoRef.current);
// The demo focuses the first answer itself once the questions have rendered,
// so the caller must not move focus.

import { forwardRef, useState } from "react";
import InteractiveDemo, { focusFirstDemoControl, type DemoPrefill, type Goal } from "../InteractiveDemo";
import ChapterBackdrop, { IllustrativeChip } from "./ChapterBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import type { PhotoKey } from "./photos";

/** Scrolls the demo card ([data-demo-card] under `root`, else `root`) to the top of the viewport, below the header. */
export function scrollToDemoCard(root: HTMLElement | null) {
  if (!root || typeof window === "undefined") return;
  const target = root.querySelector<HTMLElement>("[data-demo-card]") ?? root;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // html { scroll-padding-top: 88px } keeps it clear of the fixed header.
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

/** Scroll to the demo card and focus its first control (the "Try the sample" actions). */
export function startSample(root: HTMLElement | null) {
  scrollToDemoCard(root);
  focusFirstDemoControl(root);
}

const PHOTO: Record<Goal, PhotoKey> = {
  renovation_evaluation: "kitchen",
  sell_vs_rent: "farmhouse",
  rent_vs_buy: "living",
};
const PHOTO_KEYS = Object.values(PHOTO);

export interface ChDecisionsProps {
  prefill: DemoPrefill | null;
}

/** The forwarded ref is the demo's root (it contains [data-demo-card]). */
const ChDecisions = forwardRef<HTMLDivElement, ChDecisionsProps>(function ChDecisions({ prefill }, ref) {
  const [picked, setPicked] = useState<Goal | null>(null);
  const [preview, setPreview] = useState<Goal | null>(null);
  return (
    <ChapterFrame id="decisions" backdrop={<ChapterBackdrop photos={PHOTO_KEYS} active={PHOTO[picked ?? preview ?? "renovation_evaluation"]} />}>
      <div className="photo-open photo-open--solo">
        <IllustrativeChip />
        <div className="mx-auto grid w-full max-w-[1200px] px-5 pb-[72px] pt-[46svh] sm:px-8 md:pb-24 lg:min-h-[100svh] lg:grid-cols-12 lg:items-start lg:gap-x-12 lg:px-12 lg:pt-[132px]">
          <ChapterIntro id="decisions" className="lg:sticky lg:top-[132px] lg:col-span-5" />
          <InteractiveDemo ref={ref} prefill={prefill} onGoalChange={setPicked} onPreview={setPreview} className="mt-10 min-w-0 lg:col-span-7 lg:mt-0" />
        </div>
      </div>
    </ChapterFrame>
  );
});

export default ChDecisions;
