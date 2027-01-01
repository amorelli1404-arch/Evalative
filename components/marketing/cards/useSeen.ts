"use client";

import { useEffect, type RefObject } from "react";

/**
 * Sets data-seen on the element the first time enough of it is on screen, or
 * the keyboard comes into it; its own CSS plays its entrance once. While motion is off, or without
 * JS, nothing waits for it: the CSS only holds things back under html.motion-ok.
 */
export function useSeen(ref: RefObject<HTMLElement | null>, share = 0.35) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.dataset.seen = "";
      return;
    }
    const seen = () => {
      watch.disconnect();
      el.removeEventListener("focusin", seen);
      el.dataset.seen = "";
    };
    const watch = new IntersectionObserver(
      ([e]) => {
        // Tall things on small screens never show 35% of themselves.
        if (!e.isIntersecting || (e.intersectionRatio < share && e.intersectionRect.height < window.innerHeight * 0.4)) return;
        seen();
      },
      // What lies above the window counts as seen: nothing waits, hidden, for someone who raced past it.
      { threshold: [0, 0.1, 0.2, share, 0.6], rootMargin: "1000000px 0px 0px 0px" },
    );
    watch.observe(el);
    el.addEventListener("focusin", seen);
    return () => {
      watch.disconnect();
      el.removeEventListener("focusin", seen);
    };
  }, [ref, share]);
}
