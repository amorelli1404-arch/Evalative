"use client";

// components/marketing/chapters/ChTours.tsx
//
// Chapter 01, "Virtual drone tours" (build-spec §2 + OWNER FINAL DECISIONS:
// right after the hero). Three surfaces, top to bottom:
//   1. Ivory opener: numeral, name, the promise line ("… A preview feature,
//      separate from your verdict.") and the demo tags (ChapterIntro; its
//      CTA is placed in the end card because ctaPlacement is "end").
//   2. The film track (CinematicTour): an inset 16:9 frame with the poster
//      that grows to full-bleed, then the scrubbed fly-through. Static
//      stills 3-up without JS, under reduced motion or on Save-Data/slow
//      connections.
//   3. The ink end card (#tours-end, the skip link's target): totals from
//      the file actually shown, the disclaimer, demo tags, "Fly it
//      yourself" -> /tours?home=penthouse (plain <a>), the CC BY 4.0 credit
//      and the hand-off "Next: choose your decision ↓" -> #decisions.
//
// ChapterFrame renders no `{id}-end` sentinel here: the end card itself is
// #tours-end. The end card has its own data-theme="ink" and mk-focus-dark
// (gold focus rings) because the section is ivory.
//
// Default export, no props (build-spec §6.1).

import { useCallback, useState } from "react";
import { MARKETING_COLORS as C, MARKETING_FONT as F } from "../tokens";
import { buttonProps, StatusTag } from "../ui";
import CinematicTour, { type TourState } from "../motion/CinematicTour";
import { isModifiedClick, scrollToChapter } from "../ProgressRail";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import { getChapter } from "./chapters";
import {
  TOUR_ALL_HREF,
  TOUR_COPY,
  TOUR_CREDIT,
  TOUR_DEMO_HREF,
  TOUR_SCENE,
  formatUSD,
  tourSummary,
  tourTotalSentence,
  type TourCut,
} from "./tourData";

const NEXT_CHAPTER_ID = "decisions";

