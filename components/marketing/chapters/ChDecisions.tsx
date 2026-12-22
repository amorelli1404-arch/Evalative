"use client";

// components/marketing/chapters/ChDecisions.tsx
//
// Chapter 02 "Choose your decision": the decision picker and the sample in
// one place.
//
//   <section id="decisions" data-chapter="02">
//     the photo behind the chapter: none while the visitor chooses (plain
//       dark ground), then the chosen one from edge to edge (DecisionBackdrop)
//     the opener: the name, and beside it (from 1024px) the promise
//     InteractiveDemo (id="demo"): four photographs side by side; in the
//       same place the questions and the verdict on one sheet of glass
//
// Never put overflow: hidden/auto on this section or the containers below:
// it would break the sticky photo (.chapter uses overflow-x: clip).
//
// Hand-off helpers for HomePageContent:
//   setPrefill({ goal }); scrollToDemoCard(demoRef.current);
// The demo focuses the first answer itself once the questions have rendered,
// so the caller must not move focus.

import { forwardRef, useCallback, useState } from "react";
import InteractiveDemo, { focusFirstDemoControl, type DemoPrefill, type Goal } from "../InteractiveDemo";
import DecisionBackdrop from "../decisions/DecisionBackdrop";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";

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

export interface ChDecisionsProps {
  prefill: DemoPrefill | null;
}

/** The forwarded ref is the demo's root (it contains [data-demo-card]). */
const ChDecisions = forwardRef<HTMLDivElement, ChDecisionsProps>(function ChDecisions({ prefill }, ref) {
  const [started, setStarted] = useState<{ goal: Goal | null; grow: boolean }>({ goal: null, grow: false });
  const onGoalChange = useCallback((goal: Goal | null, grow: boolean) => setStarted({ goal, grow }), []);
  return (
    <ChapterFrame id="decisions" backdrop={<DecisionBackdrop {...started} />}>
      <div className="wrap decide" data-started={started.goal ? "" : undefined}>
        <ChapterIntro id="decisions" className="decide__intro" />
        <InteractiveDemo ref={ref} prefill={prefill} onGoalChange={onGoalChange} className="decide__demo" />
      </div>
    </ChapterFrame>
  );
});

export default ChDecisions;
