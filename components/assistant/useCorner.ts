/**
 * components/assistant/useCorner.ts
 *
 * When the round button may stand in the corner of a public page. Never over
 * anything one can press, nor over the answer on the cover. Where the page
 * has a free margin (from 1440px) it stays; on narrower windows it would lie
 * over the text, so it goes while one reads on and comes back when one scrolls
 * up, at the start and at the end, like the way back to the top.
 */

import { useEffect, useState, type RefObject } from "react";

const KEEP_CLEAR = "a[href], button, input, select, textarea, summary, [role='button'], [tabindex='0'], .cover-card";
const LOOKS = 120; // ms between two looks at the page while it scrolls
const RESTS = 350; // ms without scrolling
const SETTLES = 900; // ms more: the page may still be moving into place
const GAP = 6; // px kept free around it
const TURN = 90; // px one way before it counts as a direction

/** Whether the page has something to press, or the cover's answer, under the button. What lies on top counts. */
function liesOver(button: HTMLElement): boolean {
  const { left, top, right, bottom, width, height } = button.getBoundingClientRect();
  const xs = [left - GAP, left + width / 2, Math.min(right + GAP, window.innerWidth - 1)];
  const ys = [top - GAP, top + height / 2, Math.min(bottom + GAP, window.innerHeight - 1)];
  return xs.some((x) =>
    ys.some((y) => {
      const under = document.elementsFromPoint(x, y).find((el) => !el.closest(".ask, .to-top"));
      return under?.closest(KEEP_CLEAR) != null;
    }),
  );
}

export function useCorner(ref: RefObject<HTMLElement | null>, isWanted: boolean): boolean {
  const [isClear, setIsClear] = useState(false);

  useEffect(() => {
    if (!isWanted) return;
    const roomy = window.matchMedia("(min-width: 1440px)");
    let last = window.scrollY;
    let turned = last;
    let isDown = false;
    let looked = -Infinity;
    let timer = 0;

    const look = () => {
      looked = performance.now();
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const isReadingOn = isDown && y > 40 && y < max - 40;
      const button = ref.current;
      // While the keyboard is on it, it stays: hiding it would lose the reader's place.
      setIsClear(button !== null && (button === document.activeElement || ((roomy.matches || !isReadingOn) && !liesOver(button))));
    };
    const lookTwice = () => {
      look();
      timer = window.setTimeout(look, SETTLES);
    };
    const onScroll = () => {
      const y = window.scrollY;
      if (y > last !== isDown && Math.abs(y - turned) > TURN) isDown = y > last;
      else if (y > last === isDown) turned = y;
      last = y;
      window.clearTimeout(timer);
      if (performance.now() - looked >= LOOKS) look();
      timer = window.setTimeout(lookTwice, RESTS);
    };
    // Once the page has settled: photos and scripts still move it at first.
    timer = window.setTimeout(lookTwice, RESTS);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ref, isWanted]);

  return isWanted && isClear;
}
