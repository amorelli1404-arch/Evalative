"use client";

// components/marketing/chapters/ChDecisions.tsx
//
// Chapter 02 "Choose your decision" (build-spec §1, §1.1 layout "sticky",
// §6.1; numbering per the OWNER FINAL DECISIONS: the tour is 01).
//
//   <section id="decisions" data-chapter="02" data-theme="ivory">
//     12 columns from 1024px (JS): sticky photo panel in 1-6
//       (kitchen -> farmhouse -> living room -> ink "Coming soon")
//     opener + rows A-D in 7-12, each row 70svh
//   Mobile / no JS: opener, then each row with its own photo above it.
//
// The opener has no CTA (chapters.ts): each row's "Try this decision" is
// the chapter's primary action and calls onTryDecision(goal). The wrapper
// that owns the demo (HomePageContent) sets the prefill and scrolls to the
// demo card; the demo then focuses its first answer (InteractiveDemo).
//
// Background: ivory. The ink end card of 01 sits directly above, so the
// two never read as one block (no extra top rule needed).
// Never put overflow: hidden/auto on this section or the container below:
// it would break the sticky panel (.chapter uses overflow-x: clip).

import type { HeroDecision } from "../Hero";
import DecisionGrid from "../DecisionGrid";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";

export interface ChDecisionsProps {
  onTryDecision: (goal: HeroDecision) => void;
}

export default function ChDecisions({ onTryDecision }: ChDecisionsProps) {
  return (
    <ChapterFrame id="decisions">
      {/* Desktop with JS: no bottom padding; the Refinance row's own 70svh leaves the space (02 budget ≈ 3 viewports). */}
      <div className="mx-auto w-full max-w-[1200px] px-5 py-[72px] sm:px-8 md:py-24 lg:px-12 lg:[html.js_&]:pb-0 lg:[html.js_&]:pt-[72px]">
        <DecisionGrid onTryDecision={onTryDecision} intro={<ChapterIntro id="decisions" />} />
      </div>
    </ChapterFrame>
  );
}
