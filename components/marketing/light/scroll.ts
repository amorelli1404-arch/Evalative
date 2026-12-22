// components/marketing/light/scroll.ts
//
// Smooth scrolling on the browser's own scrollbar (Lenis, MIT): the wheel's
// steps are smoothed, everything else (keyboard, find in page, scrollbar,
// touch, screen readers, sticky) works as always. It runs on GSAP's clock, so
// the page and its pinned scenes move in the same frame.
//
// flyTo() is every long jump: a chapter link, back to the top. Its length is
// capped, and the wheel or a touch takes over at once.

import { gsap, ScrollTrigger } from "../motion/gsap";
import { calm, finePointer } from "./hand";
import type Lenis from "lenis";

/** What ends the wheel's glide. */
const PRESSES = ["pointerdown", "keydown", "click"] as const;

let lenis: Lenis | null = null;
/** Set while the browser itself is scrolling somewhere because Lenis is still loading. */
let goOn: (() => void) | null = null;

export function startSmoothScroll(): () => void {
  if (lenis || calm() || !finePointer()) return () => undefined;
  let stopped = false;
  let stop = () => {
    stopped = true;
  };
  void import("lenis").then(({ default: Smooth }) => {
    if (stopped) return;
    const it = new Smooth({ lerp: 0.115, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, autoRaf: false, anchors: false, prevent: (node) => node.closest?.("[role='dialog'], [data-lenis-prevent]") !== null });
    lenis = it;
    const tick = (t: number) => it.raf(t * 1000);
    it.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // While the last turn of the wheel runs out, Lenis writes its own place in every frame: a link's jump, a key's
    // scroll or the browser's own would be undone at once, and a button would move away under the pointer. So a
    // press ends the glide where the page stands.
    const halt = (e: Event) => {
      if (e instanceof KeyboardEvent && ["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      if (it.isScrolling === "smooth") it.scrollTo(window.scrollY, { immediate: true, force: true });
    };
    PRESSES.forEach((type) => window.addEventListener(type, halt, { capture: true, passive: true }));
    stop = () => {
      PRESSES.forEach((type) => window.removeEventListener(type, halt, { capture: true }));
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      it.destroy();
      lenis = null;
    };
    // Lenis takes the scrollbar over where it stands: a jump begun just before goes on to its end.
    goOn?.();
  });
  return () => stop();
}

/** Scrolls to a place on the page (an element's top, below the fixed header, or a number). Resolves on arrival. */
export function flyTo(target: HTMLElement | number, offset = -88): Promise<void> {
  const top = Math.max(0, typeof target === "number" ? target : target.getBoundingClientRect().top + window.scrollY + offset);
  if (calm()) {
    window.scrollTo({ top, behavior: "auto" });
    return Promise.resolve();
  }
  return lenis ? glide(lenis, top) : drift(top);
}

function glide(smooth: Lenis, top: number): Promise<void> {
  const far = Math.abs(top - window.scrollY) / window.innerHeight;
  return new Promise((done) =>
    smooth.scrollTo(top, {
      duration: Math.min(1.9, Math.max(0.7, 0.8 + far * 0.08)),
      easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
      onComplete: () => done(),
    }),
  );
}

const TAKES_OVER = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * The browser's own smooth scrolling: on touch screens, and until Lenis is
 * there. While the page is still loading, measuring the pinned scenes stops it
 * halfway; then it goes on, unless the visitor has taken over.
 */
function drift(top: number): Promise<void> {
  return new Promise((done) => {
    let tries = 0;
    let late = 0;
    const start = () => {
      window.clearTimeout(late);
      late = window.setTimeout(stopped, 1600); // where there is no scrollend
      window.scrollTo({ top, behavior: "smooth" });
    };
    const finish = () => {
      window.clearTimeout(late);
      window.removeEventListener("scrollend", stopped);
      TAKES_OVER.forEach((type) => window.removeEventListener(type, finish));
      if (goOn === stopped) goOn = null;
      done();
    };
    function stopped() {
      const end = Math.min(top, document.documentElement.scrollHeight - window.innerHeight);
      if (Math.abs(window.scrollY - end) < 4 || tries++ > 4) return finish();
      if (!lenis) return start();
      const smooth = lenis;
      finish();
      void glide(smooth, top);
    }
    goOn = stopped;
    window.addEventListener("scrollend", stopped);
    TAKES_OVER.forEach((type) => window.addEventListener(type, finish, { passive: true }));
    start();
  });
}
