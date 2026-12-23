// components/marketing/flight/heat.ts
//
// The heat map inside the start button (HeatButton.tsx). A small field of
// temperatures, one cell for about 5 x 5 px: the pointer leaves heat where it
// passes, the heat spreads to its neighbours and cools, a press sends a warm
// ring outwards. Three slow, warm spots keep it alive while somebody scrolls or
// points; left alone it comes to rest after a few seconds (WCAG 2.2.2).
// The browser enlarges the small picture, which is what makes it soft.
//
// The words stand in the middle, so the middle never gets hotter than
// LABEL_CAP: up to there the light letters keep their contrast (lib/flightHeat.test.ts).
// The brightest colours are for the rim alone.
//
// It runs only while the button is on the screen and not at rest, and at half
// the frames while nobody is near.

type Rgb = readonly [number, number, number];

/** Temperature (0 to 1) and its colour, from a cold night to white heat. */
export const HEAT_STOPS: readonly (readonly [number, Rgb])[] = [
  [0, [10, 13, 36]],
  [0.2, [29, 26, 84]],
  [0.38, [92, 27, 116]],
  [0.55, [170, 32, 92]],
  [0.72, [217, 74, 28]],
  [0.87, [243, 154, 48]],
  [1, [255, 229, 166]],
];
/** The hottest the middle gets. */
export const LABEL_CAP = 0.72;

