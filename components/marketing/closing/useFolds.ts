"use client";

import { useEffect, type RefObject } from "react";
import { measureScenes, pressSummary } from "../page/pricing/accordion";

/** As long as the plus takes to turn (faq.css .qa__mark). */
const PACE = { duration: 320, fade: { duration: 260, easing: "ease" } };
const EASING = "cubic-bezier(0.23, 1, 0.32, 1)"; // --ease-ui, as in accordion.ts

/** A sheet of glass gets its new length at once: its foot is uncovered, or covered, at the pace of what lies on it. */
const feet = new WeakMap<HTMLElement, { fold: HTMLDetailsElement; move: Animation }>();
function moveFoot(sheet: HTMLElement, fold: HTMLDetailsElement, before: number) {
  const running = feet.get(sheet);
  if (running?.fold === fold && running.move.playState === "running") {
    running.move.reverse();
    return;
  }
  running?.move.cancel();
  const closing = fold.hasAttribute("data-closing");
  if (closing) fold.open = false; // for the length it will have
  const by = Math.abs(sheet.offsetHeight - before);
  if (closing) fold.open = true;
  if (by < 1) return;
  const radius = getComputedStyle(sheet).borderTopLeftRadius;
  const [short, long] = [by, 0].map((cut) => ({ clipPath: `inset(0 0 ${cut}px 0 round ${radius})` }));
  const move = sheet.animate(closing ? [long, short] : [short, long], { duration: PACE.duration, easing: EASING });
  feet.set(sheet, { fold, move });
}

/**
 * Lets the answers of a list (closing/Question.tsx) and single folds
 * (closing/Fold.tsx) open and shut smoothly, as the questions about
 * the plan on /pricing do. The browser itself would show and hide them at once. While an answer closes,
 * its <details> is still open and carries data-closing; a second press turns the
 * movement round from wherever it is. Where the root is a sheet of glass, its foot
 * moves along. With reduced motion the browser's own way stays.
 */
export function useFolds(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onClick = (event: MouseEvent) => {
      const summary = event.target instanceof Element ? event.target.closest("summary") : null;
      const fold = summary?.parentElement;
      if (!summary || !(fold instanceof HTMLDetailsElement)) return;
      const before = root.offsetHeight;
      pressSummary(event, summary, PACE);
      if (event.defaultPrevented && root.classList.contains("glass")) moveFoot(root, fold, before);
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
