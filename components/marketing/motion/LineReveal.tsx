"use client";

// components/marketing/motion/LineReveal.tsx
//
// Masked rise for headings and short paragraphs WITHOUT links
// (build-spec §3.4, motion.md §6.5).
//
// Accessibility (review fix R12): the reveal never touches the element a
// screen reader reads. Place <LineReveal text="…"/> INSIDE the h2 / p; it
// renders
//   <span class="sr-only">{text}</span>
//   <span aria-hidden="true" data-line-reveal><span>{text}</span></span>
// and only the aria-hidden visual copy moves. An sr-only prefix such as
// "Chapter 3: " in the same h2 is left alone.
//
// Motion (JS budget review: no SplitText, about 8 KB gzip saved): the
// aria-hidden visual copy rises as one block inside its own clip,
// yPercent 105 -> 0 plus a fade, 0.9s expo.out, start "top 75%", once.
// The clip only exists while the reveal runs, so descenders are never cut
// afterwards. Reduced motion / failsafe / no JS: plain text (the pre-hide
// rule in globals.css only applies under html.motion-ok).

import { useRef } from "react";
import { gsap, markMotionDone, useMotionPattern } from "./gsap";
import { DIST, DUR, EASE, SCROLL } from "./tokens";

export interface LineRevealOptions {
  /** Element whose position starts the reveal. Default: the element itself. */
  trigger?: Element;
  /** ScrollTrigger start. Default "top 75%". */
  start?: string;
  /** Seconds after the trigger fires (ChapterIntro uses 0.35). */
  delay?: number;
}

/**
 * Builds the reveal on an aria-hidden [data-line-reveal] element (its first
 * child is the moving copy). Call it only inside useMotionPattern()/useGSAP
 * so the GSAP context reverts it.
 */
export function buildLineReveal(el: HTMLElement, { trigger = el, start = SCROLL.textStart, delay = 0 }: LineRevealOptions = {}) {
  const inner = (el.firstElementChild as HTMLElement | null) ?? el;
  // A little room under the last line so the clip never cuts descenders mid-reveal.
  gsap.set(el, { visibility: "visible", overflow: "hidden", paddingBottom: "0.12em", marginBottom: "-0.12em" });
  return gsap.fromTo(
    inner,
    { yPercent: DIST.lineMask, opacity: 0 },
    {
      yPercent: 0,
      opacity: 1,
      duration: DUR.text,
      ease: EASE.enter.gsap,
      delay,
      scrollTrigger: { trigger, start, once: true },
      onComplete() {
        gsap.set(inner, { clearProps: "transform,opacity" });
        gsap.set(el, { clearProps: "visibility,overflow,paddingBottom,marginBottom" });
        markMotionDone(el);
      },
    },
  );
}

export default function LineReveal({
  text,
  manual = false,
  start,
  className = "",
}: {
  text: string;
  /** When true the parent builds the reveal itself (ChapterIntro does, to time it inside its timeline). */
  manual?: boolean;
  start?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useMotionPattern(
    ref,
    () => {
      if (manual || !ref.current) return;
      buildLineReveal(ref.current, { start });
    },
    [text, manual, start],
  );

  return (
    <>
      <span className="sr-only">{text}</span>
      <span key={text} ref={ref} aria-hidden="true" data-line-reveal="" className={`block ${className}`}>
        <span className="block">{text}</span>
      </span>
    </>
  );
}
