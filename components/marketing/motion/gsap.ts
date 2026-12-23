"use client";

// components/marketing/motion/gsap.ts
//
// The ONLY module that imports GSAP and registers its plugins
// (build-spec §3.1). Every motion pattern imports from here. Never import
// this file (or GSAP) from app/layout.tsx: it must load on the homepage
// route only.
//
// GSAP 3.15.1 / @gsap/react 2.1.2 are pinned exactly in package.json.
// Licence: GSAP Standard "No Charge" License (gsap.com/standard-license),
// free for commercial use including all plugins; proprietary, not OSI.
//
// Pre-paint gate (app/layout.tsx inline head script, build-spec §3.2):
//   html.js         JS is running.
//   html.motion-ok  reduced motion is off and the failsafe has not fired;
//                   every pre-hide rule in globals.css is scoped to it.
//   html.motion-ready  added here when this module executes, but only while
//                   motion-ok is still present. If the failsafe already
//                   removed motion-ok (slow network, visitor scrolled), no
//                   pattern is ever built for the rest of the visit, so
//                   content the visitor can already read never re-hides.

import { useEffect, type DependencyList, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { MOBILE_QUERY, MOTION_QUERY } from "./tokens";

gsap.registerPlugin(useGSAP, ScrollTrigger); // useGSAP too (GSAP docs: avoids React version mismatches)
gsap.defaults({ ease: "expo.out", duration: 0.9 });

let browserSetupDone = false;

/** Elements the §3.5 pre-hide rules hide until their reveal has played. */
export const PREHIDDEN_SELECTOR = "[data-line-reveal], [data-rise], [data-numeral-roll]";
const PENDING_SELECTOR = `:is(${PREHIDDEN_SELECTOR}):not([data-motion-done])`;

function setupBrowser() {
  if (browserSetupDone || typeof window === "undefined") return;
  browserSetupDone = true;

  // No refresh on iOS address-bar show/hide.
  // Nor on "load": that is one of the two refreshes below.
  // (Without a body GSAP has no list of events yet, and the option would throw.)
  ScrollTrigger.config({ ignoreMobileResize: true, ...(document.body ? { autoRefreshEvents: "visibilitychange,resize" } : null) });

  const root = document.documentElement;
  if (root.classList.contains("motion-ok")) root.classList.add("motion-ready");

  // Reduced motion switched on mid-session: drop motion-ok live, so every
  // pre-hide rule stops applying. gsap.matchMedia() reverts the patterns
  // themselves. motion-ok is never re-added during the visit (calm wins).
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onReduceChange = () => {
    if (reduce.matches) root.classList.remove("motion-ok", "cover-stays");
  };
  onReduceChange(); // it may have been switched on before this file arrived
  try {
    reduce.addEventListener("change", onReduceChange);
  } catch {
    reduce.addListener(onReduceChange); // Safari < 14
  }

  // Keyboard focus never lands on something still hidden by a reveal
  // (WCAG 2.4.7 / 2.4.11): finish the reveal of every pending ancestor at once.
  document.addEventListener(
    "focusin",
    (e) => {
      let el = e.target instanceof Element ? e.target.closest<HTMLElement>(PENDING_SELECTOR) : null;
      while (el) {
        gsap.killTweensOf(el);
        gsap.set(el, { clearProps: "opacity,transform,visibility,clipPath" });
        markMotionDone(el);
        el = el.parentElement?.closest<HTMLElement>(PENDING_SELECTOR) ?? null;
      }
    },
    true,
  );

  // Refresh trigger positions once the page's typefaces have swapped in and after load. `true`: calls that come
  // together make one refresh, and it waits until nobody scrolls. A refresh takes the page to its top and back.
  const refresh = () => {
    ScrollTrigger.refresh(true);
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh).catch(() => undefined);
  if (document.readyState === "complete") window.setTimeout(refresh, 0);
  else window.addEventListener("load", refresh, { once: true });
}

setupBrowser();

/** True while motion patterns may be built: motion-ok (gate + failsafe) and motion-ready (GSAP arrived in time). */
export function motionAllowed(): boolean {
  if (typeof document === "undefined") return false;
  const c = document.documentElement.classList;
  return c.contains("motion-ok") && c.contains("motion-ready");
}

/** Smaller amplitudes at <=767px. Read once per pattern build. */
export function isMobileMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches;
}

/** Marks an element as finished so its pre-hide rule (globals.css) no longer applies. */
export function markMotionDone(targets: Element | Element[] | NodeListOf<Element> | null | undefined) {
  if (!targets) return;
  const list = targets instanceof Element ? [targets] : Array.from(targets);
  list.forEach((el) => el.setAttribute("data-motion-done", ""));
}

/** False for elements that generate no box (display: none on them or an ancestor). */
export function isRendered(el: Element): boolean {
  return el.getClientRects().length > 0;
}

/** Marks `root` and every pre-hidden element inside it as finished (final state, no animation). */
export function finishPrehidden(root: Element) {
  const list = Array.from(root.querySelectorAll(PREHIDDEN_SELECTOR));
  if (root.matches(PREHIDDEN_SELECTOR)) list.unshift(root);
  markMotionDone(list);
}

/** True when the element's box intersects the current viewport. */
export function isInViewport(el: Element): boolean {
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
}

export interface MotionEnv {
  mobile: boolean;
}

/**
 * Runs `build` inside gsap.matchMedia("(prefers-reduced-motion: no-preference)")
 * and useGSAP's scope, only while motionAllowed(). Under reduced motion,
 * after the failsafe, or on the server nothing is created and the
 * server-rendered (final) state stays. Switching reduced motion on mid-session
 * reverts everything that `build` created.
 */
export function useMotionPattern(
  scope: RefObject<Element | null>,
  build: (env: MotionEnv) => void | (() => void),
  dependencies: DependencyList = [],
) {
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        const root = scope.current;
        if (!motionAllowed() || !root) return;
        // Not rendered (display: none, e.g. the decisions' inline row photos from 1024px):
        // build nothing and show the final state. ScrollTrigger measures such
        // elements as 0 and re-refreshes them inside every later trigger's
        // refresh; a once-trigger among them can kill several triggers in that
        // loop, which throws ("reading 'end'") on hash or mid-page loads.
        if (!isRendered(root)) {
          finishPrehidden(root);
          return;
        }
        return build({ mobile: isMobileMotion() });
      });
      return () => mm.revert();
    },
    { scope: scope as RefObject<Element>, dependencies: [...dependencies], revertOnUpdate: true },
  );
}

/** Refreshes ScrollTrigger once after mount (for components that change layout height on mount). */
export function useScrollTriggerRefresh(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const id = window.requestAnimationFrame(() => void ScrollTrigger.refresh(true));
    return () => window.cancelAnimationFrame(id);
  }, [enabled]);
}

export { gsap, ScrollTrigger, useGSAP };
