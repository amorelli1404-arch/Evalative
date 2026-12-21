"use client";

// components/marketing/chapters/ChSample.tsx
//
// Chapter 03 "Try the sample" (build-spec §1, §1.1 layout "split", §6.1;
// numbering per the OWNER FINAL DECISIONS).
//
//   <section id="demo" data-chapter="03" data-theme="white">
//     split opener: text in columns 1-5, bathroom photo (H1) in 6-12 at 4:3
//       bleeding to the right viewport edge, min-height 88svh
//       (mobile: 16:9 photo on top, text below)
//     InteractiveDemo body (the form; never pinned or animated on scroll)
//
// The forwarded ref is the demo body's root (it contains [data-demo-card]).
//
// "Start the sample" (the opener CTA, href="#demo") scrolls to the demo
// card at every width and focuses its first control. Without JS the link
// just jumps to the chapter.
//
// Hand-off helpers for HomePageContent (hero form, "Try this decision"):
//   setPrefill({ goal }); scrollToDemoCard(demoRef.current);
// The demo focuses the first answer itself once the questions have
// rendered, so the caller must not move focus.
//
// SplitOpener is also used by ChVerdict (same "split" layout).

import { forwardRef, useCallback, useRef, type ForwardedRef } from "react";
import InteractiveDemo, { focusFirstDemoControl, type DemoPrefill } from "../InteractiveDemo";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro, { type ChapterIntroProps } from "./ChapterIntro";
import ChapterPhoto from "./ChapterPhoto";
import type { ChapterId } from "./chapters";
import type { PhotoKey } from "./photos";

/** Scrolls the demo card ([data-demo-card] under `root`, else `root`) to the top of the viewport, below the header. */
export function scrollToDemoCard(root: HTMLElement | null) {
  if (!root || typeof window === "undefined") return;
  const target = root.querySelector<HTMLElement>("[data-demo-card]") ?? root;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // html { scroll-padding-top: 88px } keeps it clear of the fixed header.
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

/** Scroll to the demo card and focus its first control (the "Start the sample" action). */
export function startSample(root: HTMLElement | null) {
  scrollToDemoCard(root);
  focusFirstDemoControl(root);
}

export interface SplitOpenerProps {
  id: ChapterId;
  photo: PhotoKey;
  onCtaClick?: ChapterIntroProps["onCtaClick"];
  ctaProps?: ChapterIntroProps["ctaProps"];
}

/**
 * The "split" chapter opener (build-spec §1.1): 12 columns from 1024px,
 * opener text in 1-5, photo in 6-12 at 4:3 bleeding to the right viewport
 * edge, min-height 88svh. Mobile: the 16:9 photo runs edge to edge on top,
 * the text below. The photo is decorative (alt "") with the "Illustrative
 * photo" chip.
 */
export function SplitOpener({ id, photo, onCtaClick, ctaProps }: SplitOpenerProps) {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-12">
      <div className="grid grid-cols-1 gap-10 pb-4 lg:min-h-[88svh] lg:grid-cols-12 lg:items-center lg:gap-8 lg:py-24">
        <div className="-mx-5 sm:-mx-8 lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:ml-0 lg:mr-[calc(-48px_-_max(0px,(100vw_-_1200px)/2))]">
          <ChapterPhoto photo={photo} variant="split" />
        </div>
        <ChapterIntro id={id} onCtaClick={onCtaClick} ctaProps={ctaProps} className="lg:col-span-5 lg:col-start-1 lg:row-start-1" />
      </div>
    </div>
  );
}

function assignRef<T>(ref: ForwardedRef<T>, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

export interface ChSampleProps {
  prefill: DemoPrefill | null;
}

const ChSample = forwardRef<HTMLDivElement, ChSampleProps>(function ChSample({ prefill }, ref) {
  const demoRef = useRef<HTMLDivElement | null>(null);
  const setDemoRef = useCallback(
    (el: HTMLDivElement | null) => {
      demoRef.current = el;
      assignRef(ref, el);
    },
    [ref],
  );

  return (
    <ChapterFrame id="demo">
      <SplitOpener id="demo" photo="bathroom" onCtaClick={() => startSample(demoRef.current)} />
      <InteractiveDemo ref={setDemoRef} prefill={prefill} />
    </ChapterFrame>
  );
});

export default ChSample;