export default function ChTours() {
  // Landscape until the film picks the portrait file (then 10 pieces / $63,000).
  const [cut, setCut] = useState<TourCut>("landscape");
  const onTourState = useCallback((state: TourState) => setCut(state.cut), []);

  const def = getChapter("tours");
  const ctaLabel = def.cta?.label ?? TOUR_COPY.cta;
  const ctaHref = def.cta?.href ?? TOUR_DEMO_HREF;
  const { count, total } = tourSummary(cut);
  const gold = buttonProps("gold", "w-full sm:w-auto sm:self-start");

  const linkClass = "underline underline-offset-2";

  return (
    <ChapterFrame id="tours" sentinel={false}>
      <div className="mx-auto w-full max-w-[1200px] px-5 pb-8 pt-[72px] sm:px-8 md:pb-10 md:pt-24 lg:px-12 xl:pt-32">
        <ChapterIntro id="tours" />
      </div>

      <CinematicTour endId="tours-end" onStateChange={onTourState} />

      <div
        id="tours-end"
        data-theme="ink"
        data-tour-end=""
        tabIndex={-1}
        className="mk-focus-dark outline-none"
        style={{ backgroundColor: C.ink, color: C.onDark }}
      >
        <div className="mx-auto w-full max-w-[1200px] px-5 py-[72px] sm:px-8 md:py-24 lg:px-12">
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
              <p
                className="m-0 uppercase"
                style={{ fontFamily: F.mono, fontWeight: 500, fontSize: "12px", letterSpacing: "0.08em", lineHeight: 1.4, color: C.gold }}
              >
                {TOUR_COPY.totalCaption}
              </p>
              {/* The visible figures are aria-hidden; the sr-only sentence below reads the same numbers once. */}
              <div aria-hidden="true">
                <p
                  className="m-0 mt-3"
                  data-tour-end-total=""
                  style={{
                    fontFamily: F.display,
                    fontWeight: 600,
                    fontSize: "clamp(2.75rem, 2rem + 3vw, 4.5rem)",
                    lineHeight: 1,
                    letterSpacing: "-0.01em",
                    color: C.gold,
                  }}
                >
                  {/* Static on purpose: the scrubbed HUD total is the counting moment; this is the payoff. */}
                  {formatUSD(total)}
                </p>
                <p className="m-0 mt-4" style={{ fontFamily: F.sans, fontWeight: 500, fontSize: "17px", lineHeight: 1.5, color: C.onDark }}>
                  {TOUR_COPY.piecesLine(count)}
                </p>
              </div>
              <p className="sr-only" data-tour-total-sentence="">
                {tourTotalSentence(cut)}
              </p>
              <p
                className="m-0 mt-6"
                style={{ fontFamily: F.sans, fontSize: "17px", lineHeight: 1.6, maxWidth: "52ch", color: C.onDark, textWrap: "pretty" }}
              >
                {TOUR_COPY.disclaimer}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2">
                <StatusTag tone="demo" onDark>
                  {TOUR_COPY.endTags[0]}
                </StatusTag>
                <StatusTag tone="demo" onDark>
                  {TOUR_COPY.endTags[1]}
                </StatusTag>
                <StatusTag tone="demo" onDark>
                  {TOUR_COPY.endTags[2]}
                </StatusTag>
                <span style={{ fontFamily: F.sans, fontSize: "14px", lineHeight: 1.5, color: C.onDarkMuted }}>{TOUR_COPY.notPartOfVerdict}</span>
              </div>
            </div>

            <div className="flex flex-col justify-end lg:col-span-5">
              {/* Plain <a>: /tours is a rewrite to a static page (hard navigation). */}
              <a href={ctaHref} className={gold.className} style={gold.style}>
                {ctaLabel}
              </a>
              <p
                className="m-0 mt-3"
                style={{ fontFamily: F.mono, fontWeight: 500, fontSize: "12px", lineHeight: 1.5, letterSpacing: "0.02em", color: C.onDarkMuted }}
              >
                {TOUR_COPY.ctaNote}
              </p>
              <a
                href={TOUR_ALL_HREF}
                className="link-sweep mt-6 self-start"
                style={{ fontFamily: F.sans, fontWeight: 600, fontSize: "15px", lineHeight: 1.5, color: C.onDark }}
              >
                {TOUR_COPY.secondary}
              </a>
            </div>
          </div>

          <div className="mt-14 border-t pt-8" style={{ borderColor: C.navyHairline }}>
            <p className="m-0" style={{ fontFamily: F.sans, fontSize: "12px", lineHeight: 1.6, maxWidth: "110ch", color: C.onDarkMuted }}>
              {TOUR_CREDIT.before}
              {TOUR_CREDIT.title}
              {TOUR_CREDIT.by}
              <a href={TOUR_SCENE.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
                {TOUR_SCENE.urlLabel}
              </a>
              {TOUR_CREDIT.middle}
              <a href={TOUR_SCENE.licenceUrl} target="_blank" rel="noopener noreferrer license" className={linkClass}>
                {TOUR_SCENE.licence}
              </a>
              {TOUR_CREDIT.after}
            </p>
            <a
              href={`#${NEXT_CHAPTER_ID}`}
              onClick={(e) => {
                // Shared helper: smooth scroll, hash, then focus #decisions-title (with its own fallbacks).
                if (!isModifiedClick(e) && scrollToChapter(NEXT_CHAPTER_ID)) e.preventDefault();
              }}
              className="link-sweep mt-10 inline-flex items-center gap-2"
              style={{ fontFamily: F.sans, fontWeight: 600, fontSize: "16px", lineHeight: 1.5, color: C.onDark }}
            >
              {TOUR_COPY.handoff}
              <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
      </div>
    </ChapterFrame>
  );
}
