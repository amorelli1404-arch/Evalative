// components/marketing/light/scroll.ts
//
// Smooth scrolling on the browser's own scrollbar (Lenis, MIT): the wheel's
// steps are smoothed, everything else (keyboard, find in page, scrollbar,
// touch, screen readers, sticky) works as always. It runs on GSAP's clock, so
// the page, its pinned film and the storm move in the same frame.
//
// flyTo() is every long jump: a chapter link, back to the top. Its length is
// capped, and the wheel or a touch takes over at once.

import { gsap, ScrollTrigger } from "../motion/gsap";
import { calm, finePointer } from "./hand";
import type Lenis from "lenis";

let lenis: Lenis | null = null;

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
    stop = () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      it.destroy();
      lenis = null;
    };
  });
  return () => stop();
}

/** Scrolls to a place on the page (an element's top, below the fixed header, or a number). Resolves on arrival. */
export function flyTo(target: HTMLElement | number, offset = -88): Promise<void> {
  const top = Math.max(0, typeof target === "number" ? target : target.getBoundingClientRect().top + window.scrollY + offset);
  const far = Math.abs(top - window.scrollY) / window.innerHeight;
  if (calm()) {
    window.scrollTo({ top, behavior: "auto" });
    return Promise.resolve();
  }
  const smooth = lenis;
  if (!smooth) {
    window.scrollTo({ top, behavior: "smooth" });
    return new Promise((done) => {
      const end = () => done();
      if ("onscrollend" in window) window.addEventListener("scrollend", end, { once: true });
      window.setTimeout(end, 1600);
    });
  }
  return new Promise((done) =>
    smooth.scrollTo(top, {
      duration: Math.min(1.9, Math.max(0.7, 0.8 + far * 0.08)),
      easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
      onComplete: () => done(),
    }),
  );
}
