// components/marketing/light/clock.ts
//
// One clock for everything that follows the scroll: the menu, the chapter
// rail, the line in "How it works", the ring of "back to top". Each of them used
// to have its own scroll listener that measured the page after another one had
// written to it, and the browser had to work the page out three times a frame.
//
//   onScrollFrame((s) => {
//     const next = s.y > 24;            // work it out: numbers only, no layout
//     if (next === was) return;         // nothing to change
//     return () => el.dataset.x = "…";  // the change: runs after everyone has read
//   });
//
// Places on the page (track) are measured when the page's size changes, not
// when it scrolls. Without scripts, GSAP or Lenis it needs nothing: Lenis only
// tells it earlier (pulse), so these parts move in the same frame as the page.

export interface Scroll {
  /** Kept between 0 and max: where the browser lets the page bounce, that is no scrolling. */
  y: number;
  max: number;
  vh: number;
}
/** In page coordinates. */
export interface Box {
  top: number;
  height: number;
}
type Write = () => void;
type Reader = (scroll: Readonly<Scroll>, measured: boolean) => Write | void;

const now: Scroll = { y: 0, max: 0, vh: 0 };
/** The last known place. */
export const scroll: Readonly<Scroll> = now;

const readers = new Set<Reader>();
const boxes = new Map<Element, { box: Box; users: number }>();
let sizes: ResizeObserver | null = null;
let dirty = true;
let frame = 0;
let seen = 0;
let pulsed = -Infinity;
const ECHO = 60; // ms in which the browser reports the place Lenis has just set

function run(y: number) {
  window.cancelAnimationFrame(frame);
  frame = 0;
  const measured = dirty;
  if (dirty) {
    // The only place that asks the browser for layout.
    dirty = false;
    y = window.scrollY;
    now.vh = window.innerHeight;
    now.max = Math.max(0, document.documentElement.scrollHeight - now.vh);
    boxes.forEach(({ box }, el) => {
      const r = el.getBoundingClientRect();
      box.top = r.top + y;
      box.height = r.height;
    });
  }
  const to = Math.min(now.max, Math.max(0, y));
  if (!measured && to === now.y) return;
  now.y = to;
  const writes: Write[] = [];
  readers.forEach((read) => {
    const write = read(now, measured);
    if (write) writes.push(write);
  });
  writes.forEach((write) => write());
}

function queue() {
  if (!frame) frame = window.requestAnimationFrame(() => run(seen));
}

/** Something has moved without the page or a tracked part changing its size. */
export function remeasure() {
  dirty = true;
  queue();
}

/** Lenis has just moved the page (light/scroll.ts). */
export function pulse(y: number) {
  if (!readers.size) return;
  pulsed = performance.now();
  seen = y;
  run(y);
}

function moved(e: Event) {
  if (e.target !== document) return; // a list that scrolls on its own
  seen = window.scrollY; // first of all listeners (capture): nobody has written yet
  if (Math.abs(seen - now.y) < 1 && performance.now() - pulsed < ECHO) return;
  queue();
}

function start() {
  if (sizes) return;
  sizes = new ResizeObserver(remeasure);
  sizes.observe(document.body);
  boxes.forEach((_, el) => sizes!.observe(el));
  window.addEventListener("scroll", moved, { passive: true, capture: true });
  window.addEventListener("resize", remeasure, { passive: true });
}

function stop() {
  sizes?.disconnect();
  sizes = null;
  window.cancelAnimationFrame(frame);
  frame = 0;
  window.removeEventListener("scroll", moved, { capture: true });
  window.removeEventListener("resize", remeasure);
}

/** Called once in the next frame (measured: true), then in every frame in which the page scrolls. */
export function onScrollFrame(read: Reader): () => void {
  readers.add(read);
  start();
  remeasure();
  return () => {
    readers.delete(read);
    if (!readers.size) stop();
  };
}

/** The place of a part on the page. Only for parts in the flow: never a sticky one or one that is being moved. */
export function track(el: Element): { box: Readonly<Box>; release: () => void } {
  let entry = boxes.get(el);
  if (!entry) {
    entry = { box: { top: 0, height: 0 }, users: 0 };
    boxes.set(el, entry);
    sizes?.observe(el);
  }
  const mine = entry;
  mine.users += 1;
  dirty = true;
  let released = false;
  return {
    box: mine.box,
    release() {
      if (released) return;
      released = true;
      mine.users -= 1;
      if (mine.users) return;
      boxes.delete(el);
      sizes?.unobserve(el);
    },
  };
}
