"use client";

// components/marketing/light/BackToTop.tsx
//
// Back to the start of the evening. A paper disc with a horizon: the sun
// stands above it on the cover, sinks as one reads, and is the way back. The
// ring shows how far down the page one is. It appears once the cover is out
// of sight. Where the page has a free margin it stays; on narrower windows it
// would lie over the text, so there it comes when one scrolls up (or reaches
// the end) and goes when one reads on. It moves focus to the headline.

import { useEffect, useRef, useState } from "react";
import { flyTo } from "./scroll";

export default function BackToTop() {
  const ref = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);
  const [film, setFilm] = useState(false);

  useEffect(() => {
    let queued = 0;
    let last = window.scrollY;
    let up = false;
    let before = 0;
    const roomy = window.matchMedia("(min-width: 1400px)");
    const read = () => {
      queued = 0;
      const y = window.scrollY;
      const all = document.documentElement.scrollHeight - window.innerHeight;
      ref.current?.style.setProperty("--read", (all > 0 ? Math.min(1, y / all) : 0).toFixed(4));
      // When a picture above arrives the page grows and the browser moves along: that is nobody's direction.
      const grew = Math.abs(all - before) > 2;
      before = all;
      if (Math.abs(y - last) > 6) {
        if (!grew) up = y < last;
        last = y;
      }
      setShown(y > window.innerHeight * 1.4 && (roomy.matches || up || y > all - 80));
    };
    const onScroll = () => {
      if (!queued) queued = requestAnimationFrame(read);
    };
    read();
    // The film has its own label in this corner.
    const onFilm = (e: Event) => setFilm(Boolean((e as CustomEvent<{ active: boolean }>).detail?.active));
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("evalative:cinema", onFilm);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("evalative:cinema", onFilm);
      cancelAnimationFrame(queued);
    };
  }, []);

  const there = shown && !film;
  return (
    <button
      ref={ref}
      type="button"
      className="to-top no-print"
      data-shown={there}
      data-magnet=""
      tabIndex={there ? 0 : -1}
      aria-hidden={!there}
      onClick={() => {
        void flyTo(0).then(() => {
          const title = document.querySelector<HTMLElement>("#hero-title, [data-page-title]");
          title?.setAttribute("tabindex", "-1");
          title?.focus({ preventScroll: true });
        });
      }}
    >
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <clipPath id="to-top-sky">
          <rect x="8" y="8" width="40" height="26" />
        </clipPath>
        <circle className="to-top__track" cx="28" cy="28" r="26" />
        <circle className="to-top__read" cx="28" cy="28" r="26" pathLength="1" />
        <g clipPath="url(#to-top-sky)">
          <circle className="to-top__sun" cx="28" cy="25" r="8" />
        </g>
        <path className="to-top__horizon" d="M13 34h30M18 39h20M23 44h10" />
      </svg>
      <span className="sr-only">Back to top</span>
    </button>
  );
}
