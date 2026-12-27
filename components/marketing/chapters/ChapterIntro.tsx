"use client";

// components/marketing/chapters/ChapterIntro.tsx
//
// The opener text block every chapter uses:
//
//   3 Fly through a home   h2 id="{id}-title" tabIndex={-1}: the number small and
//                            gold beside the name (aria-hidden), sr-only "Chapter 3: "
//   Move through a home …    promise line
//   • Demo home, demo …      StatusTag(s)
//   ( … )                    the one primary action, where the chapter has one
//
// Text comes from chapters.ts, the look from evening.css (.title, .lede). The
// photo is the chapter's <ChapterBackdrop/>.
//
// Motion (one timeline, trigger = this block, start "top 80%", once): the name
// rises out of its line, the number with it; the rest settles 16px higher.
// Reduced motion / failsafe / no JS: final state.

import { useRef, type MouseEvent, type ReactNode } from "react";
import { buttonProps, StatusTag } from "../ui";
import { gsap, markMotionDone, useMotionPattern } from "../motion/gsap";
import { buildLineReveal } from "../motion/LineReveal";
import LineReveal from "../motion/LineReveal";
import { EASE, SCROLL } from "../motion/tokens";
import { chapterIndex, chapterSrPrefix, getChapter, type ChapterDef, type ChapterId } from "./chapters";

export interface ChapterIntroProps {
  id: ChapterId;
  /** Text colours for a dark surface. Default: the chapter's theme is ink. */
  onDark?: boolean;
  /** Called on the primary action. For "#…" hrefs the default jump is prevented so the wrapper can scroll and focus. */
  onCtaClick?: (event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => void;
  /** Override the CTA from chapters.ts; null hides it. */
  cta?: ChapterDef["cta"] | null;
  /** Render the CTA in the opener. Default: chapters.ts ctaPlacement !== "end". */
  showCta?: boolean;
  /** Extra content after the tags (rare). */
  extraTags?: ReactNode;
  /** Extra attributes for the CTA element (e.g. aria-haspopup="dialog"). */
  ctaProps?: { "aria-haspopup"?: "dialog"; "aria-controls"?: string };
  /** Between the name and the promise line (the flight's large button). */
  lead?: ReactNode;
  leadClassName?: string;
  /** null leaves the promise line out: the chapter shows it itself, further down. */
  promise?: null;
  /** Rendered after the CTA (e.g. a note). */
  children?: ReactNode;
  className?: string;
}

export default function ChapterIntro({
  id,
  onDark,
  onCtaClick,
  cta,
  showCta,
  extraTags,
  ctaProps,
  lead,
  leadClassName,
  promise,
  children,
  className = "",
}: ChapterIntroProps) {
  const def = getChapter(id);
  const dark = onDark ?? def.theme === "ink";
  const action = cta === null ? undefined : (cta ?? def.cta);
  const renderCta = Boolean(action) && (showCta ?? def.ctaPlacement !== "end");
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
      // opacity, never autoAlpha (visibility:hidden would hide the promise line and CTA from
      // screen readers and the Tab order until scrolled to). Settles in about 1.1 s.
      tl.fromTo(rise, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.05 }, 0.3);
      done.push(...rise);
    }
    if (line) buildLineReveal(line, { trigger: root, start: SCROLL.revealStart, delay: 0.1 });
  }, [id]);

  const handleClick = (event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
    if (!onCtaClick) return;
    if (action?.href?.startsWith("#")) event.preventDefault();
    onCtaClick(event);
  };

  let ctaNode: ReactNode = null;
  if (renderCta && action) {
    const p = buttonProps(dark ? "gold" : "ink");
    if (action.href) {
      ctaNode = (
        <a href={action.href} className={p.className} style={p.style} onClick={onCtaClick ? handleClick : undefined} {...ctaProps}>
          <span>{action.label}</span>
        </a>
      );
    } else if (onCtaClick) {
      ctaNode = (
        <button type="button" className={p.className} style={p.style} onClick={handleClick} {...ctaProps}>
          <span>{action.label}</span>
        </button>
      );
    }
  }

  return (
    <div ref={rootRef} data-chapter-intro={id} data-quiet="" className={className}>
      <h2 id={`${id}-title`} tabIndex={-1} data-chapter-title="" className="title title--chapter">
        <span className="sr-only">{chapterSrPrefix(id)}</span>
        <span aria-hidden="true" data-numeral-roll="" className="title__no">
          <span className="block">{chapterIndex(id) + 1}</span>
        </span>
        <LineReveal text={def.name} manual />
      </h2>

      {lead ? (
        <div data-rise="intro" className={leadClassName}>
          {lead}
        </div>
      ) : null}

      {promise === null ? null : (
        <p data-rise="intro" className="lede mt-6">
          {def.promise}
        </p>
      )}

      {def.tags.length > 0 || extraTags ? (
        <div data-rise="intro" className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
          {def.tags.map((tag, i) => (
            <StatusTag key={`${tag.tone}-${i}`} tone={tag.tone} onDark={dark}>
              {tag.text}
            </StatusTag>
          ))}
          {extraTags}
        </div>
      ) : null}

      {ctaNode ? (
        <div data-rise="intro" className="mt-8">
          {ctaNode}
        </div>
      ) : null}

      {children}
    </div>
  );
}
