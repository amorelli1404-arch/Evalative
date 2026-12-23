"use client";

// components/marketing/chapters/ChFlight.tsx
//
// Chapter 05 "Fly through a home": the way into the 3D flight, a page of its
// own (/flight, public/flight). The name, one large button (flight/HeatButton)
// and, under it, what happens when one presses it. No picture behind it: the
// button is the only light here.

import HeatButton from "../flight/HeatButton";
import ChapterFrame from "./ChapterFrame";
import ChapterIntro from "./ChapterIntro";
import { getChapter } from "./chapters";

export default function ChFlight() {
  const { cta } = getChapter("flight");
  return (
    <ChapterFrame id="flight" className="flight">
      {/* Alias for old /#tours links. */}
      <span id="tours" aria-hidden="true" className="absolute top-0" />
      <div className="wrap">
        <ChapterIntro
          id="flight"
          className="flight__in"
          lead={cta?.href ? <HeatButton href={cta.href} label={cta.label} /> : null}
          leadClassName="flight__start"
        />
      </div>
    </ChapterFrame>
  );
}
