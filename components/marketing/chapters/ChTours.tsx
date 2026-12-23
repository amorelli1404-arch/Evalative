"use client";

// components/marketing/chapters/ChTours.tsx
//
// Chapter 05 "See it in 3D": how the dashboard works, shown in a 3D home.
//   1. Opener: the name, the promise line and the demo tag, in the film's own
//      light (a blurred still), beside the film's first picture and the button
//      that starts the walk-through (tours/TourPreview). It is an optional
//      preview: closed until the visitor opens it (tours/useWalkThrough).
//   2. Opened, the film (motion/CinematicTour), edge to edge, driven by the
//      scroll: one price at a time, then the total. With reduced motion or
//      Save-Data the three rooms as a slide show open instead; without JS they
//      are simply there.
//   3. What follows it (#tours-end, the skip link's target): the film's total
//      beside the dashboard's (tours/TwoTotals), the way into the dashboard,
//      "Walk through it yourself" -> /tours?home=penthouse (plain <a>), and the
//      CC BY 4.0 credit. Never folded away.
//
// ChapterFrame renders no `{id}-end` sentinel here: the end block itself is
// #tours-end.

import { useRef } from "react";
import { buttonProps } from "../ui";
import CinematicTour from "../motion/CinematicTour";
import { useStaggerRise } from "../motion/StaggerRise";
import DashboardLink from "../DashboardLink";
import { dashboardHref } from "../dashboard/links";
import RoomSlides from "../tours/RoomSlides";
import TourPreview from "../tours/TourPreview";
import TwoTotals from "../tours/TwoTotals";
import { useWalkThrough } from "../tours/useWalkThrough";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import { getChapter } from "./chapters";
import { TOUR_COPY, TOUR_CREDIT, TOUR_DEMO_HREF, TOUR_SCENE } from "./tourData";
import "../tours.css";

export default function ChTours() {
  const openerRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const slidesRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const sameRef = useRef<HTMLDivElement>(null);
  // The cut: landscape until the film picks the portrait file (then 10 pieces / $63,000).
  const { open, calm, cut, onTourState, start, skip, close } = useWalkThrough({ start: startRef, slides: slidesRef, end: endRef, next: sameRef });
  useStaggerRise(openerRef);
  useStaggerRise(endRef);

  const def = getChapter("tours");
  const ctaLabel = def.cta?.label ?? TOUR_COPY.cta;
  const ctaHref = def.cta?.href ?? TOUR_DEMO_HREF;
  const gold = buttonProps("gold");

  return (
    <ChapterFrame id="tours" sentinel={false}>
      <div className="tours-haze" aria-hidden="true" />

      <div ref={openerRef} className="tours-open wrap" data-open={open ? "" : undefined}>
        <ChapterIntro id="tours" className="tours-open__text" />
        <TourPreview buttonRef={startRef} calm={calm} onStart={start} />
      </div>

      <CinematicTour open={open} endId="tours-end" onSkip={skip} onStateChange={onTourState} />

      <div ref={endRef} id="tours-end" data-theme="ink" data-tour-end="" tabIndex={-1} className="tours-end mk-focus-dark">
        <div className="tours-haze tours-haze--end" aria-hidden="true" />

        <div ref={slidesRef} className="tours-rooms" data-tour-rooms="" role="group" aria-label={TOUR_COPY.film} tabIndex={-1}>
          <div className="tours-rooms__head">
            <h3 className="title title--sm">{TOUR_COPY.stills}</h3>
            <p>{TOUR_COPY.cornerLabel}</p>
          </div>
          <RoomSlides />
        </div>

        <div className="wrap">
          {open ? (
            <div className="tours-close">
              <button type="button" className="text-link" data-tour-close="" onClick={close}>
                {TOUR_COPY.close}
              </button>
            </div>
          ) : null}

          <div ref={sameRef} className="tours-same">
            <div data-rise="" className="tours-same__head">
              <h3 className="title title--sm">
                <span>{TOUR_COPY.same[0]}</span> <span>{TOUR_COPY.same[1]}</span>
              </h3>
              <p className="lede">{TOUR_COPY.explain}</p>
            </div>
            <TwoTotals cut={cut} />
            <div data-rise="" className="tours-same__foot">
              <div className="tours-same__actions">
                <DashboardLink href={dashboardHref("financial")} className={gold.className} style={gold.style}>
                  <span>{TOUR_COPY.dashboard}</span>
                </DashboardLink>
                {/* Plain <a>: /tours is a rewrite to a static page (hard navigation). */}
                <a href={ctaHref} className="text-link">
                  {ctaLabel}
                </a>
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
