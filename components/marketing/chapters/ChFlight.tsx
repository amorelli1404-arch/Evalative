"use client";

// components/marketing/chapters/ChFlight.tsx
//
// Chapter 05 "Fly through a home": the way into the 3D flight, a page of its
// own (/flight, public/flight). The name, one large button from edge to edge
// (flight/FlightButton) and, under it, what happens when one presses it.

import FlightButton from "../flight/FlightButton";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import { getChapter } from "./chapters";

export default function ChFlight() {
  const { cta } = getChapter("flight");
  return (
    <ChapterFrame id="flight" className="flight">
      {/* Alias for old /#tours links. */}
      <span id="tours" aria-hidden="true" className="absolute top-0" />
      <ChapterIntro
        id="flight"
        className="flight__in"
        lead={cta?.href ? <FlightButton href={cta.href} label={cta.label} /> : null}
        leadClassName="flight__start"
      />
    </ChapterFrame>
  );
}
