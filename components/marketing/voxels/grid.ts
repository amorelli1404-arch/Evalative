// components/marketing/voxels/grid.ts
//
// A small box of cells to build a house in, and the step that turns it into
// what the GPU draws: only the cells one can see, each with its colour, soft
// corner shading, the sun's shadow and the light that falls from lit windows.
// All of that is worked out once per house here, so drawing it costs nothing.

export type Rgb = readonly [number, number, number];

/** A paint: its colour, how much each cell may differ from the next, and whether it is a light. */
export interface Paint {
  rgb: Rgb;
  vary?: number;
  /** 0 to 1: gives light of its own (windows, lamps). */
  light?: number;
  /** One cell wide (palms): kept in the small version too. */
  thin?: boolean;
}

export interface Shape {
  /** Cells in use. The arrays are `size` long; the rest stays hidden. */
  used: number;
  size: number;
  /** x, y, z (cells, from the middle of the ground) and the group, + 64 when hidden. */
  place: Int8Array;
  /** r, g, b, light. */
  paint: Uint8Array;
  /** Corner shading (2 x 24 bits) and sun per face (24 bits) with the window light in the top 8. */
  shade: Uint32Array;
  /** Width, height and depth of what is built, in cells. */
  extent: [number, number, number];
}

export const HIDDEN = 64;

const FACES: readonly (readonly [number, number, number])[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
/** The two directions along each face; corners are numbered (-,-) (+,-) (+,+) (-,+). */
export const ALONG: readonly (readonly [readonly [number, number, number], readonly [number, number, number]])[] = [
  [[0, 0, -1], [0, 1, 0]],
  [[0, 0, 1], [0, 1, 0]],
  [[1, 0, 0], [0, 0, -1]],
  [[1, 0, 0], [0, 0, 1]],
  [[1, 0, 0], [0, 1, 0]],
  [[-1, 0, 0], [0, 1, 0]],
];
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

/** Where the light comes from, in the house's own directions: low, from the front left, like the sun on the cover. */
export const SUN: Rgb = (() => {
  const v = [-0.62, 0.58, 0.72];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l] as const;
})();

