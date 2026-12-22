"use client";

import { useEffect, type RefObject } from "react";
import { motionAllowed, ScrollTrigger } from "../motion/gsap";

/** A little longer than the transition of .qa__fold (dawn.css). */
const SHUT_AFTER = 360;

/**
 * Lets the answers of a list (closing/Question.tsx) open and shut smoothly.
 * The browser itself would show and hide them at once. data-fold="shut" is
 * the shut state while the <details> is still open, so a second click turns
 * the movement round from wherever it is. With reduced motion the browser's
 * own way stays.
 */
export function useFolds(rootRef: RefObject<HTMLElement>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const timers = new Map<HTMLDetailsElement, number>();
    let refresh = 0;

    const onClick = (event: MouseEvent) => {
      const summary = event.target instanceof Element ? event.target.closest("summary") : null;
      const item = summary?.parentElement;
      if (!(item instanceof HTMLDetailsElement) || !motionAllowed()) return;
      event.preventDefault();
      window.clearTimeout(timers.get(item));
      if (item.open && item.dataset.fold !== "shut") {
        item.dataset.fold = "shut";
        timers.set(
          item,
          window.setTimeout(() => {
            item.open = false;
            delete item.dataset.fold;
          }, SHUT_AFTER),
        );
        return;
      }
      if (!item.open) {
        item.dataset.fold = "shut";
        item.open = true;
        item.getBoundingClientRect(); // laid out shut first, or there is nothing to move from
      }
      delete item.dataset.fold;
    };
    // However an item was opened, what follows on the page has moved (toggle does not bubble).
    const onToggle = () => {
      window.clearTimeout(refresh);
      refresh = window.setTimeout(() => ScrollTrigger.refresh(), 500);
    };
    root.addEventListener("click", onClick);
    root.addEventListener("toggle", onToggle, true);
    return () => {
      window.clearTimeout(refresh);
      timers.forEach((timer) => window.clearTimeout(timer));
      root.removeEventListener("click", onClick);
      root.removeEventListener("toggle", onToggle, true);
    };
  }, [rootRef]);
}
