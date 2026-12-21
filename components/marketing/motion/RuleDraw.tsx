"use client";

// components/marketing/motion/RuleDraw.tsx
//
// Hairlines that draw themselves (build-spec §3.4, motion.md §6.12):
// scaleX (or scaleY) 0 -> 1, 1.0s expo.out, once, start "top 85%".
// The vertical variant can scrub instead (05 Methodology timeline): scaleY
// tied to its container (default: the parent element) with scrub: true.
// Reduced motion / failsafe / no JS: drawn.
//
//   <RuleDraw className="absolute left-0 top-0 h-px w-full" color="#D4AF37" />
//   <RuleDraw orientation="y" scrub className="absolute left-3 top-0 bottom-0 w-px" />

import { useRef, type CSSProperties, type RefObject } from "react";
import { gsap, markMotionDone, useMotionPattern } from "./gsap";
import { DUR, EASE, SCROLL } from "./tokens";

export interface RuleDrawProps {
  orientation?: "x" | "y";
  /** Tie the draw to scroll (vertical timelines). Default false (plays once). */
  scrub?: boolean;
  /** Scrub trigger. Default: the rule's parent element. */
  container?: RefObject<Element | null>;
  /** Scrub range on the container. Defaults "top 70%" -> "bottom 70%". */
  scrubStart?: string;
  scrubEnd?: string;
  start?: string;
  color?: string;
  className?: string;
  style?: CSSProperties;
  as?: "span" | "div";
}

export default function RuleDraw({
  orientation = "x",
  scrub = false,
  container,
  scrubStart = "top 70%",
  scrubEnd = "bottom 70%",
  start = SCROLL.mediaStart,
  color,
  className = "",
  style,
  as: Tag = "span",
}: RuleDrawProps) {
  const ref = useRef<HTMLElement>(null);
  const prop = orientation === "y" ? "scaleY" : "scaleX";

  useMotionPattern(
    ref,
    () => {
      const el = ref.current;
      if (!el) return;
      if (scrub) {
        const trigger = container?.current ?? el.parentElement ?? el;
        gsap.fromTo(
          el,
          { [prop]: 0 },
          { [prop]: 1, ease: "none", scrollTrigger: { trigger, start: scrubStart, end: scrubEnd, scrub: true } },
        );
        return;
      }
      gsap.fromTo(
        el,
        { [prop]: 0 },
        {
          [prop]: 1,
          duration: DUR.rule,
          ease: EASE.enter.gsap,
          scrollTrigger: { trigger: el, start, once: true },
          onComplete() {
            gsap.set(el, { clearProps: "transform" });
            markMotionDone(el);
          },
        },
      );
    },
    [orientation, scrub, scrubStart, scrubEnd, start],
  );

  return (
    <Tag
      ref={ref as RefObject<HTMLSpanElement & HTMLDivElement>}
      aria-hidden="true"
      data-rule-draw={orientation}
      className={`block ${className}`}
      style={{ transformOrigin: orientation === "y" ? "top" : "left", ...(color ? { backgroundColor: color } : null), ...style }}
    />
  );
}
