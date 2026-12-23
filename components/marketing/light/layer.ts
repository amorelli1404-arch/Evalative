// components/marketing/light/layer.ts
//
// What the visitor's light does to the page: of all buttons (and whatever has
// data-magnet) the nearest one leans towards the pointer, up to 10px, and its
// label a third further. A large one may ask for more: data-magnet="22" (px)
// and data-reach="150" (px around it in which it feels the pointer). This one
// place moves them all, from the same light (hand.ts), and only those near it;
// one that stands still is not touched.
//
// Only for a mouse or trackpad and never with reduced motion. Loaded late.

import { calm, finePointer, onHand, wake, type Hand } from "./hand";

const REACH = 70; // px around a button in which it feels the pointer
const PULL = 10;
const FURTHER = 0.34; // the label
const PARTS = "[data-magnet], .evening .mk-btn, .cover-button";
const magnetic = (el: HTMLElement) => el.dataset.magnet !== undefined || el.classList.contains("mk-btn");

interface Part {
  el: HTMLElement;
  pull: number;
  reach: number;
  seen: boolean;
  /** Pull (px) and its speed. */
  a: number;
  b: number;
  va: number;
  vb: number;
  still: boolean;
}

const damp = (at: number, speed: number, to: number, dt: number, stiff: number, damping: number): [number, number] => {
  // Two half steps keep the spring stable on slow frames.
  for (let i = 0; i < 2; i++) {
    speed += ((to - at) * stiff - speed * damping) * (dt / 2);
    at += speed * (dt / 2);
  }
  return [at, speed];
};

const labelsOf = (el: HTMLElement) =>
  Array.from(el.querySelectorAll<HTMLElement>(el.classList.contains("mk-btn") ? ":scope > span" : ":scope > [data-magnet-label]"));

function lean({ el, a, b, still }: Part) {
  el.style.translate = still ? "" : `${a.toFixed(2)}px ${b.toFixed(2)}px`;
  for (const label of labelsOf(el)) label.style.translate = still ? "" : `${(a * FURTHER).toFixed(2)}px ${(b * FURTHER).toFixed(2)}px`;
}

export function startLightLayer(root: Document = document): () => void {
  if (!finePointer() || calm()) return () => undefined;
  const parts = new Map<HTMLElement, Part>();
  const watcher = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const p = parts.get(e.target as HTMLElement);
        if (p) p.seen = e.isIntersecting;
      }
      wake();
    },
    { rootMargin: "80px" },
  );
  const collect = () => {
    root.querySelectorAll<HTMLElement>(PARTS).forEach((el) => {
      if (parts.has(el) || !magnetic(el)) return;
      parts.set(el, { el, pull: Number(el.dataset.magnet) || PULL, reach: Number(el.dataset.reach) || REACH, seen: false, a: 0, b: 0, va: 0, vb: 0, still: true });
      watcher.observe(el);
    });
    parts.forEach((_, el) => {
      if (el.isConnected) return;
      watcher.unobserve(el);
      parts.delete(el);
    });
  };
  let queued = 0;
  const isElement = (n: Node) => n.nodeType === Node.ELEMENT_NODE;
  const changes = new MutationObserver((list) => {
    // A figure that counts up changes only text.
    if (queued || !list.some((r) => Array.from(r.addedNodes).some(isElement) || Array.from(r.removedNodes).some(isElement))) return;
    queued = window.setTimeout(() => ((queued = 0), collect()), 200);
  });

  const step = (hand: Hand): boolean => {
    let more = false;
    const dt = Math.min(hand.dt, 0.034);
    // Reads first, then writes.
    const nearest: { part: Part | null; away: number } = { part: null, away: 1 };
    const boxes: [Part, DOMRect][] = [];
    parts.forEach((p) => {
      if (!p.seen) return;
      const r = p.el.getBoundingClientRect();
      boxes.push([p, r]);
      if (hand.on < 0.5) return;
      const away = Math.hypot(Math.max(r.left - hand.toX, 0, hand.toX - r.right), Math.max(r.top - hand.toY, 0, hand.toY - r.bottom));
      // In shares of its own reach: beside the large button a small one still wins when the pointer is on it.
      if (away / p.reach < nearest.away) [nearest.away, nearest.part] = [away / p.reach, p];
    });

    for (const [p, r] of boxes) {
      let goalA = 0;
      let goalB = 0;
      if (p === nearest.part) {
        const force = 1 - Math.max(0, nearest.away * p.reach - 24) / (p.reach - 24);
        goalA = Math.max(-1, Math.min(1, (hand.toX - r.left - r.width / 2 + p.a) / (r.width / 2 + p.reach))) * p.pull * 1.2 * Math.min(1, force);
        goalB = Math.max(-1, Math.min(1, (hand.toY - r.top - r.height / 2 + p.b) / (r.height / 2 + p.reach))) * p.pull * 1.2 * Math.min(1, force);
      } else if (p.still) continue;
      [p.a, p.va] = damp(p.a, p.va, goalA, dt, 170, 26);
      [p.b, p.vb] = damp(p.b, p.vb, goalB, dt, 170, 26);
      if (Math.abs(goalA - p.a) + Math.abs(goalB - p.b) + (Math.abs(p.va) + Math.abs(p.vb)) * 0.05 > 0.02) more = true;
      else [p.a, p.b, p.va, p.vb] = [goalA, goalB, 0, 0];
      p.still = !goalA && !goalB && !p.a && !p.b;
      lean(p);
    }
    return more;
  };

  collect();
  changes.observe(root.body, { childList: true, subtree: true });
  const off = onHand(step, true);
  return () => {
    off();
    changes.disconnect();
    watcher.disconnect();
    window.clearTimeout(queued);
    parts.forEach((p) => lean({ ...p, still: true }));
  };
}