export function heatColour(at: number): Rgb {
  const v = Math.min(1, Math.max(0, at));
  for (let i = 1; i < HEAT_STOPS.length; i++) {
    const [to, b] = HEAT_STOPS[i];
    if (v > to) continue;
    const [from, a] = HEAT_STOPS[i - 1];
    const t = (v - from) / (to - from);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  return HEAT_STOPS[HEAT_STOPS.length - 1][1];
}

const CELL = 5; // px
const COOLS = 0.95; // s until a third is left
const RING = 0.9; // s
const ALIVE = 4.8; // s after the last scroll, movement or press, of which the last ones slow down
const SLOWS = 1.6; // s

/** Draws into `canvas` and listens on `button`. Returns the way to stop it. */
export function startHeat(canvas: HTMLCanvasElement, button: HTMLElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => undefined;

  const colours = new Uint32Array(256);
  const bytes = new Uint8ClampedArray(colours.buffer);
  for (let i = 0; i < 256; i++) bytes.set([...heatColour(i / 255).map(Math.round), 255], i * 4);

  let w = 0;
  let h = 0;
  let field = new Float32Array(0);
  let next = new Float32Array(0);
  let rim = new Float32Array(0); // 1 at the edge, 0 inside
  let picture: ImageData | null = null;
  let pixels = new Uint32Array(0);

  const pointer = { x: 0, y: 0, lastX: 0, lastY: 0, on: false };
  let ring: { x: number; y: number; age: number } | null = null;
  let left = 0; // warmth the visitor has left, roughly
  let frame = 0;
  let last = 0;
  let time = 0;
  let seen = false;
  let since = 0; // s since anybody scrolled, moved over it or pressed it
  let skip = false;

  const size = () => {
    // The layout size: neither the magnet nor a press changes it.
    const nextW = Math.max(8, Math.round(button.offsetWidth / CELL));
    const nextH = Math.max(8, Math.round(button.offsetHeight / CELL));
    if (nextW === w && nextH === h) return;
    w = canvas.width = nextW;
    h = canvas.height = nextH;
    field = new Float32Array(w * h);
    next = new Float32Array(w * h);
    rim = new Float32Array(w * h);
    picture = ctx.createImageData(w, h);
    pixels = new Uint32Array(picture.data.buffer);
    const r = h / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // How far inside the pill's outline.
        const cx = Math.min(Math.max(x + 0.5, r), w - r);
        const inside = r - Math.hypot(x + 0.5 - cx, y + 0.5 - r);
        rim[y * w + x] = Math.exp(-Math.max(0, inside) / (h * 0.115));
      }
    }
  };

  const warm = (x: number, y: number, radius: number, much: number) => {
    const x0 = Math.max(0, Math.floor(x - radius * 2));
    const x1 = Math.min(w - 1, Math.ceil(x + radius * 2));
    const y0 = Math.max(0, Math.floor(y - radius * 2));
    const y1 = Math.min(h - 1, Math.ceil(y + radius * 2));
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const d = ((i - x) ** 2 + (j - y) ** 2) / (radius * radius);
        const at = j * w + i;
        field[at] = Math.min(1.15, field[at] + much * Math.exp(-d * 1.6));
      }
    }
    left = 1;
  };

  const spread = (dt: number) => {
    const share = Math.min(0.8, dt * 13);
    const keep = Math.exp(-dt / COOLS);
    for (let y = 0; y < h; y++) {
      const up = y > 0 ? -w : 0;
      const down = y < h - 1 ? w : 0;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const around = (field[i + up] + field[i + down] + field[x > 0 ? i - 1 : i] + field[x < w - 1 ? i + 1 : i]) / 4;
        next[i] = (field[i] + (around - field[i]) * share) * keep;
      }
    }
    [field, next] = [next, field];
    left *= keep;
  };

  // The three spots: a wide, flat bell each, made of one row and one column.
  const spots = [
    { a: 0.34, w: 0.2, h: 0.62, much: 0.46, speed: 0.31, from: 0 },
    { a: 0.3, w: 0.15, h: 0.5, much: 0.4, speed: -0.23, from: 2.1 },
    { a: 0.42, w: 0.12, h: 0.44, much: 0.34, speed: 0.17, from: 4.4 },
  ];
  const draw = () => {
    if (!picture) return;
    const rows = spots.map((s) => {
      const x = w * (0.5 + s.a * Math.sin(time * s.speed + s.from));
      const y = h * (0.5 + 0.34 * Math.sin(time * s.speed * 1.7 + s.from * 2));
      return {
        across: Float32Array.from({ length: w }, (_, i) => s.much * Math.exp(-(((i - x) / (w * s.w)) ** 2))),
        down: Float32Array.from({ length: h }, (_, j) => Math.exp(-(((j - y) / (h * s.h)) ** 2))),
      };
    });
    const [one, two, three] = rows;
    const wave = Float32Array.from({ length: w }, (_, i) => 0.36 + 0.16 * Math.sin((i / w) * 7 - time * 0.8) + 0.08 * Math.sin((i / w) * 15 + time * 0.5));
    const front = ring ? (ring.age / RING) * w * 0.62 : 0;
    const force = ring ? 0.62 * (1 - ring.age / RING) ** 1.5 : 0;
    const thick = h * 0.3;
    for (let y = 0; y < h; y++) {
      const [d1, d2, d3] = [one.down[y], two.down[y], three.down[y]];
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const edge = rim[i];
        let v = 0.1 + one.across[x] * d1 + two.across[x] * d2 + three.across[x] * d3 + edge * wave[x] + field[i] * 0.62;
        if (ring) v += force * Math.exp(-(((Math.hypot(x - ring.x, y - ring.y) - front) / thick) ** 2));
        // Soft shoulder, so that hot areas keep their shape, and the middle's own ceiling.
        const most = LABEL_CAP + (1 - LABEL_CAP) * edge;
        v = v < most * 0.7 ? v : most * (1 - 0.3 * Math.exp(-(v / most - 0.7) / 0.3));
        pixels[i] = colours[(v * 255) | 0];
      }
    }
    ctx.putImageData(picture, 0, 0);
  };

  const tick = (now: number) => {
    // A pointer that lies still on it counts as nobody: the picture stops as it is.
    if (since > ALIVE && !ring) {
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(tick);
    const near = pointer.on || ring !== null || left > 0.04;
    skip = !near && !skip;
    if (skip) return;
    const passed = Math.max(0.001, (now - last) / 1000);
    const dt = Math.min(0.05, passed); // a slow computer takes smaller steps, but rests after the same time
    last = now;
    since += passed;
    time += dt * Math.min(1, Math.max(0, (ALIVE - since) / SLOWS));
    if (pointer.on) {
      // Along the way since the last frame: a quick hand leaves a line, not dots.
      const far = Math.hypot(pointer.x - pointer.lastX, pointer.y - pointer.lastY);
      const steps = Math.min(8, Math.max(1, Math.ceil(far / (h * 0.16))));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        warm(pointer.lastX + (pointer.x - pointer.lastX) * t, pointer.lastY + (pointer.y - pointer.lastY) * t, h * 0.34, (dt * 5.2) / Math.sqrt(steps));
      }
      [pointer.lastX, pointer.lastY] = [pointer.x, pointer.y];
    }
    if (left > 0.004) spread(dt);
    if (ring && (ring.age += dt) > RING) ring = null;
    draw();
  };
  const wake = () => {
    since = 0;
    if (!frame) run();
  };
  const run = () => {
    const should = seen && !document.hidden;
    if (should === Boolean(frame)) return;
    if (should) {
      last = performance.now() - 16;
      frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const place = (e: PointerEvent) => {
    const r = button.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
  };
  const move = (e: PointerEvent) => {
    const at = place(e);
    if (!pointer.on) [pointer.lastX, pointer.lastY] = [at.x, at.y];
    Object.assign(pointer, at, { on: true });
    wake();
  };
  const leave = () => {
    pointer.on = false;
    wake(); // it cools
  };
  const press = (e: PointerEvent) => {
    const at = place(e);
    ring = { ...at, age: 0 };
    warm(at.x, at.y, h * 0.5, 0.9);
    wake();
  };
  const focus = () => {
    if (!button.matches(":focus-visible")) return;
    ring = { x: w / 2, y: h / 2, age: 0 };
    wake();
  };

  size();
  draw(); // there before it is shown
  const sizes = new ResizeObserver(() => {
    size(); // empties the canvas
    draw();
  });
  sizes.observe(button);
  const watcher = new IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting; // the newest
    since = 0;
    run();
  });
  watcher.observe(button);
  button.addEventListener("pointermove", move, { passive: true });
  button.addEventListener("pointerdown", press, { passive: true });
  button.addEventListener("pointerleave", leave);
  button.addEventListener("pointercancel", leave);
  button.addEventListener("focus", focus);
  window.addEventListener("scroll", wake, { passive: true });
  document.addEventListener("visibilitychange", run);

  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    watcher.disconnect();
    button.removeEventListener("pointermove", move);
    button.removeEventListener("pointerdown", press);
    button.removeEventListener("pointerleave", leave);
    button.removeEventListener("pointercancel", leave);
    button.removeEventListener("focus", focus);
    window.removeEventListener("scroll", wake);
    document.removeEventListener("visibilitychange", run);
  };
}
