"use client";

// components/marketing/chapters/ChDecisions.tsx
//
// Chapter 02 "Choose your decision": the decision picker and the sample in
// one place. It replaced two chapters (the decision rows and "Try the
// sample"), which asked the same question twice.
//
//   <section id="decisions" data-chapter="02">
//     the photo behind the whole chapter crossfades to the decision the
//       visitor points at, focuses or picks
//     columns 1-5: opener, and under it the sample home: a model of cubes
//       with its plate (sticky, so the facts stay next to a long verdict);
//       the model is rebuilt for each decision
//     columns 6-12: InteractiveDemo (id="demo"): the four decisions as punch
//       cards; the picked one becomes the sheet with its questions, then
//       the verdict
//   Phones: the photo clear on top, then the opener, the cards, the model.
//
// Never put overflow: hidden/auto on this section or the containers below:
// it would break the sticky model and photo (.chapter uses overflow-x: clip).
//
// Hand-off helpers for HomePageContent:
//   setPrefill({ goal }); scrollToDemoCard(demoRef.current);
// The demo focuses the first answer itself once the questions have rendered,
// so the caller must not move focus.

import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_ASSUMPTIONS as A } from "../../../lib/premiumTypes";
import InteractiveDemo, { focusFirstDemoControl, type DemoPrefill, type Goal } from "../InteractiveDemo";
import { StatusTag } from "../ui";
import HouseSlot from "../voxels/HouseSlot";
import type { ShapeName } from "../voxels/names";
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

/** The sample home as a model: under works, with a sign in front, or a house in town to rent or buy. */
const MODEL: Record<Goal, ShapeName> = {
  renovation_evaluation: "works",
  sell_vs_rent: "sign",
  rent_vs_buy: "brownstone",
};

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const SAMPLE_FACTS: [string, string][] = [
  ["Home value", usd(A.homeValue)],
  ["Size", `${A.livingAreaSqft.toLocaleString("en-US")} sq ft`],
  ["Market rent", `${usd(A.monthlyRent)}/mo`],
  ["Rate", `${A.interestRatePercent}%, ${A.loanTermYears}-yr`],
  ["Down payment", `${A.downPaymentPercent}%`],
  ["Horizon", `${A.holdingYears} years`],
];

/** The fixed inputs behind every verdict here, with the "Sample data" tag, on the plate of the model. */
function SampleHome({ goal }: { goal: Goal | null }) {
  return (
    <div className="model">
      <HouseSlot house={goal ? MODEL[goal] : "ranch"} hour="dusk" className="model__house" />
      <div className="plate" data-quiet="" data-lit="">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h3 className="plate__name">The sample home</h3>
          <StatusTag tone="sample" onDark />
        </div>
        <dl className="plate__facts">
          {SAMPLE_FACTS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="plate__note">The same fixed inputs for every visitor. The demo doesn&apos;t look up addresses yet.</p>
      </div>
    </div>
  );
}

const REST_MS = 110; // a pointer only passing over a card does not rebuild the house

export interface ChDecisionsProps {
  prefill: DemoPrefill | null;
}

/** The forwarded ref is the demo's root (it contains [data-demo-card]). */
const ChDecisions = forwardRef<HTMLDivElement, ChDecisionsProps>(function ChDecisions({ prefill }, ref) {
  const [picked, setPicked] = useState<Goal | null>(null);
  const [preview, setPreview] = useState<Goal | null>(null);
  const resting = useRef<ReturnType<typeof setTimeout> | null>(null);
  const look = useCallback((goal: Goal) => {
    if (resting.current !== null) clearTimeout(resting.current);
    resting.current = setTimeout(() => setPreview(goal), REST_MS);
  }, []);
  useEffect(
    () => () => {
      if (resting.current !== null) clearTimeout(resting.current);
    },
    []
  );
  const shown = picked ?? preview;
  return (
    <ChapterFrame id="decisions" backdrop={<ChapterBackdrop photos={PHOTO_KEYS} active={PHOTO[shown ?? "renovation_evaluation"]} />}>
      <div className="photo-open photo-open--solo">
        <IllustrativeChip />
        <div className="decide mx-auto w-full max-w-[1200px] px-5 pb-[72px] pt-[46svh] sm:px-8 md:pb-24 lg:min-h-[100svh] lg:px-12 lg:pb-28 lg:pt-[132px]">
          <ChapterIntro id="decisions" className="decide__intro" />
          <InteractiveDemo ref={ref} prefill={prefill} onGoalChange={setPicked} onPreview={look} className="decide__demo" />
          <SampleHome goal={shown} />
        </div>
      </div>
    </ChapterFrame>
  );
});

export default ChDecisions;
