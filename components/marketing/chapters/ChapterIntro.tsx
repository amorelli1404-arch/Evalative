"use client";

// components/marketing/chapters/ChapterIntro.tsx
//
// The opener text block every chapter uses (build-spec §1.1, chapters.md
// §5.1, motion pattern ChapterIntro in build-spec §3.4):
//
//   03  ──── of 07           numeral + 48px hairline + count (aria-hidden)
//   Get your verdict         h2 id="{id}-title" tabIndex={-1}, sr-only "Chapter 4: "
//   Read the four-part …     promise line (max 56ch)
//   [SAMPLE DATA]            StatusTag(s)
//   [ Open the full … ]      the one primary action
//
// Text comes from chapters.ts. The photo is the chapter's <ChapterBackdrop/>
// placed by the chapter wrapper (its layout differs per variant).
//
// Motion (one timeline, trigger = this block, start "top 80%", once):
// numeral yPercent 100 -> 0 (0.7s at 0.25), hairline scaleX 0 -> 1 (1.0s
// at 0.3), h2 LineReveal (at 0.35), promise + tags + CTA y 16 -> 0 + fade
// (0.8s, stagger 0.06, at 0.6). Reduced motion / failsafe / no JS: final
// state. Nothing here is ever used in the cover (LCP).
//
// Spacing: numeral -> name 16px, name -> line 20px, line -> tags 24px,
// tags -> button 32px.

import { useRef, type MouseEvent, type ReactNode } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../tokens";
import { buttonProps, StatusTag } from "../ui";
import { gsap, markMotionDone, useMotionPattern } from "../motion/gsap";
import { buildLineReveal } from "../motion/LineReveal";
import LineReveal from "../motion/LineReveal";
import { DUR, EASE, SCROLL } from "../motion/tokens";
import { CHAPTER_COUNT_LABEL, chapterNumber, chapterSrPrefix, getChapter, type ChapterDef, type ChapterId } from "./chapters";

export interface ChapterIntroProps {
  id: ChapterId;
  /** Text colours for a dark surface. Default: the chapter's theme is ink. */
  onDark?: boolean;
  /**
   * The block sits on a scrimmed photo (05 `full`). The promise line then
   * uses onDark (#F7F5EF), not onDarkMuted: the §5.4 scrim rule only
   * guarantees 4.5:1 for onDark. Default: layout is "full".
   */
  overPhoto?: boolean;
  /** "statement": the larger Playfair 500 name for full-bleed openers. Default: statement when layout is "full". */
  size?: "default" | "statement";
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
  /** Rendered after the CTA (e.g. a note). */
  children?: ReactNode;
  className?: string;
}

