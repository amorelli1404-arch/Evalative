"use client";

/**
 * components/PressKeeper.tsx
 *
 * A press counts for what was under it when it began. The browser only clicks
 * a link or button if it is still under the pointer on release, and one that
 * is gliding in with its chapter may have left by then: the press would do
 * nothing. Here it is given to the link after all. Nothing else is touched: a
 * pointer that moved away, a long press, or something that stood still is left
 * to the browser. Draws nothing.
 *
 * A press can begin before React has taken over the page, and the entrances
 * start just after: a line of script in the page notes that first one.
 */

import { useEffect } from "react";

const PRESSABLE = "a[href], button:not(:disabled), summary";
/** Further than this the pointer itself has moved: the visitor thought better of it, or is dragging. */
const SAME_PLACE_PX = 10;
const LONGEST_PRESS_MS = 1500;
/** The browser's own click for the same press comes right after the release; on a touch screen a little later. */
const OWN_CLICK_MS = 400;

interface Press {
  element: HTMLElement;
  box: DOMRect;
  x: number;
  y: number;
  at: number;
}

/** What `begin` below notes, for a press that is older than it. */
const EARLY_SCRIPT =
  "addEventListener('pointerdown',window.notePress=function(e){" +
  `var t=e.target,l=t&&t.closest&&t.closest('${PRESSABLE}');` +
  "window.earlyPress=l&&e.isPrimary&&e.button===0?{element:l,box:l.getBoundingClientRect(),x:e.clientX,y:e.clientY,at:e.timeStamp}:null},{capture:true,passive:true})";

type EarlyWindow = Window & { earlyPress?: Press | null; notePress?: (event: PointerEvent) => void };

/** The press that may be under way already. From here on `begin` does the noting. */
function takeEarlyPress(): Press | null {
  const early = window as EarlyWindow;
  const press = early.earlyPress ?? null;
  if (early.notePress) window.removeEventListener("pointerdown", early.notePress, true);
  early.earlyPress = null;
  return press;
}

const hasMoved = ({ element, box }: Press): boolean => {
  const now = element.getBoundingClientRect();
  return Math.abs(now.left - box.left) > 1 || Math.abs(now.top - box.top) > 1;
};

function slippedAway(press: Press, { clientX, clientY, timeStamp }: PointerEvent): boolean {
  if (Math.hypot(clientX - press.x, clientY - press.y) > SAME_PLACE_PX || timeStamp - press.at > LONGEST_PRESS_MS) return false;
  if (!press.element.isConnected || !hasMoved(press)) return false;
  const under = document.elementFromPoint(clientX, clientY);
  return under === null || !press.element.contains(under);
}

export default function PressKeeper() {
  useEffect(() => {
    let press = takeEarlyPress();
    let answeredAt = -Infinity;
    const begin = (event: PointerEvent) => {
      answeredAt = -Infinity;
      const element = event.target instanceof Element ? event.target.closest<HTMLElement>(PRESSABLE) : null;
      const isPlain = event.isPrimary && event.button === 0;
      press = element && isPlain ? { element, box: element.getBoundingClientRect(), x: event.clientX, y: event.clientY, at: event.timeStamp } : null;
    };
    const end = (event: PointerEvent) => {
      const last = press;
      press = null;
      if (last === null || !slippedAway(last, event)) return;
      answeredAt = event.timeStamp;
      const { ctrlKey, metaKey, shiftKey, altKey, clientX, clientY } = event;
      last.element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, detail: 1, ctrlKey, metaKey, shiftKey, altKey, clientX, clientY }));
    };
    /** This press has had its answer: the browser's click for it would land on whatever is there now. */
    const skipOwnClick = (event: MouseEvent) => {
      if (!event.isTrusted || event.timeStamp - answeredAt > OWN_CLICK_MS) return;
      answeredAt = -Infinity;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const forget = () => { press = null; };
    window.addEventListener("pointerdown", begin, { capture: true, passive: true });
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", forget, true);
    window.addEventListener("click", skipOwnClick, true);
    return () => {
      window.removeEventListener("pointerdown", begin, true);
      window.removeEventListener("pointerup", end, true);
      window.removeEventListener("pointercancel", forget, true);
      window.removeEventListener("click", skipOwnClick, true);
    };
  }, []);
  return <script dangerouslySetInnerHTML={{ __html: EARLY_SCRIPT }} />;
}
