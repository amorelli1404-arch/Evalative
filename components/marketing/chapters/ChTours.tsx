"use client";

// components/marketing/chapters/ChTours.tsx
//
// Chapter 05 "See it in 3D": how the dashboard works, shown in a 3D home.
//   1. Opener: the name, the promise line and the demo tag, short, in the
//      film's own light (a blurred still), so that the film comes soon.
//   2. The film (motion/CinematicTour), edge to edge, driven by the scroll:
//      one price at a time, then the total.
//   3. What follows it (#tours-end, the skip link's target): the film's total
//      beside the dashboard's (tours/TwoTotals), "Walk through it yourself" ->
//      /tours?home=penthouse (plain <a>), the way into the dashboard, and the
//      CC BY 4.0 credit. Without the film (no JS, reduced motion, Save-Data)
//      the three rooms as a slide show stand in for it, before the totals.
//
// ChapterFrame renders no `{id}-end` sentinel here: the end block itself is
// #tours-end.

import { useCallback, useRef, useState } from "react";
import { buttonProps } from "../ui";
import CinematicTour, { type TourState } from "../motion/CinematicTour";
import { useStaggerRise } from "../motion/StaggerRise";
import DashboardLink from "../DashboardLink";
import { dashboardHref } from "../dashboard/links";
import RoomSlides from "../tours/RoomSlides";
import TwoTotals from "../tours/TwoTotals";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import { getChapter } from "./chapters";
import { TOUR_COPY, TOUR_CREDIT, TOUR_DEMO_HREF, TOUR_SCENE, type TourCut } from "./tourData";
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
          <div className="tours-same">
            <div data-rise="" className="tours-same__head">
              <h3 className="title">
                <span>{TOUR_COPY.same[0]}</span> <span>{TOUR_COPY.same[1]}</span>
              </h3>
              <p className="lede">{TOUR_COPY.explain}</p>
            </div>
            <TwoTotals cut={cut} />
            <div data-rise="" className="tours-same__foot">
              <div className="tours-same__actions">
                {/* Plain <a>: /tours is a rewrite to a static page (hard navigation). */}
                <a href={ctaHref} className={gold.className} style={gold.style}>
                  <span>{ctaLabel}</span>
                </a>
                <DashboardLink href={dashboardHref("financial")} className="text-link">
                  {TOUR_COPY.secondary}
                </DashboardLink>
              </div>
              <p className="tours-same__note">
                {TOUR_COPY.disclaimer} {TOUR_COPY.ctaNote}
              </p>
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
