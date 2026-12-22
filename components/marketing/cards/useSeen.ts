"use client";

import { useEffect, type RefObject } from "react";

/**
 * Sets data-seen on the element the first time enough of it is on screen
 * (cards.css plays the entrance once). While motion is off, or without JS,
 * nothing waits for it: the CSS only holds things back under html.motion-ok.
 */
export function useSeen(ref: RefObject<HTMLElement>, share = 0.35) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.dataset.seen = "";
      return;
    }
    const watch = new IntersectionObserver(
      ([e]) => {
        // Tall things on small screens never show 35% of themselves.
        if (!e.isIntersecting || (e.intersectionRatio < share && e.intersectionRect.height < window.innerHeight * 0.4)) return;
        watch.disconnect();
        el.dataset.seen = "";
      },
      { threshold: [0, 0.1, 0.2, share, 0.6] },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref, share]);
}
