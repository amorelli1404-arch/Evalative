"use client";

// components/marketing/chapters/ChFlight.tsx
//
// Chapter "The 3D flight": the way into the flight, a page of its own (/flight,
// public/flight). The name and what it is, then the stage: a house whose door
// opens while the page scrolls, all of it one link (flight/FlightStage).

import FlightStage from "../flight/FlightStage";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";

export default function ChFlight() {
  return (
    <ChapterFrame id="flight" className="flight">
      {/* Alias for old /#tours links. */}
      <span id="tours" aria-hidden="true" className="absolute top-0" />
      <ChapterIntro id="flight" className="flight__in" />
      <FlightStage href="/flight#start" label="Start the flight" />
    </ChapterFrame>
  );
}