export default function ChapterIntro({
  id,
  onDark,
  overPhoto,
  size,
  onCtaClick,
  cta,
  showCta,
  extraTags,
  ctaProps,
  children,
  className = "",
}: ChapterIntroProps) {
  const def = getChapter(id);
  const dark = onDark ?? def.theme === "ink";
  const onPhoto = overPhoto ?? def.layout === "full";
  const statement = (size ?? (def.layout === "full" ? "statement" : "default")) === "statement";
  const action = cta === null ? undefined : (cta ?? def.cta);
  const renderCta = Boolean(action) && (showCta ?? def.ctaPlacement !== "end");
  const rootRef = useRef<HTMLDivElement>(null);

  useMotionPattern(rootRef, () => {
    const root = rootRef.current;
    if (!root) return;
    const numeral = root.querySelector<HTMLElement>("[data-numeral-roll]");
    const numeralInner = numeral?.firstElementChild ?? null;
    const rule = root.querySelector<HTMLElement>("[data-rule-draw]");
    const line = root.querySelector<HTMLElement>("[data-line-reveal]");
    const rise = Array.from(root.querySelectorAll<HTMLElement>('[data-rise="intro"]'));

    const done: Element[] = [];
    const tl = gsap.timeline({
      defaults: { ease: EASE.enter.gsap },
      scrollTrigger: { trigger: root, start: SCROLL.revealStart, once: true },
      onComplete() {
        const targets = [numeralInner, rule, ...rise].filter((el): el is Element => Boolean(el));
        gsap.set(targets, { clearProps: "transform,opacity" });
        markMotionDone(done);
      },
    });
    if (numeral && numeralInner) {
      tl.fromTo(numeralInner, { y: 0, yPercent: 100 }, { yPercent: 0, duration: 0.7 }, 0.25);
      done.push(numeral);
    }
    if (rule) {
      tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: DUR.rule }, 0.3);
      done.push(rule);
    }
    if (rise.length) {
      // opacity, never autoAlpha (visibility:hidden would hide the promise line and CTA from
      // screen readers and the Tab order until scrolled to). Settles in about 1.1 s.
      tl.fromTo(rise, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.05 }, 0.45);
      done.push(...rise);
    }
    if (line) buildLineReveal(line, { trigger: root, start: SCROLL.revealStart, delay: 0.35 });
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
          {action.label}
        </a>
      );
    } else if (onCtaClick) {
      ctaNode = (
        <button type="button" className={p.className} style={p.style} onClick={handleClick} {...ctaProps}>
          {action.label}
        </button>
      );
    }
  }

  const muted = dark ? C.onDarkMuted : C.inkMuted;

  return (
    <div ref={rootRef} data-chapter-intro={id} className={className}>
      <div className="flex items-center gap-3" aria-hidden="true">
        <span
          data-numeral-roll=""
          className="inline-block overflow-hidden"
          style={{
            fontFamily: F.mono,
            fontWeight: 500,
            fontVariantNumeric: "tabular-nums",
            fontSize: "clamp(2.25rem, 1.8rem + 2vw, 3.5rem)",
            lineHeight: 1,
            letterSpacing: "-0.02em",
            color: dark ? C.gold : C.goldText,
          }}
        >
          <span className="inline-block">{chapterNumber(id)}</span>
        </span>
        <span
          data-rule-draw="x"
          className="block h-px w-12 shrink-0"
          style={{ transformOrigin: "left", backgroundColor: dark ? "rgba(212,175,55,0.45)" : "rgba(26,26,26,0.45)" }}
        />
        <span
          className="uppercase"
          style={{ fontFamily: F.mono, fontWeight: 500, fontSize: "12px", lineHeight: 1.3, letterSpacing: "0.08em", color: muted }}
        >
          of {CHAPTER_COUNT_LABEL}
        </span>
      </div>

      <h2
        id={`${id}-title`}
        tabIndex={-1}
        data-chapter-title=""
        className="mt-4"
        style={{
          fontFamily: F.display,
          fontWeight: statement ? 500 : 600,
          fontSize: statement ? "clamp(2.25rem, 1.5rem + 2.2vw, 3.6rem)" : "clamp(2rem, 1.35rem + 2.6vw, 3.25rem)",
          lineHeight: 1.08,
          letterSpacing: statement ? "-0.015em" : "-0.01em",
          color: dark ? C.onDark : C.ink,
          textWrap: "balance",
        }}
      >
        <span className="sr-only">{chapterSrPrefix(id)}</span>
        <LineReveal text={def.name} manual />
      </h2>

      <p
        data-rise="intro"
        className="mt-5"
        style={{
          fontFamily: F.sans,
          fontWeight: 400,
          fontSize: "17px",
          lineHeight: 1.65,
          maxWidth: "56ch",
          textWrap: "pretty",
          color: dark ? (onPhoto ? C.onDark : C.onDarkMuted) : C.inkMuted,
        }}
      >
        {def.promise}
      </p>

      {def.tags.length > 0 || extraTags ? (
        <div data-rise="intro" className="mt-6 flex flex-wrap items-center gap-2">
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
