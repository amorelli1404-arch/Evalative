// components/marketing/voxels/storm.ts
//
// The pixel storm. The page has places for houses ([data-house-slot], see
// HouseSlot.tsx). When a place scrolls in, cubes come out of the storm and
// build its house from the ground up; when it leaves, the house comes apart
// and joins the storm again, with small houses flying in it. While one reads,
// everything stands still and nothing is drawn.
//
// One canvas for the whole page, between the chapters' photos and their text
// (.storm in evening.css). It is moved along with the document rather than
// fixed to the window, so a house never slides against its place, however the
// page is scrolled.

import { hand, onHand, wake } from "../light/hand";
import { calmAt, createEngine, DISTANCE, QUIET, type Placed } from "./engine";
import type { Shape } from "./grid";
import { LIGHTS } from "./lights";
import { EXTENT, HOUSE_POSE, POSE, type HouseName, type ShapeName } from "./names";

const FLOCK: readonly HouseName[] = ["craftsman", "victorian", "farmhouse", "colonial", "brownstone", "cottage", "midcentury", "ranch"];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

interface Slot {
  el: HTMLElement;
  seed: number;
  /** What stands here, what stood here before, and how far each is built. */
  built: Map<ShapeName, number>;
  /** Seconds since the house was finished (the drone lands again). */
  since: number;
  turn: number;
}

export interface Storm {
  stop(): void;
}

export interface StormOptions {
  canvas: HTMLCanvasElement;
  /** The box the canvas is moved in: the page from the cover to the footer. */
  root: HTMLElement;
  onReady: () => void;
  /** No WebGL2, or too slow: the still pictures take over. */
  onFail: () => void;
}

/** Shapes, built in a worker (or in idle moments where there is none). */
function bakery(onShape: () => void) {
  const shapes = new Map<string, Shape | null>();
  let worker: Worker | null = null;
  let stopped = false;
  const inline = async (name: ShapeName, small: boolean) => {
    const { bake } = await import("./things");
    const run = () => {
      if (stopped) return;
      shapes.set(name + small, bake(name, small));
      onShape();
    };
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 1500 });
    else setTimeout(run, 60);
  };
  const waiting: [ShapeName, boolean][] = [];
  try {
    worker = new Worker(new URL("./bake.worker.ts", import.meta.url));
    worker.onmessage = (e: MessageEvent<{ name: ShapeName; small: boolean; shape: Shape }>) => {
      shapes.set(e.data.name + e.data.small, e.data.shape);
      onShape();
    };
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
      waiting.filter(([n, s]) => !shapes.get(n + s)).forEach(([n, s]) => void inline(n, s));
    };
  } catch {
    worker = null;
  }
  return {
    get(name: ShapeName, small = false): Shape | null {
      const have = shapes.get(name + small);
      if (have !== undefined) return have;
      shapes.set(name + small, null);
      waiting.push([name, small]);
      if (worker) worker.postMessage({ name, small });
      else void inline(name, small);
      return null;
    },
    /** Everything asked for so far has been built. */
    idle: () => Array.from(shapes.values()).every(Boolean),
    stop() {
      stopped = true;
      worker?.terminate();
    },
  };
}

/** This computer was too slow for it: the other pages of this visit begin with the still pictures. */
let tooSlow = false;

