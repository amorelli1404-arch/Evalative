// components/marketing/light/hand.ts
//
// The visitor's light. After the sun has set on the cover, the pointer is the
// only light left, and everything that reacts to it reads the same numbers
// from here: the ring around the pointer, the depth of the cover, the buttons
// that lean towards it. One listener, one spring, one frame loop, and the loop
// sleeps when nothing moves.
//
// Positions are CSS pixels in the window. Touch never moves it (a finger hides
// what it lights); the keyboard does: it goes to the control that has focus.

export interface Hand {
  /** Where the light is now (it follows with a short lag). */
  x: number;
  y: number;
  /** 0 = out, 1 = on. */
  on: number;
  /** Where it is going. */
  toX: number;
  toY: number;
  /** Seconds since the last frame. */
  dt: number;
}

export const hand: Hand = { x: 0, y: 0, on: 0, toX: 0, toY: 0, dt: 1 / 60 };

/** Return true to be called again next frame even if the light stands still. */
type Listener = (hand: Hand) => boolean | void;

const LAG = 0.13; // seconds to cover most of the way
let listeners: Listener[] = [];
let speedX = 0;
let speedY = 0;
let goal = 0;
let frame = 0;
let last = 0;
let started = false;
const LONGEST = 0.1; // seconds one frame may stand for

export function finePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}
export function calm(): boolean {
  return typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Critically damped: never overshoots, the same at any frame rate. */
function spring(at: number, speed: number, to: number, dt: number): [number, number] {
  const w = 5.4 / LAG / 2;
  const d = at - to;
  const e = Math.exp(-w * dt);
  const k = speed + w * d;
  return [to + (d + k * dt) * e, (speed - w * k * dt) * e];
}

function tick(now: number) {
  frame = 0;
  hand.dt = Math.min(LONGEST, Math.max(0.001, (now - last) / 1000));
  last = now;
  [hand.x, speedX] = spring(hand.x, speedX, hand.toX, hand.dt);
  [hand.y, speedY] = spring(hand.y, speedY, hand.toY, hand.dt);
  hand.on += (goal - hand.on) * (1 - Math.exp(-hand.dt * (goal ? 9 : 5)));
  if (Math.abs(goal - hand.on) < 0.004) hand.on = goal;
  let more = Math.abs(hand.toX - hand.x) + Math.abs(hand.toY - hand.y) > 0.05 || hand.on !== goal;
  listeners.forEach((l) => {
    if (l(hand)) more = true;
  });
  if (more) wake();
}

export function wake() {
  if (frame || !listeners.length) return;
  if (performance.now() - last > 200) last = performance.now() - 16;
  frame = requestAnimationFrame(tick);
}

function move(x: number, y: number) {
  hand.toX = x;
  hand.toY = y;
  if (hand.on < 0.02) {
    // It comes on where it is needed, it does not fly in from somewhere else.
    hand.x = x;
    hand.y = y;
    speedX = speedY = 0;
  }
  goal = 1;
  wake();
}

function start() {
  if (started) return;
  started = true;
  window.addEventListener("pointermove", (e) => e.pointerType !== "touch" && move(e.clientX, e.clientY), { passive: true });
  document.documentElement.addEventListener("pointerleave", () => {
    goal = 0;
    wake();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) goal = 0;
  });
  document.addEventListener("focusin", (e) => {
    const el = e.target as Element | null;
    if (!el?.matches?.(":focus-visible")) return;
    const r = el.getBoundingClientRect();
    if (r.width) move(r.left + r.width / 2, r.top + r.height / 2);
  });
}

/** `measures`: it asks where things are on the screen, so it comes before those that only write. */
export function onHand(listener: Listener, measures = false): () => void {
  start();
  listeners = measures ? [listener, ...listeners] : [...listeners, listener];
  wake();
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}
