"use client";

// components/marketing/chapters/ChTours.tsx
//
// Chapter 01, "Virtual drone tours" (build-spec §2 + OWNER FINAL DECISIONS:
// right after the hero), in the last ember light (tours.css). Top to bottom:
//   1. Opener: numeral, name, the promise line ("… A preview feature,
//      separate from your verdict.") and the demo tag on the left, a drone
//      over a mid-century home in cubes on the right (HouseSlot).
//   2. The film track (CinematicTour): an inset 16:9 frame with the poster
//      that grows to full-bleed, then the scrubbed fly-through. Static
//      stills 3-up without JS, under reduced motion or on Save-Data/slow
//      connections.
//   3. The end card (#tours-end, the skip link's target): a price tag on a
//      string with the total from the file actually shown and the
//      disclaimer, "Fly it yourself" -> /tours?home=penthouse (plain <a>),
//      the CC BY 4.0 credit and the hand-off "Next: choose your decision ↓"
//      -> #decisions.
//
// ChapterFrame renders no `{id}-end` sentinel here: the end card itself is
// #tours-end.
//
// Default export, no props (build-spec §6.1).

import { useCallback, useRef, useState } from "react";
import { buttonProps } from "../ui";
import { useSeen } from "../cards/useSeen";
import CinematicTour, { type TourState } from "../motion/CinematicTour";
import DrumNumber from "../numbers/DrumNumber";
import { isModifiedClick, scrollToChapter } from "../ProgressRail";
import HouseSlot from "../voxels/HouseSlot";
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
import "../tours.css";

const NEXT_CHAPTER_ID = "decisions";

export default function ChTours() {
  // Landscape until the film picks the portrait file (then 10 pieces / $63,000).
  const [cut, setCut] = useState<TourCut>("landscape");
  const onTourState = useCallback((state: TourState) => setCut(state.cut), []);

  const def = getChapter("tours");
  const ctaLabel = def.cta?.label ?? TOUR_COPY.cta;
  const ctaHref = def.cta?.href ?? TOUR_DEMO_HREF;
  const { count, total } = tourSummary(cut);
  const gold = buttonProps("gold");
  const tagRef = useRef<HTMLDivElement>(null);
  useSeen(tagRef);

  return (
    <ChapterFrame id="tours" sentinel={false}>
      <div className="tours-open">
        <div className="tours-open__in">
          <HouseSlot house="drone" hour="dusk" yaw={0.1} className="tours-drone" />
          <ChapterIntro id="tours" className="tours-open__text" />
        </div>
      </div>

      <div className="tours-film">
        <CinematicTour endId="tours-end" onStateChange={onTourState} />
      </div>

      <div id="tours-end" data-theme="ink" data-tour-end="" tabIndex={-1} className="tours-end ink-glow mk-focus-dark outline-none">
        <div className="tours-end__in">
          <div className="tours-end__grid">
            <div ref={tagRef} className="needs-seen">
              <div className="tours-hang">
                <TagString />
                <div className="tours-tag paper" data-tilt="2.5" data-lit="">
                  <p className="tours-tag__label">{TOUR_COPY.totalCaption}</p>
                  {/* The visible figures are aria-hidden; the sr-only sentence below reads the same numbers once. */}
                  <div aria-hidden="true">
                    <p className="tours-tag__total" data-tour-end-total="">
                      <DrumNumber value={formatUSD(total)} play />
                    </p>
                    <p className="tours-tag__pieces">{TOUR_COPY.piecesLine(count)}</p>
                  </div>
                  <p className="sr-only" data-tour-total-sentence="">
                    {tourTotalSentence(cut)}
                  </p>
                  <hr className="groove" aria-hidden="true" />
                  <p className="tours-tag__small">{TOUR_COPY.disclaimer}</p>
                </div>
              </div>
            </div>

            <div className="tours-end__actions" data-quiet="">
              <HouseSlot house="brownstone" hour="dusk" yaw={0.1} className="tours-end__house" />
              {/* Plain <a>: /tours is a rewrite to a static page (hard navigation). */}
              <a href={ctaHref} className={gold.className} style={gold.style}>
                {ctaLabel}
              </a>
              <p className="tours-end__note">{TOUR_COPY.ctaNote}</p>
              <a href={TOUR_ALL_HREF} className="tours-end__link">
                <span className="link-sweep">{TOUR_COPY.secondary}</span>
              </a>
            </div>
          </div>

          <p className="tours-end__credit" data-quiet="">
            {TOUR_CREDIT.before}
            {TOUR_CREDIT.title}
            {TOUR_CREDIT.by}
            <a href={TOUR_SCENE.url} target="_blank" rel="noopener noreferrer">
              {TOUR_SCENE.urlLabel}
            </a>
            {TOUR_CREDIT.middle}
            <a href={TOUR_SCENE.licenceUrl} target="_blank" rel="noopener noreferrer license">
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
            className="tours-end__link"
          >
            <span className="link-sweep">{TOUR_COPY.handoff}</span>
            <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>
    </ChapterFrame>
  );
}

/** The pin, the loop of string and the eyelet in the tag, seen from the front. */
function TagString() {
  return (
    <svg className="tours-hang__string" viewBox="0 0 60 172" aria-hidden="true">
      <defs>
        <linearGradient id="tag-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0bf" />
          <stop offset=".35" stopColor="#d9b45a" />
          <stop offset=".7" stopColor="#7a5519" />
          <stop offset="1" stopColor="#e2c06c" />
        </linearGradient>
      </defs>
      {/* The hole goes through to the evening behind. */}
      <circle cx="30" cy="158" r="8" fill="#1c0f0a" />
      <path d="M30 158C16 120 23 60 28 16" fill="none" stroke="#a9824a" strokeWidth="2.6" />
      <circle cx="30" cy="158" r="10" fill="none" stroke="url(#tag-brass)" strokeWidth="5" />
      <path d="M30 170C46 128 38 62 32 16" fill="none" stroke="#e8cf9c" strokeWidth="2.6" strokeDasharray="5 1.4" />
      <circle cx="30" cy="14" r="10" fill="url(#tag-brass)" />
      <circle cx="27.4" cy="10.6" r="3" fill="#fff6d8" />
    </svg>
  );
}
