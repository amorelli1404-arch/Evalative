// components/marketing/light/layer.ts
//
// What the visitor's light does to the page. Parts of the page only say what
// they are, with an attribute; this one place moves them all, from the same
// light (hand.ts), and only those near it:
//
//   data-tilt="5"     leans up to 5 degrees towards the light; --lx and --ly
//                     (-1 to 1) move its shadow, its edge and its foil
//   data-lit          the light falls on it, and on its neighbour's edge
//                     before it gets there (--sx, --sy in px, --s 0 to 1)
//   data-magnet       (and every button) the nearest one leans towards the
//                     pointer, up to 10px, and its label a third further
//                     (--mx, --my; evening.css)
//
// Only for a mouse or trackpad and never with reduced motion. Loaded late.

import { calm, finePointer, onHand, wake, type Hand } from "./hand";

const REACH = 70; // px around a button in which it feels the pointer
const PULL = 10;
const GLOW = 260;
const BUTTONS = ".evening .mk-btn, .cover-button";
const magnetic = (el: HTMLElement) => el.dataset.magnet !== undefined || el.classList.contains("mk-btn");

interface Part {
  el: HTMLElement;
  seen: boolean;
  /** Tilt (degrees), pull (px) and their speeds. */
  a: number;
  b: number;
  va: number;
  vb: number;
  s: number;
}

const damp = (at: number, speed: number, to: number, dt: number, stiff: number, damping: number): [number, number] => {
  // Two half steps keep the spring stable on slow frames.
  for (let i = 0; i < 2; i++) {
    speed += ((to - at) * stiff - speed * damping) * (dt / 2);
    at += speed * (dt / 2);
  }
  return [at, speed];
};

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
    root.querySelectorAll<HTMLElement>(`[data-tilt], [data-lit], [data-magnet], ${BUTTONS}`).forEach((el) => {
      if (parts.has(el)) return;
      parts.set(el, { el, seen: false, a: 0, b: 0, va: 0, vb: 0, s: 0 });
      watcher.observe(el);
      if (el.dataset.tilt !== undefined && el.parentElement && !el.parentElement.style.perspective) el.parentElement.style.perspective = "1300px";
    });
    parts.forEach((_, el) => {
      if (el.isConnected) return;
      watcher.unobserve(el);
      parts.delete(el);
    });
  };
  let queued = 0;
  const changes = new MutationObserver(() => {
    if (!queued) queued = window.setTimeout(() => ((queued = 0), collect()), 200);
  });

  const step = (hand: Hand): boolean => {
    let more = false;
    const dt = Math.min(hand.dt, 0.034);
    // Reads first, then writes.
    const nearest: { part: Part | null; away: number } = { part: null, away: REACH };
    const boxes: [Part, DOMRect][] = [];
    parts.forEach((p) => {
      if (!p.seen) return;
      const r = p.el.getBoundingClientRect();
      boxes.push([p, r]);
      if (!magnetic(p.el) || hand.on < 0.5) return;
      const away = Math.hypot(Math.max(r.left - hand.toX, 0, hand.toX - r.right), Math.max(r.top - hand.toY, 0, hand.toY - r.bottom));
      if (away < nearest.away) [nearest.away, nearest.part] = [away, p];
    });

    for (const [p, r] of boxes) {
      const { el } = p;
      const x = hand.x - r.left;
      const y = hand.y - r.top;
      if (el.dataset.lit !== undefined) {
        const gap = Math.hypot(Math.max(-x, 0, x - r.width), Math.max(-y, 0, y - r.height));
        const goal = hand.on * Math.max(0, 1 - gap / 90) ** 2;
        const s = p.s + (goal - p.s) * (1 - Math.exp(-dt * (goal > p.s ? 16 : 7)));
        const next = Math.abs(s - goal) < 0.004 ? goal : s;
        if (next !== p.s || (next > 0 && gap < GLOW)) {
          el.style.setProperty("--sx", `${x.toFixed(1)}px`);
          el.style.setProperty("--sy", `${y.toFixed(1)}px`);
          el.style.setProperty("--s", next.toFixed(3));
        }
        if (next !== goal) more = true;
        p.s = next;
      }
      const tilts = el.dataset.tilt !== undefined;
      const pulls = magnetic(el);
      if (!tilts && !pulls) continue;
      let goalA = 0;
      let goalB = 0;
      if (tilts) {
        const most = Number(el.dataset.tilt) || 5;
        const over = x > -20 && y > -20 && x < r.width + 20 && y < r.height + 20 ? hand.on : 0;
        goalA = over * Math.max(-1, Math.min(1, (x / r.width) * 2 - 1)) * most;
        goalB = over * Math.max(-1, Math.min(1, (y / r.height) * 2 - 1)) * most;
        [p.a, p.va] = damp(p.a, p.va, goalA, dt, 58, 12.4);
        [p.b, p.vb] = damp(p.b, p.vb, goalB, dt, 58, 12.4);
        const angle = Math.hypot(p.a, p.b);
        // The `rotate` property: entrances keep `transform` for themselves.
        el.style.rotate = angle < 0.01 ? "" : `${(-p.b / angle).toFixed(3)} ${(p.a / angle).toFixed(3)} 0 ${angle.toFixed(2)}deg`;
        el.style.setProperty("--lx", (p.a / most).toFixed(3));
        el.style.setProperty("--ly", (p.b / most - 0.4 * (1 - Math.min(1, angle / 2))).toFixed(3));
      } else {
        if (p === nearest.part) {
          const force = 1 - Math.max(0, nearest.away - 24) / (REACH - 24);
          goalA = Math.max(-1, Math.min(1, (hand.toX - r.left - r.width / 2 + p.a) / (r.width / 2 + REACH))) * PULL * 1.2 * Math.min(1, force);
          goalB = Math.max(-1, Math.min(1, (hand.toY - r.top - r.height / 2 + p.b) / (r.height / 2 + REACH))) * PULL * 1.2 * Math.min(1, force);
        }
        [p.a, p.va] = damp(p.a, p.va, goalA, dt, 170, 26);
        [p.b, p.vb] = damp(p.b, p.vb, goalB, dt, 170, 26);
        const still = Math.abs(p.a) + Math.abs(p.b) < 0.05 && !goalA && !goalB;
        el.style.translate = still ? "" : `${p.a.toFixed(2)}px ${p.b.toFixed(2)}px`;
        el.style.setProperty("--mx", still ? "0" : p.a.toFixed(2));
        el.style.setProperty("--my", still ? "0" : p.b.toFixed(2));
      }
      if (Math.abs(goalA - p.a) + Math.abs(goalB - p.b) + (Math.abs(p.va) + Math.abs(p.vb)) * 0.05 > 0.02) more = true;
      else [p.a, p.b, p.va, p.vb] = [goalA, goalB, 0, 0];
    }
    return more;
  };

  collect();
  changes.observe(root.body, { childList: true, subtree: true });
  const off = onHand(step);
  return () => {
    off();
    changes.disconnect();
    watcher.disconnect();
    window.clearTimeout(queued);
    parts.forEach(({ el }) => {
      el.style.rotate = el.style.translate = "";
      ["--lx", "--ly", "--mx", "--my", "--sx", "--sy", "--s"].forEach((v) => el.style.removeProperty(v));
    });
  };
}
