"use client";

// components/marketing/light/BackToTop.tsx
//
// Back to the start of the page. A thin gold ring fills as one reads. It comes
// once the cover is out of sight. Where the page has a free margin (from
// 1440px) it stays there; on narrower windows it would lie over the text, so
// it comes when one scrolls back up (or reaches the end) and goes when one
// reads on. It keeps clear of the film. It moves focus to the headline.

import { useEffect, useRef, useState } from "react";
import { onScrollFrame, remeasure } from "./clock";
import { flyTo } from "./scroll";

export default function BackToTop() {
  const ring = useRef<SVGCircleElement>(null);
  const [shown, setShown] = useState(false);
  const [film, setFilm] = useState(false);

  useEffect(() => {
    let last = -1;
    let turned = 0; // where the visitor last changed direction
    let up = false;
    let before = 0;
    let filled = -1;
    let on = false;
    let filming = false;
    const roomy = window.matchMedia("(min-width: 1440px)");
    const stop = onScrollFrame(({ y, max, vh }) => {
      if (last < 0) {
        last = turned = y;
        before = max;
      }
      // When a picture above arrives the page grows and the browser moves along: that is nobody's direction.
      const grew = Math.abs(max - before) > 2;
      before = max;
      if (Math.abs(y - last) > 6) {
        if (!grew && y < last !== up) {
          up = y < last;
          turned = last;
        }
        last = y;
      }
      const back = up && turned - y > 140;
      const next = y > vh * 1.4 && (roomy.matches || back || y > max - 80);
      const read = max > 0 ? Math.round((y / max) * 400) / 400 : 0; // a step is under half a pixel of the ring
      const fill = next && !filming && read !== filled;
      if (!fill && next === on) return;
      return () => {
        if (fill && ring.current) ring.current.style.strokeDashoffset = String(1 - (filled = read));
        if (next !== on) setShown((on = next));
      };
    });
    // The film has its own label in this corner.
    const onFilm = (e: Event) => {
      filming = Boolean((e as CustomEvent<{ active: boolean }>).detail?.active);
      setFilm(filming);
      if (!filming) remeasure(); // the ring has stood still meanwhile
    };
    window.addEventListener("evalative:cinema", onFilm);
    return () => {
      stop();
      window.removeEventListener("evalative:cinema", onFilm);
    };
  }, []);

  const there = shown && !film;
  return (
    <button
      type="button"
      className="to-top no-print"
      data-shown={there}
      data-magnet=""
      tabIndex={there ? 0 : -1}
      aria-hidden={!there}
      aria-label="Back to top"
      onClick={() => {
        void flyTo(0).then(() => {
          const title = document.querySelector<HTMLElement>("#hero-title, [data-page-title]");
          title?.setAttribute("tabindex", "-1");
          title?.focus({ preventScroll: true });
        });
      }}
    >
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <circle className="to-top__track" cx="28" cy="28" r="26" />
        <circle ref={ring} className="to-top__read" cx="28" cy="28" r="26" pathLength="1" />
        <path className="to-top__arrow" d="M28 38V19M19.5 27.5 28 19l8.5 8.5" />
      </svg>
    </button>
  );
}
