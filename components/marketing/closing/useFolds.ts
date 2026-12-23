"use client";

import { useEffect, type RefObject } from "react";
import { measureScenes, pressSummary } from "../page/pricing/accordion";

/** As long as the plus takes to turn (faq.css .qa__mark). */
const PACE = { duration: 320, fade: { duration: 260, easing: "ease" } };

/**
 * Lets the answers of a list (closing/Question.tsx) open and shut smoothly, as
 * the billing questions of /pricing do. The browser itself would show and hide
 * them at once. While an answer closes, its <details> is still open and carries
 * data-closing; a second press turns the movement round from wherever it is.
 * With reduced motion the browser's own way stays.
 */
export function useFolds(rootRef: RefObject<HTMLElement>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onClick = (event: MouseEvent) => {
      const summary = event.target instanceof Element ? event.target.closest("summary") : null;
      if (summary) pressSummary(event, summary, PACE);
    };
    root.addEventListener("click", onClick);
    // However an item was opened, what follows on the page has moved (toggle does not bubble).
    root.addEventListener("toggle", measureScenes, true);
    return () => {
      root.removeEventListener("click", onClick);
      root.removeEventListener("toggle", measureScenes, true);
    };
  }, [rootRef]);
}
