import { useEffect, useState, type RefObject } from "react";
import { onScrollFrame } from "../light/clock";

/**
 * components/marketing/quick-tour/useClearPlace.ts
 *
 * When the invitation has room at the foot of the screen: over the first
 * chapter only, from the moment that has covered the cover's buttons until "How
 * it works" comes up, where the tour has a link of its own, and only while
 * nothing one can press lies under it. It goes at
 * once when something does, and comes back only when the page rests, so
 * that it does not flicker past the buttons of a scroll. While the keyboard
 * is on it, it stays: hiding it would lose the reader's place.
 */

const LOOKS = 120; // ms between two looks at the page while it scrolls
const RESTS = 400; // ms without scrolling
const GAP = 10; // px kept free around it
const PRESSABLE = "a[href], button, input, select, textarea, summary, [role='button'], [tabindex='0']";

const isShown = (el: Element): boolean => getComputedStyle(el).visibility !== "hidden";

/** Anything to press under the bar, in the page or floating over it like the way back to the top. */
function liesOverControl(bar: HTMLElement, place: DOMRect): boolean {
  return Array.from(document.querySelectorAll(PRESSABLE)).some((el) => {
    if (bar.contains(el) || el.closest(".ask")) return false; // the assistant's button makes room (assistant.css)
    const box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return false;
    const isApart = box.bottom < place.top - GAP || box.top > place.bottom + GAP || box.right < place.left - GAP || box.left > place.right + GAP;
    return !isApart && isShown(el) && !el.closest(".cover-act");
  });
}

function hasRoom(bar: HTMLElement): boolean {
  if (bar.contains(document.activeElement)) return true;
  const place = bar.getBoundingClientRect();
  const first = document.querySelector(".cover-act + *")?.getBoundingClientRect();
  const steps = document.getElementById("how-it-works")?.getBoundingClientRect();
  const actions = document.querySelector(".cover-actions")?.getBoundingClientRect();
  if (!first || !steps || !actions) return false;
  // The chapter slides over the cover: from its edge on down nothing of the cover is left to press.
  const isOverOpening = first.top < place.top - GAP && steps.top > window.innerHeight;
  const isCoverDone = actions.bottom <= 0 || first.top <= actions.top;
  return isOverOpening && isCoverDone && !liesOverControl(bar, place);
}

export function useClearPlace(ref: RefObject<HTMLElement>, isAsking: boolean): boolean {
  const [isClear, setIsClear] = useState(false);
  useEffect(() => {
    if (!isAsking) return;
    let looked = -Infinity;
    let later = 0;
    let rest = 0;
    const look = () => {
      looked = performance.now();
      if (ref.current && !hasRoom(ref.current)) setIsClear(false);
    };
    const stop = onScrollFrame(() => {
      window.clearTimeout(rest);
      rest = window.setTimeout(() => setIsClear(ref.current !== null && hasRoom(ref.current)), RESTS);
      window.clearTimeout(later);
      if (performance.now() - looked >= LOOKS) look();
      else later = window.setTimeout(look, LOOKS);
    });
    return () => {
      stop();
      window.clearTimeout(later);
      window.clearTimeout(rest);
    };
  }, [ref, isAsking]);
  return isClear;
}
