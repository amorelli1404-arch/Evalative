"use client";

// components/marketing/motion/StaggerRise.tsx
//
// Cards, rows, lists, FAQ items and pricing cards rise in as a group
// (build-spec §3.4, motion.md §6.11).
//
// Usage: wrap the group and put data-rise on each item.
//   <StaggerRise as="ul" className="grid gap-6">
//     {items.map((it) => <li key={it.id} data-rise>…</li>)}
//   </StaggerRise>
// or call useStaggerRise(ref) on an element you already render.
//
// Motion: ScrollTrigger.batch("[data-rise]", { start: "top 85%", once }),
// y 24 -> 0 (16 at <=767px) + fade, 0.8s expo.out, stagger 0.06, whole
// batch within 0.48s (items beyond the 9th arrive with it).
// Reduced motion / failsafe / no JS: final state (the pre-hide rule in
// globals.css is scoped to html.motion-ok). Items with data-rise="intro"
// belong to ChapterIntro's own timeline and are skipped here.
// Prices never count up inside a rising card.

import { useRef, type ElementType, type ReactNode, type RefObject, type HTMLAttributes } from "react";
import { gsap, isRendered, markMotionDone, ScrollTrigger, useMotionPattern } from "./gsap";
import { cappedStagger, DIST, EASE, SCROLL } from "./tokens";

const RISE_SELECTOR = '[data-rise]:not([data-rise="intro"]):not([data-motion-done])';

export function useStaggerRise(scope: RefObject<HTMLElement | null>, dependencies: unknown[] = []) {
  useMotionPattern(
    scope,
    ({ mobile }) => {
      const root = scope.current;
      if (!root) return;
      const all = Array.from(root.querySelectorAll<HTMLElement>(RISE_SELECTOR));
      if (root.matches(RISE_SELECTOR)) all.unshift(root);
      // Items without a box (display: none at this width) get no trigger (see useMotionPattern).
      markMotionDone(all.filter((el) => !isRendered(el)));
      const items = all.filter(isRendered);
      if (!items.length) return;
      const distance = mobile ? DIST.rise[1] : DIST.rise[0];
      ScrollTrigger.batch(items, {
        start: SCROLL.mediaStart,
        once: true,
        onEnter: (entered) => {
          // Skip items already finished early (keyboard focus reveals them at once, see gsap.ts).
          const batch = (entered as Element[]).filter((el) => !el.hasAttribute("data-motion-done"));
          if (!batch.length) return;
          // opacity, never autoAlpha: visibility:hidden would drop not-yet-revealed
          // items from the accessibility tree and the Tab order.
          gsap.fromTo(
            batch,
            { opacity: 0, y: distance },
            {
              opacity: 1,
              y: 0,
              duration: 0.8,
              ease: EASE.enter.gsap,
              stagger: cappedStagger(),
              overwrite: true,
              onComplete() {
                // Leave no transform behind (it would create a containing block for fixed descendants).
                gsap.set(batch, { clearProps: "transform,opacity" });
                markMotionDone(batch);
              },
            },
          );
        },
      });
    },
    dependencies,
  );
}

type StaggerRiseProps = {
  as?: ElementType;
  children: ReactNode;
} & HTMLAttributes<HTMLElement>;

export default function StaggerRise({ as: Tag = "div", children, ...rest }: StaggerRiseProps) {
  const ref = useRef<HTMLElement>(null);
  useStaggerRise(ref);
  return (
    <Tag ref={ref} {...rest}>
      {children}
    </Tag>
  );
}
