"use client";

// components/marketing/chapters/ChapterIntro.tsx
//
// The opener text block every chapter uses:
//
//   2 The dashboard        h2 id="{id}-title" tabIndex={-1}: the number small and
//                            gold beside the name (aria-hidden), sr-only "Chapter 2: "
//   Valuations, listings …  promise line
//
// Text comes from chapters.ts, the look from evening.css (.title, .lede). The
// photo is the chapter's <ChapterBackdrop/>. Buttons and sample tags stand in the
// chapter's own part, next to what they belong to.
//
// Motion (one timeline, trigger = this block, start "top 80%", once): the name
// rises out of its line, the number with it; the rest settles 16px higher.
// Reduced motion / failsafe / no JS: final state.

import { useRef } from "react";
import { gsap, markMotionDone, useMotionPattern } from "../motion/gsap";
import { buildLineReveal } from "../motion/LineReveal";
import LineReveal from "../motion/LineReveal";
import { EASE, SCROLL } from "../motion/tokens";
import { chapterIndex, chapterSrPrefix, getChapter, type ChapterId } from "./chapters";

export interface ChapterIntroProps {
  id: ChapterId;
  className?: string;
}

export default function ChapterIntro({ id, className = "" }: ChapterIntroProps) {
  const def = getChapter(id);
  const rootRef = useRef<HTMLDivElement>(null);

  useMotionPattern(rootRef, () => {
    const root = rootRef.current;
    if (!root) return;
    const numeral = root.querySelector<HTMLElement>("[data-numeral-roll]");
    const numeralInner = numeral?.firstElementChild ?? null;
    const line = root.querySelector<HTMLElement>("[data-line-reveal]");
    const rise = Array.from(root.querySelectorAll<HTMLElement>('[data-rise="intro"]'));

    const done: Element[] = [];
    const tl = gsap.timeline({
      defaults: { ease: EASE.enter.gsap },
      scrollTrigger: { trigger: root, start: SCROLL.revealStart, once: true },
      onComplete() {
        const targets = [numeralInner, ...rise].filter((el): el is Element => Boolean(el));
        // Marked first: between the two they would be hidden again, and a chapter's own transition would start from there.
        markMotionDone(done);
        gsap.set(targets, { clearProps: "transform,opacity" });
      },
    });
    if (numeral && numeralInner) {
      tl.fromTo(numeralInner, { y: 0, yPercent: 100 }, { yPercent: 0, duration: 0.9 }, 0.1);
      done.push(numeral);
    }
    if (rise.length) {
      // opacity, never autoAlpha (visibility:hidden would hide the promise line from
      // screen readers until scrolled to). Settles in about 1.1 s.
      tl.fromTo(rise, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.05 }, 0.3);
      done.push(...rise);
    }
    if (line) buildLineReveal(line, { trigger: root, start: SCROLL.revealStart, delay: 0.1 });
  }, [id]);

  return (
    <div ref={rootRef} data-chapter-intro={id} data-quiet="" className={className}>
      <h2 id={`${id}-title`} tabIndex={-1} data-chapter-title="" className="title title--chapter">
        <span className="sr-only">{chapterSrPrefix(id)}</span>
        <span aria-hidden="true" data-numeral-roll="" className="title__no">
          <span className="block">{chapterIndex(id) + 1}</span>
        </span>
        <LineReveal text={def.name} manual />
      </h2>

      <p data-rise="intro" className="lede mt-6">
        {def.promise}
      </p>
    </div>
  );
}