/** The same number for the same cell, every time. */
export function hash(x: number, y: number, z: number): number {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class Grid {
  readonly cells: Uint8Array;
  readonly paints: Paint[] = [{ rgb: [0, 0, 0] }];

  constructor(
    readonly w: number,
    readonly h: number,
    readonly d: number,
  ) {
    this.cells = new Uint8Array(w * h * d);
  }

  /** Registers a paint; the number is what `set` and `box` take. 0 is empty. */
  mix(r: number, g: number, b: number, vary = 0.05, light = 0): number {
    this.paints.push({ rgb: [r, g, b], vary, light });
    return this.paints.length - 1;
  }

  /** Takes a paint over from another grid. */
  reuse(paint: Paint): number {
    const have = this.paints.indexOf(paint);
    if (have >= 0) return have;
    this.paints.push(paint);
    return this.paints.length - 1;
  }

  at(x: number, y: number, z: number): number {
    return x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.h || z >= this.d ? 0 : this.cells[x + this.w * (z + this.d * y)];
  }

  set(x: number, y: number, z: number, c: number) {
    if (x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.h || z >= this.d) return;
    this.cells[x + this.w * (z + this.d * y)] = c;
  }

  /** Fills from the first corner to the second, both included. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number | ((x: number, y: number, z: number) => number)) {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const paint = typeof c === "number" ? c : c(x, y, z);
          if (paint >= 0) this.set(x, y, z, paint);
        }
  }

  /**
   * A gable roof over x0..x1, z0..z1 whose eaves stand on y. `along` is the
   * ridge. `wall` fills the triangles under it. Returns the ridge's height.
   */
  gable(x0: number, x1: number, z0: number, z1: number, y: number, along: "x" | "z", pitch: number, roof: number, wall: number, over = 2, thick = 2): number {
    const [a0, a1] = along === "x" ? [z0 - over, z1 + over] : [x0 - over, x1 + over];
    const [b0, b1] = along === "x" ? [x0 - over, x1 + over] : [z0 - over, z1 + over];
    let top = y;
    for (let a = a0; a <= a1; a++) {
      const rise = Math.floor((Math.min(a - a0, a1 - a) - over) * pitch);
      top = Math.max(top, y + rise + thick - 1);
      for (let b = b0; b <= b1; b++) {
        const inside = b >= b0 + over && b <= b1 - over && a >= a0 + over && a <= a1 - over;
        for (let k = 0; k < thick; k++) {
          if (along === "x") this.set(b, y + rise + k, a, roof);
          else this.set(a, y + rise + k, b, roof);
        }
        if (inside)
          for (let yy = y; yy < y + rise; yy++) {
            if (along === "x") this.set(b, yy, a, wall);
            else this.set(a, yy, b, wall);
          }
      }
    }
    return top;
  }

  /** A roof that slopes on all four sides. */
  hip(x0: number, x1: number, z0: number, z1: number, y: number, pitch: number, roof: number, over = 2): number {
    let top = y;
    for (let x = x0 - over; x <= x1 + over; x++)
      for (let z = z0 - over; z <= z1 + over; z++) {
        const rise = Math.floor(Math.min(x - x0 + over, x1 + over - x, z - z0 + over, z1 + over - z) * pitch);
        top = Math.max(top, y + rise);
        for (let k = Math.max(0, rise - 2); k <= rise; k++) this.set(x, y + k, z, roof);
      }
    return top;
  }

  /** A rounded clump of leaves. */
  clump(cx: number, cy: number, cz: number, rx: number, ry: number, c: number, rz = rx) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let z = Math.floor(cz - rz); z <= cz + rz; z++)
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
          const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2;
          if (e < 0.78 + 0.34 * hash(x, y, z) && !this.at(x, y, z)) this.set(x, y, z, c);
        }
  }

  /**
   * A window or door in a wall that faces `side`. (x, y) is its lower left
   * corner seen from outside, `depth` the wall's outermost cell. The pane is
   * split by bars every `bars` cells (0 = none).
   */
  pane(side: "front" | "left" | "right", x: number, y: number, depth: number, w: number, h: number, glass: number, frame: number, bars = 0) {
    for (let j = -1; j <= h; j++)
      for (let i = -1; i <= w; i++) {
        const edge = i < 0 || j < 0 || i === w || j === h;
        const bar = bars > 0 && ((i + 1) % (bars + 1) === 0 || j === Math.floor(h / 2));
        const c = edge || bar ? frame : glass;
        if (side === "front") this.set(x + i, y + j, depth, c);
        else this.set(depth, y + j, side === "left" ? x + i : x + w - 1 - i, c);
      }
  }

  /**
   * The cells one can see, ready to draw. `size` fixes the length of the
   * arrays (every shape in a morph has the same); `group` gives each cell its
   * group; `order` shuffles them so that a storm takes a house apart evenly.
   */
  finish(size: number, group: (x: number, y: number, z: number) => number = () => 0): Shape {
    const { w, h, d } = this;
    const seen: number[] = [];
    let minX = w, maxX = 0, maxY = 0, minZ = d, maxZ = 0;
    for (let y = 0; y < h; y++)
      for (let z = 0; z < d; z++)
        for (let x = 0; x < w; x++) {
          if (!this.at(x, y, z)) continue;
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
          maxY = Math.max(maxY, y);
          if (y === 0 ? FACES.some(([a, b, c], f) => f !== 3 && !this.at(x + a, y + b, z + c)) : FACES.some(([a, b, c]) => !this.at(x + a, y + b, z + c))) seen.push(x + w * (z + d * y));
        }
    // Even, repeatable shuffle.
    seen.sort((p, q) => hash(p, 7, 3) - hash(q, 7, 3));
    if (seen.length > size) {
      // Too many: the last ones are left out, from the underside first.
      seen.sort((p, q) => Number(p < w * d) - Number(q < w * d) || hash(p, 7, 3) - hash(q, 7, 3));
      seen.length = size;
    }

    const lamps: [number, number, number, number, number][] = [];
    for (const i of seen) {
      const c = this.paints[this.cells[i]];
      if (!c.light) continue;
      const x = i % w, z = Math.floor(i / w) % d, y = Math.floor(i / w / d);
      const f = FACES.findIndex(([a, b, e], k) => k !== 3 && !this.at(x + a, y + b, z + e));
      lamps.push([x, y, z, Math.max(0, f), c.light]);
    }

    const place = new Int8Array(size * 4);
    const paint = new Uint8Array(size * 4);
    const shade = new Uint32Array(size * 3);
    const cx = (w - 1) / 2, cz = (d - 1) / 2;

    for (let n = 0; n < size; n++) {
      const hidden = n >= seen.length;
      const i = seen[hidden ? n % Math.max(1, seen.length) : n];
      const x = i % w, z = Math.floor(i / w) % d, y = Math.floor(i / w / d);
      place.set([Math.round(x - cx), y, Math.round(z - cz), group(x, y, z) + (hidden ? HIDDEN : 0)], n * 4);

      const c = this.paints[this.cells[i]];
      const vary = 1 + (hash(x, y, z) - 0.5) * 2 * (c.vary ?? 0);
      paint.set([Math.min(255, c.rgb[0] * vary), Math.min(255, c.rgb[1] * vary), Math.min(255, c.rgb[2] * vary), Math.round((c.light ?? 0) * 255)], n * 4);

      let lo = 0, hi = 0, sun = 0;
      for (let f = 0; f < 6; f++) {
        const [nx, ny, nz] = FACES[f];
        const [u, v] = ALONG[f];
        const ox = x + nx, oy = y + ny, oz = z + nz;
        const open = !this.at(ox, oy, oz) && oy >= 0;
        for (let k = 0; k < 4; k++) {
          const [su, sv] = CORNERS[k];
          let level = 3;
          if (open) {
            const a = this.at(ox + su * u[0], oy + su * u[1], oz + su * u[2]) ? 1 : 0;
            const b = this.at(ox + sv * v[0], oy + sv * v[1], oz + sv * v[2]) ? 1 : 0;
            const e = this.at(ox + su * u[0] + sv * v[0], oy + su * u[1] + sv * v[1], oz + su * u[2] + sv * v[2]) ? 1 : 0;
            level = a && b ? 0 : 3 - a - b - e;
          }
          const bit = f * 4 + k;
          if (bit < 12) lo |= level << (bit * 2);
          else hi |= level << ((bit - 12) * 2);
        }
        const facing = nx * SUN[0] + ny * SUN[1] + nz * SUN[2];
        if (open && facing > 0) sun |= Math.round(this.lit(x + 0.5 + nx * 0.55, y + 0.5 + ny * 0.55, z + 0.5 + nz * 0.55) * 15) << (f * 4);
      }
      let warm = 0;
      for (const [lx, ly, lz, f, power] of lamps) {
        const dx = x - lx, dy = y - ly, dz = z - lz;
        const dd = dx * dx + dy * dy + dz * dz;
        if (dd > 130 || dd === 0) continue;
        const ahead = (dx * FACES[f][0] + dy * FACES[f][1] + dz * FACES[f][2]) / Math.sqrt(dd);
        if (ahead <= 0) continue;
        warm += (power * ahead) / (1 + dd * 0.16);
      }
      shade[n * 3] = lo >>> 0;
      shade[n * 3 + 1] = hi >>> 0;
      shade[n * 3 + 2] = ((Math.min(255, Math.round(warm * 64)) << 24) | sun) >>> 0;
    }
    return { used: Math.min(seen.length, size), size, place, paint, shade, extent: [maxX - minX + 1, maxY + 1, maxZ - minZ + 1] };
  }

  /** How much of the sun reaches a point: five rays, 0 to 1. */
  private lit(px: number, py: number, pz: number): number {
    let free = 0;
    for (let r = 0; r < 5; r++) {
      const j = r === 0 ? 0 : 0.11;
      const dx = SUN[0] + j * [0, 1, -1, 0.4, -0.4][r];
      const dy = SUN[1] + j * [0, 0.5, 0.5, -0.8, -0.8][r];
      const dz = SUN[2] + j * [0, -0.7, 0.7, 1, -1][r];
      let blocked = false;
      for (let t = 0.4; t < 46; t += 0.8) {
        const y = py + dy * t;
        if (y >= this.h) break;
        if (this.at(Math.floor(px + dx * t), Math.floor(y), Math.floor(pz + dz * t))) {
          blocked = true;
          break;
        }
      }
      if (!blocked) free += 0.2;
    }
    return free;
  }

  /** The same thing in coarser cubes, for the small houses in the storm. */
  small(by = 2): Grid {
    const g = new Grid(Math.ceil(this.w / by), Math.ceil(this.h / by), Math.ceil(this.d / by));
    g.paints.length = 0;
    g.paints.push(...this.paints);
    for (let y = 0; y < g.h; y++)
      for (let z = 0; z < g.d; z++)
        for (let x = 0; x < g.w; x++) {
          const votes = new Map<number, number>();
          let filled = 0, thin = 0;
          for (let a = 0; a < by; a++)
            for (let b = 0; b < by; b++)
              for (let c = 0; c < by; c++) {
                const p = this.at(x * by + a, y * by + b, z * by + c);
                if (!p) continue;
                filled++;
                if (this.paints[p].thin) thin++;
                votes.set(p, (votes.get(p) ?? 0) + (this.paints[p].light ? 1.7 : 1));
              }
          if (filled < by * by * 0.8 && thin < 2) continue;
          let best = 0, most = 0;
          votes.forEach((n, p) => {
            if (n > most) [best, most] = [p, n];
          });
          g.set(x, y, z, best);
        }
    return g;
  }
}
