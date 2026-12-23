// components/marketing/page/pricing/accordion.ts
//
// Opens and closes a native <details> smoothly: the billing questions, and
// through closing/useFolds.ts the lists of the homepage and /faq. The layout
// changes once; what stands around the answer then moves from its old place to
// the new one, and the answer is uncovered at the same pace, so only
// translate, clip-path and opacity are animated. A second press on the way
// turns it around.
//
// Without JS, with reduced motion or after the failsafe the browser does it.

import type { MouseEvent } from "react";
import { remeasure } from "../../light/clock";
import { motionAllowed, ScrollTrigger } from "../../motion/gsap";
import { inStep } from "../../motion/inStep";

export interface Pace {
  duration: number;
  /** Where the words fade on a pace of their own. */
  fade?: { duration: number; easing: string };
}

const EASING = "cubic-bezier(0.23, 1, 0.32, 1)"; // --ease-ui
const moving = new Map<HTMLDetailsElement, Animation[]>();

let late = 0;
/**
 * What follows on the page stands elsewhere now: its scroll scenes are measured again, once nothing slides. All of
 * them only when nobody scrolls, because the page goes to its top and back for that. Those that move with the scroll
 * (the film right below the questions) cannot wait so long: each is measured where it is.
 */
export function measureScenes() {
  window.clearTimeout(late);
  late = window.setTimeout(() => {
    if (Array.from(moving.keys()).some((item) => item.isConnected)) measureScenes();
    else {
      ScrollTrigger.getAll().forEach((scene) => {
        if (scene.vars.scrub && scene.trigger && scene.trigger.getBoundingClientRect().bottom > 0) scene.refresh();
      });
      ScrollTrigger.refresh(true);
    }
  }, 200);
}

/** The question, and everything that stands above or below it, up to the whole page. */
function around(details: HTMLElement): HTMLElement[] {
  const out = [details];
  for (let at: Element = details; at.parentElement && !at.matches(".evening"); at = at.parentElement) {
    Array.from(at.parentElement.children).forEach((el) => {
      if (el !== at && el instanceof HTMLElement) out.push(el);
    });
  }
  return out;
}

function slide(details: HTMLDetailsElement, answer: HTMLElement, { duration, fade }: Pace) {
  const underway = moving.get(details);
  if (underway) {
    details.toggleAttribute("data-closing");
    underway.forEach((a) => a.reverse());
    return;
  }

  // Where everything stands in the window, now and with the answer the other way. What stands above moves too
  // where a sticky name reaches the end of its column, or where the page gets too short to be scrolled this far.
  const closing = details.open;
  const parts = around(details);
  const places = () => parts.map((el) => el.getBoundingClientRect());
  const y = window.scrollY;
  const now = places();
  details.toggleAttribute("data-closing", closing);
  details.open = !closing;
  const then = places();
  // Only what is seen or about to be: a photo two screens further down needs no layer of its own.
  const vh = window.innerHeight;
  const near = (r: DOMRect) => r.bottom > -vh && r.top < 2 * vh;
  const moves = parts.flatMap((el, i) => {
    const by = closing ? then[i].top - now[i].top : now[i].top - then[i].top;
    if (Math.abs(by) < 0.5 || !(near(now[i]) || near(then[i]))) return [];
    // Added only to what another question is moving already: browsers run "add" on the main thread.
    const composite: CompositeOperation = getComputedStyle(el).translate === "none" ? "replace" : "add";
    return [{ el, by, composite }];
  });
  if (closing) {
    const pulled = window.scrollY !== y;
    details.open = true; // until the answer is covered
    if (pulled) window.scrollTo({ top: y, behavior: "instant" });
  }

  const timing = { duration, easing: EASING, fill: "both" } as const;
  const way = <T,>(shut: T, open: T) => (closing ? [open, shut] : [shut, open]);
  const all = [
    answer.animate(way({ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }), timing),
    answer.animate(way({ opacity: 0 }, { opacity: 1 }), { ...timing, ...fade }),
    // `translate`, not `transform`: the rows' own entrance has a transition on that one.
    ...moves.map(({ el, by, composite }) => el.animate(way({ translate: `0 ${by}px` }, { translate: "0 0" }), { ...timing, composite })),
  ];
  inStep(all);
  moving.set(details, all);
  all[0].onfinish = () => {
    moving.delete(details);
    if (details.hasAttribute("data-closing")) details.open = false;
    details.removeAttribute("data-closing");
    all.forEach((a) => a.cancel());
    remeasure(); // measured on the way, what stands below was not in its place yet
    measureScenes();
  };
}

/** A press on a <summary>. Where nothing may move, the browser goes on and does it. */
export function pressSummary(event: Pick<Event, "preventDefault">, summary: Element, pace: Pace) {
  const details = summary.parentElement;
  const answer = summary.nextElementSibling;
  if (!(details instanceof HTMLDetailsElement) || !(answer instanceof HTMLElement) || !motionAllowed() || !answer.animate) return;
  event.preventDefault();
  slide(details, answer, pace);
}

/** The click handler of a <summary>. */
export function toggleSmoothly(e: MouseEvent<HTMLElement>) {
  pressSummary(e, e.currentTarget, { duration: 460 });
}