export function startStorm({ canvas, root, onReady, onFail }: StormOptions): Storm | null {
  if (tooSlow) return null;
  const engine = createEngine(canvas);
  if (!engine) return null;
  const phone = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
  const force = document.documentElement.dataset.storm === "force"; // the screenshots and tests, on a computer without a GPU

  let width = 0;
  let height = 0;
  let over = 0;
  let density = Math.min(window.devicePixelRatio || 1, phone ? 1.6 : 1.75);
  let slots: Slot[] = [];
  let texts: HTMLElement[] = [];
  const quiet: [number, number, number, number][] = [];
  const standing: [number, number, number, number][] = []; // houses that are (nearly) built
  let ready = false;
  let dead = false;
  let time = 0;
  let clock = 0;
  let gust = 0; // the storm between two places, 0 to 1
  let open = 0; // the one that blows through the cover when the page opens
  let scrolled = window.scrollY;
  let dirty = true;
  let shown = false;
  // Real time, not the steps of the springs (hand.dt is cut off when frames come late).
  let before = 0; // the last frame, 0 after a pause
  let began = 0; // when it was ready
  let late = 0; // seconds of slow frames, of late
  let drew = false; // the last frame drew a picture
  const flock = FLOCK.concat(FLOCK).slice(0, phone ? 7 : 14);

  const kitchen = bakery(() => wake());

  const collect = () => {
    const now = Array.from(root.querySelectorAll<HTMLElement>("[data-house-slot]"));
    slots = now.map((el, i) => slots.find((s) => s.el === el) ?? { el, seed: i + 1, built: new Map(), since: 0, turn: 0 });
    texts = Array.from(root.querySelectorAll<HTMLElement>("[data-quiet]"));
    wake();
  };

  const size = () => {
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    over = Math.round(height * (phone ? 0.3 : 0.12));
    const tall = height + over * 2;
    // Never more pixels than a laptop screen has.
    const most = phone ? 2_600_000 : 4_200_000;
    const d = Math.min(density, Math.sqrt(most / (width * tall)));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${tall}px`;
    engine.resize(width, tall, d);
    dirty = true;
    wake();
  };

  const placed: Placed[] = [];

  const step = (): boolean => {
    const now = performance.now();
    const seen = !document.hidden; // Firefox goes on calling a hidden tab, ever more slowly
    const more = frame(before && seen ? (now - before) / 1000 : 0, now - began > 1200);
    before = more && seen ? now : 0;
    return more;
  };

  /** `gap`: real seconds since the last frame, 0 after a pause. `settled`: the page has had time to load. */
  const frame = (gap: number, settled: boolean): boolean => {
    if (dead) return false;
    // The last picture took too long, again and again: fewer pixels first, then the still pictures.
    if (drew && gap && settled && ready && !force) {
      late = gap > 0.045 ? late + Math.min(gap, 0.4) : Math.max(0, late - gap / 2);
      if (late > 1.1) {
        late = 0;
        // A third of the pixels helps a little, not a lot.
        if (density > 0.8 && gap < 0.13) {
          density *= 0.6;
          size();
        } else {
          tooSlow = true;
          stop();
          onFail();
          return false;
        }
      }
    }
    drew = false;
    const dt = hand.dt;
    const y = window.scrollY;
    const moving = Math.abs(y - scrolled) > 0.5;
    scrolled = y;
    const top = root.getBoundingClientRect().top;
    clock += dt;

    let busy = false;
    let wild = 0;
    placed.length = 0;
    quiet.length = 0;
    standing.length = 0;
    for (const el of texts) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -over || r.top > height + over || !r.width || quiet.length >= QUIET) continue;
      quiet.push([r.left + r.width / 2 - width / 2, height / 2 - r.top - r.height / 2, r.width / 2 + 6, r.height / 2 + 6]);
    }

    for (const slot of slots) {
      const r = slot.el.getBoundingClientRect();
      if (!r.width) continue;
      const name = slot.el.dataset.houseSlot as ShapeName;
      const far = r.bottom < -height * 0.8 || r.top > height * 1.9;
      if (far && !Array.from(slot.built.values()).some((g) => g > 0)) {
        if (r.top < height * 4 && r.bottom > -height * 3) kitchen.get(name); // soon
        continue;
      }
      const middle = r.top + r.height / 2;
      // Built on the way in, apart on the way out. Places on the first screen stand from the start.
      const early = slot.el.dataset.houseEarly !== undefined;
      let wanted = Math.min(early ? 1 : smooth(height * 1.12, height * 0.66, middle), smooth(-height * 0.16, height * 0.2, middle));
      if (early && !ready) wanted = 0;
      const shape = kitchen.get(name);
      if (!slot.built.has(name)) slot.built.set(name, 0);

      slot.built.forEach((g, which) => {
        const swap = which !== name;
        const goal = swap ? 0 : shape ? wanted : 0;
        const rate = swap || slot.built.size > 1 ? 2.6 : early && clock < 5 ? 1.5 : 5.5;
        let next = g + (goal - g) * (1 - Math.exp(-dt * rate));
        if (Math.abs(goal - next) < 0.002) next = goal;
        if (next !== g) busy = true;
        if (swap && next === 0) {
          slot.built.delete(which);
          return;
        }
        slot.built.set(which, next);
        if (!swap) wild = Math.max(wild, 4 * next * (1 - next));
        const body = kitchen.get(which);
        if (next <= 0.002 || !body) return;

        const [yaw, pitch] = POSE[which] ?? HOUSE_POSE;
        const [ew, eh, ed] = EXTENT[which];
        const lean = slot.el.dataset.houseYaw ? Number(slot.el.dataset.houseYaw) : 0;
        // It turns a little with the page, and towards the light.
        const near = clamp(1 - Math.hypot(hand.x - (r.left + r.width / 2), hand.y - middle) / (r.width * 1.4)) * hand.on;
        const aim = near * clamp((hand.x - (r.left + r.width / 2)) / r.width, -0.5, 0.5) * 0.5;
        slot.turn += (aim - slot.turn) * (1 - Math.exp(-dt * 5));
        if (Math.abs(aim - slot.turn) > 0.002) busy = true;
        const a = yaw + lean + slot.turn + clamp((middle - height * 0.45) / height, -1, 1) * 0.5;
        const wide = ew * Math.abs(Math.cos(yaw + lean)) + ed * Math.abs(Math.sin(yaw + lean));
        const deep = ew * Math.abs(Math.sin(yaw + lean)) + ed * Math.abs(Math.cos(yaw + lean));
        const high = eh * Math.cos(pitch) + deep * Math.sin(pitch);
        const scale = Math.min(r.width / wide, r.height / high) * 0.97;
        const foot = r.bottom - (deep / 2) * Math.sin(pitch) * scale;
        const local = slot.built.size > 1;
        if (next > 0.7) standing.push([r.left + r.width / 2 - width / 2, height / 2 - middle, r.width * 0.32, r.height * 0.32]);
        if (which === "drone") {
          slot.since = next > 0.98 ? slot.since + dt : 0;
          if (slot.since < 6 && next > 0.5) busy = true; // it flies for a few seconds, then hovers
        }
        const lap = slot.since < 6 ? slot.since * 0.5 - (slot.since * slot.since) / 24 : 1.5;
        placed.push({
          shape: body,
          x: r.left + r.width / 2 - width / 2,
          y: height / 2 - foot,
          z: 0,
          scale,
          yaw: a,
          pitch,
          gather: next,
          light: LIGHTS[slot.el.dataset.houseLight ?? "dusk"] ?? LIGHTS.dusk,
          grain: phone ? 6 : 8.5,
          part: which === "drone" ? [Math.sin(lap * 2.1) * 5, Math.sin(lap * 4) * 1.4, Math.cos(lap * 2.1) * 4 - 4, lap * 2.4] : undefined,
          // On the cover it stays low, so that the word is never covered.
          storm: early ? [r.left + r.width / 2 - width / 2, -height * 0.24, width * 0.5, height * 0.26] : local ? [r.left + r.width / 2 - width / 2, height / 2 - middle, r.width * 0.72, r.height * 0.55] : undefined,
          seed: slot.seed + (swap ? 0.5 : 0),
          evening: local ? 0.75 : 1,
          shadow: Number(slot.el.dataset.houseShadow ?? 0.55),
        });
      });
    }

    // The houses that fly: they come from outside the window when the storm rises, and leave with it.
    open = ready ? Math.max(0, open - dt / 5.2) : 0;
    const wind = Math.max(wild > 0.12 ? smooth(0.12, 0.8, wild) : 0, open > 0 ? smooth(0, 0.35, open) * smooth(1, 0.8, open) : 0);
    gust += (wind - gust) * (1 - Math.exp(-dt * (wind > gust ? 3.4 : 2)));
    if (gust < 0.004 && wind === 0) {
      // One more picture without them: nothing may stay behind when the drawing stops.
      if (gust > 0) dirty = true;
      gust = 0;
    }
    if (gust > 0 || open > 0) busy = true;
    if (!ready) flock.forEach((name) => kitchen.get(name, true));
    if (busy || moving) time += dt;
    if (gust > 0) {
      const hour = placed[0]?.light ?? LIGHTS.sunset;
      const cover = open > 0 || scrolled < height * 0.4;
      flock.forEach((name, i) => {
        if (cover && i > 6) return;
        const body = kitchen.get(name, true);
        if (!body) return;
        const h1 = (i * 0.6180339) % 1, h2 = (i * 0.7548776) % 1, h3 = (i * 0.5698402) % 1;
        const angle = h1 * 6.2832 + time * (0.34 + h2 * 0.3);
        const reach = (0.42 + h3 * 0.42) * (1 + (1 - gust) * 1.5);
        const depth = Math.sin(angle);
        const x = Math.cos(angle) * reach * width * 0.78;
        const at = (h2 - 0.42) * height * (cover ? 0.5 : 0.86) * (1 + (1 - gust)) + depth * height * 0.1 + Math.sin(time * 0.9 + i) * 14 - (cover ? height * 0.12 : 0);
        const z = depth * 420 - 160;
        const seen = DISTANCE / (DISTANCE - z);
        const size = (phone ? 1.7 : 2.9) + h3 * (phone ? 1.1 : 2.6);
        // It is gone before its edge reaches a line of text, or a house that stands.
        const room = size * 34 * seen;
        // As the storm dies down they shrink away.
        const free = Math.min(1, gust / 0.25) * Math.min(calmAt(quiet, x * seen, at * seen, room + 40), calmAt(standing, x * seen, at * seen, room + 20));
        if (free < 0.05) return;
        placed.push({
          shape: body,
          x,
          y: at,
          z,
          scale: size * free,
          // They sway like leaves, but always show their front door.
          yaw: HOUSE_POSE[0] + Math.sin(time * 0.55 + i * 1.7) * 0.7,
          pitch: 0.26 + Math.sin(time * 0.8 + i * 2) * 0.24,
          roll: Math.cos(time * 0.7 + i) * 0.26,
          gather: 1,
          light: hour,
          grain: 6,
          seed: 20 + i,
        });
      });
    }

    const lit = placed.length > 0 && hand.on > 0.01 && Math.abs(hand.x - hand.toX) + Math.abs(hand.y - hand.toY) > 0.3;
    if ((busy || moving || lit || dirty) && (placed.length > 0 || shown)) {
      canvas.style.transform = `translate3d(0, ${Math.round((-top - over) * 100) / 100}px, 0)`;
      engine.draw(
        {
          width,
          height,
          over,
          time,
          pointer: [hand.x - width / 2, height / 2 - hand.y, hand.on * 1.5],
          storm: [0, 0, width * 0.62, height * 0.56],
          quiet,
        },
        placed,
      );
      shown = placed.length > 0;
      dirty = false;
      drew = true;
    }
    if (!ready && (kitchen.idle() || clock > 2.5)) {
      ready = true;
      began = performance.now();
      open = window.scrollY < height * 0.5 ? 1 : 0;
      onReady();
      return true;
    }
    return busy || moving || !ready;
  };

  const off = onHand(step);
  const nudge = () => wake();
  const lost = (e: Event) => {
    e.preventDefault();
    stop();
    onFail();
  };
  const observer = new MutationObserver(collect);
  const stretch = new ResizeObserver(size);

  function stop() {
    if (dead) return;
    dead = true;
    off();
    observer.disconnect();
    stretch.disconnect();
    window.removeEventListener("scroll", nudge);
    window.removeEventListener("resize", size);
    canvas.removeEventListener("webglcontextlost", lost);
    kitchen.stop();
    engine?.dispose();
  }

  window.addEventListener("scroll", nudge, { passive: true });
  window.addEventListener("resize", size);
  canvas.addEventListener("webglcontextlost", lost);
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-house-slot"] });
  stretch.observe(root);
  size();
  collect();
  return { stop };
}
