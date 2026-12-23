// components/marketing/light/scroll.ts
//
// Smooth scrolling on the browser's own scrollbar (Lenis, MIT): the wheel's
// steps are smoothed, everything else (keyboard, find in page, scrollbar,
// touch, screen readers, sticky) works as always. In each frame the page moves
// first, then everything that follows it: GSAP's scenes and the parts on the
// page's own scroll clock (clock.ts).
//
// flyTo() is every long jump: a chapter link, back to the top. Its length is
// capped, and the wheel or a touch takes over at once.

import { gsap, ScrollTrigger } from "../motion/gsap";
import { pulse } from "./clock";
import { calm, finePointer } from "./hand";
import type Lenis from "lenis";

/** What ends the wheel's glide. */
const PRESSES = ["pointerdown", "keydown", "click", "popstate"] as const;

let lenis: Lenis | null = null;
/** Set while the browser itself is scrolling somewhere because Lenis is still loading. */
let goOn: (() => void) | null = null;

/** A script that scrolls is only as smooth as the frames it gets: past this share of late ones the browser scrolls alone. */
const LATE = 0.034; // seconds
const TOO_MANY = 0.3;
let tooSlow = false;

/** Inside another site's page Safari gives scripts every second frame only; the browser's own scrolling gets them all. */
function framed(): boolean {
  try {
    void window.top!.location.href;
    return false;
  } catch {
    return true;
  }
}

/** Whether the wheel is smoothed here (a scene that follows the scroll then needs little smoothing of its own). */
export function smoothWheel(): boolean {
  return finePointer() && !calm() && !tooSlow && !framed();
}

export function startSmoothScroll(): () => void {
  if (lenis || !smoothWheel()) return () => undefined;
  let stopped = false;
  let stop = () => {
    stopped = true;
  };
  void import("lenis").then(({ default: Smooth }) => {
    if (stopped) return;
    const it = new Smooth({ lerp: 0.115, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, autoRaf: false, anchors: false, prevent: (node) => node.closest?.("[role='dialog'], [data-lenis-prevent]") !== null });
    lenis = it;
    // The time of the frame itself. GSAP's clock counts whole milliseconds, at the moment its turn comes:
    // on a fast screen the steps of an even movement would differ by a tenth and more.
    let clock = 0;
    let before = 0;
    let stalled = false;
    let frames = 0;
    let late = 0;
    const tick = () => {
      const now = Number(document.timeline?.currentTime ?? performance.now());
      const passed = Math.max(0, now - before);
      before = now;
      // After a stall the page goes on from where it is, it does not leap. Where every frame is late, time is time:
      // a jump must not take longer there.
      clock += stalled ? passed : Math.min(100, passed);
      stalled = passed > 100;
      it.raf(clock);
      if (it.isScrolling !== "smooth") {
        if (tooSlow) stop();
        return;
      }
      frames += 1;
      if (passed > LATE * 1000) late += 1;
      if (frames < 120) return;
      tooSlow = late / frames > TOO_MANY;
      frames = late = 0;
    };
    it.on("scroll", () => {
      ScrollTrigger.update();
      pulse(it.scroll);
    });
    gsap.ticker.add(tick, false, true); // before GSAP's own work: what follows the scroll follows this frame's
    // While the last turn of the wheel runs out, Lenis writes its own place in every frame: a link's jump, a key's
    // scroll, the Back button or a new page's top would be undone at once, and a button would move away under the
    // pointer. So a press ends the glide where the page stands.
    const halt = (e: Event) => {
      if (e instanceof KeyboardEvent && ["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      if (it.isScrolling === "smooth") it.reset();
    };
    PRESSES.forEach((type) => window.addEventListener(type, halt, { capture: true, passive: true }));
    stop = () => {
      PRESSES.forEach((type) => window.removeEventListener(type, halt, { capture: true }));
      gsap.ticker.remove(tick);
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
