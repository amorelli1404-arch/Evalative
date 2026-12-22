"use client";

// components/marketing/light/BackToTop.tsx
//
// Back to the start of the page. A thin gold ring fills as one reads. It comes
// once the cover is out of sight. Where the page has a free margin (from
// 1440px) it stays there; on narrower windows it would lie over the text, so
// it comes when one scrolls back up (or reaches the end) and goes when one
// reads on. It keeps clear of the film and of the name at the end of the page.
// It moves focus to the headline.

import { useEffect, useRef, useState } from "react";
import { flyTo } from "./scroll";

export default function BackToTop() {
  const ref = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);
  const [film, setFilm] = useState(false);

  useEffect(() => {
    let queued = 0;
    let last = window.scrollY;
    let turned = last; // where the visitor last changed direction
    let up = false;
    let before = 0;
    const roomy = window.matchMedia("(min-width: 1440px)");
    const read = () => {
      queued = 0;
      const y = window.scrollY;
      const all = document.documentElement.scrollHeight - window.innerHeight;
      ref.current?.style.setProperty("--read", (all > 0 ? Math.min(1, y / all) : 0).toFixed(4));
      // When a picture above arrives the page grows and the browser moves along: that is nobody's direction.
      const grew = Math.abs(all - before) > 2;
      before = all;
      if (Math.abs(y - last) > 6) {
        if (!grew && y < last !== up) {
          up = y < last;
          turned = last;
        }
        last = y;
      }
      const name = document.querySelector(".dawn__word")?.getBoundingClientRect();
      const overName = Boolean(name) && name!.top < window.innerHeight - 8 && name!.bottom > window.innerHeight - 80;
      const back = up && turned - y > 140;
      setShown(y > window.innerHeight * 1.4 && !overName && (roomy.matches || back || y > all - 80));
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
        <circle className="to-top__read" cx="28" cy="28" r="26" pathLength="1" />
        <path className="to-top__arrow" d="M28 38V19M19.5 27.5 28 19l8.5 8.5" />
      </svg>
    </button>
  );
}
