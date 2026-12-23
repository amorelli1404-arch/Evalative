// components/marketing/page/pricing/accordion.ts
//
// Opens and closes a native <details> smoothly. The layout changes once; what
// stands below the question then moves from its old place to the new one, and
// the answer is uncovered at the same pace, so only transform, clip-path and
// opacity are animated. A second press on the way turns it around.
//
// Without JS, with reduced motion or after the failsafe the browser does it.

import type { MouseEvent } from "react";
import { motionAllowed, ScrollTrigger } from "../../motion/gsap";

const TIMING = { duration: 460, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "both" } as const;
const moving = new WeakMap<HTMLDetailsElement, Animation[]>();

/** Everything that stands below an element, down to the foot of the page. */
function below(el: Element): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (let at: Element | null = el; at && !at.matches(".evening"); at = at.parentElement) {
    for (let next = at.nextElementSibling; next; next = next.nextElementSibling) if (next instanceof HTMLElement) out.push(next);
  }
  return out;
}

/** The click handler of a <summary>. */
export function toggleSmoothly(e: MouseEvent<HTMLElement>) {
  const details = e.currentTarget.parentElement;
  const answer = e.currentTarget.nextElementSibling;
  if (!(details instanceof HTMLDetailsElement) || !(answer instanceof HTMLElement) || !motionAllowed() || !answer.animate) return;
  e.preventDefault();

  const underway = moving.get(details);
  if (underway) {
    details.toggleAttribute("data-closing");
    underway.forEach((a) => a.reverse());
    return;
  }

  const closing = details.open;
  const parts = below(details);
  const tops = () => parts.map((el) => el.getBoundingClientRect().top);
  details.open = false;
  const shut = tops();
  details.open = true;
  const gaps = tops().map((top, i) => shut[i] - top);
  details.toggleAttribute("data-closing", closing);

  const way = <T,>(from: T, to: T) => (closing ? [to, from] : [from, to]);
  const all = [answer.animate(way({ clipPath: "inset(0 0 100% 0)", opacity: 0 }, { clipPath: "inset(0 0 0% 0)", opacity: 1 }), TIMING)];
  parts.forEach((el, i) => {
    if (Math.abs(gaps[i]) < 0.5) return;
    // Added to one another: two questions can move at once.
    all.push(el.animate(way({ transform: `translateY(${gaps[i]}px)` }, { transform: "translateY(0)" }), { ...TIMING, composite: "add" }));
  });
  moving.set(details, all);
  all[0].onfinish = () => {
    if (details.hasAttribute("data-closing")) details.open = false;
    details.removeAttribute("data-closing");
    all.forEach((a) => a.cancel());
    moving.delete(details);
    ScrollTrigger.refresh();
  };
}
