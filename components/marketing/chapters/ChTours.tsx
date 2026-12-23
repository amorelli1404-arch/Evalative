"use client";

// components/marketing/chapters/ChTours.tsx
//
// Chapter 7, "Virtual drone tours", the last one before the closing page:
//   1. Opener: the name, the promise line and the demo tag, short, in the
//      film's own light (a blurred still), so that the film comes soon.
//   2. The film (motion/CinematicTour), edge to edge, driven by the scroll.
//   3. What follows it (#tours-end, the skip link's target): the three rooms
//      as a slide show, then the total of the file actually shown with the
//      disclaimer, "Fly it yourself" -> /tours?home=penthouse (plain <a>) and
//      the CC BY 4.0 credit. Without the film (no JS, reduced motion,
//      Save-Data) the slide show stands in for it.
//
// ChapterFrame renders no `{id}-end` sentinel here: the end block itself is
// #tours-end.

import { useCallback, useRef, useState } from "react";
import { buttonProps } from "../ui";
import CinematicTour, { type TourState } from "../motion/CinematicTour";
import { useStaggerRise } from "../motion/StaggerRise";
import RoomSlides from "../tours/RoomSlides";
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

export default function ChTours() {
  // Landscape until the film picks the portrait file (then 10 pieces / $63,000).
  const [cut, setCut] = useState<TourCut>("landscape");
  const onTourState = useCallback((state: TourState) => setCut(state.cut), []);
  const endRef = useRef<HTMLDivElement>(null);
  useStaggerRise(endRef);

  const def = getChapter("tours");
  const ctaLabel = def.cta?.label ?? TOUR_COPY.cta;
  const ctaHref = def.cta?.href ?? TOUR_DEMO_HREF;
  const { count, total } = tourSummary(cut);
  const gold = buttonProps("gold");

  return (
    <ChapterFrame id="tours" sentinel={false}>
      <div className="tours-haze" aria-hidden="true" />

      <div className="tours-open wrap">
        <ChapterIntro id="tours" className="tours-open__text" />
      </div>

      <CinematicTour endId="tours-end" onStateChange={onTourState} />

      <div ref={endRef} id="tours-end" data-theme="ink" data-tour-end="" tabIndex={-1} className="tours-end mk-focus-dark">
        <div className="tours-haze tours-haze--end" aria-hidden="true" />

        <div className="tours-rooms">
          <div className="tours-rooms__head" data-rise="">
            <h3 className="title title--sm">{TOUR_COPY.stills}</h3>
            <p>{TOUR_COPY.cornerLabel}</p>
          </div>
          <div data-rise="">
            <RoomSlides />
          </div>
        </div>

        <div className="wrap">
          <div className="tours-total">
            <div data-rise="">
              <p className="tours-total__label">{TOUR_COPY.totalCaption}</p>
              {/* The visible figures are aria-hidden; the sr-only sentence reads the same numbers once. */}
              <div aria-hidden="true">
                <p className="figure tours-total__figure" data-tour-end-total="">
                  {formatUSD(total)}
                </p>
                <p className="tours-total__pieces">{TOUR_COPY.piecesLine(count)}</p>
              </div>
              <p className="sr-only" data-tour-total-sentence="">
                {tourTotalSentence(cut)}
              </p>
            </div>

            <div data-rise="" className="tours-total__side">
              <p className="lede">{TOUR_COPY.disclaimer}</p>
              <div className="tours-total__actions">
                {/* Plain <a>: /tours is a rewrite to a static page (hard navigation). */}
                <a href={ctaHref} className={gold.className} style={gold.style}>
                  <span>{ctaLabel}</span>
                </a>
                <a href={TOUR_ALL_HREF} className="text-link">
                  {TOUR_COPY.secondary}
                </a>
              </div>
              <p className="tours-total__note">{TOUR_COPY.ctaNote}</p>
            </div>
          </div>

          <p className="tours-credit">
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
        </div>
      </div>
    </ChapterFrame>
  );
}
