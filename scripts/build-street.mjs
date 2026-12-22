/**
 * scripts/build-street.mjs
 *
 * The street at dusk that closes a chapter: the front view of the site's own
 * cube houses (components/marketing/voxels/houses.ts), as two small pictures,
 * the outlines and the lit windows. Used as masks, so the chapter's CSS
 * decides the colours (.chapter-street in components/marketing/street.css).
 *
 *   node scripts/build-street.mjs    writes public/street/{houses,windows}.svg
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { outputFiles } = await build({
  entryPoints: [path.join(root, "components/marketing/voxels/houses.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const { BUILD } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);

// Front doors to the street, tall ones apart, gaps of different width.
const ROW = [["craftsman", 5], ["victorian", 9], ["ranch", 4], ["brownstone", 0], ["brownstone", 7], ["farmhouse", 6], ["midcentury", 10], ["colonial", 5], ["cottage", 12]];
const GROUND = 3;
const high = 46;
const outline = [];
const lights = [];
let at = 0;
for (const [name, gap] of ROW) {
  const g = BUILD[name]();
  for (let x = 0; x < g.w; x++)
    for (let y = GROUND; y < g.h; y++) {
      let z = g.d - 1;
      while (z >= 0 && !g.at(x, y, z)) z--;
      if (z < 0) continue;
      const cell = [at + x, high - 1 - (y - GROUND)];
      outline.push(cell);
      if ((g.paints[g.at(x, y, z)].light ?? 0) > 0) lights.push(cell);
    }
  at += g.w + gap;
}

/** Cells to one path: runs along x, equal runs above each other joined. */
function trace(cells) {
  const rows = new Map();
  for (const [x, y] of cells) rows.set(y, (rows.get(y) ?? new Set()).add(x));
  const open = new Map();
  let d = "";
  const close = ([x, w, y, h]) => (d += `M${x} ${y}h${w}v${h}h-${w}z`);
  for (let y = 0; y <= high; y++) {
    const runs = new Set();
    const row = rows.get(y) ?? new Set();
    for (let x = 0; x < at; x++) {
      if (!row.has(x) || row.has(x - 1)) continue;
      let w = 1;
      while (row.has(x + w)) w++;
      runs.add(`${x},${w}`);
    }
    open.forEach((run, key) => {
      if (runs.has(key)) run[3]++;
      else {
        close(run);
        open.delete(key);
      }
    });
    runs.forEach((key) => {
      if (open.has(key)) return;
      const [x, w] = key.split(",").map(Number);
      open.set(key, [x, w, y, 1]);
    });
  }
  return d;
}

const svg = (d) => `<svg xmlns="http://www.w3.org/2000/svg" width="${at}" height="${high}" viewBox="0 0 ${at} ${high}" shape-rendering="crispEdges"><path d="${d}"/></svg>\n`;
const dir = path.join(root, "public/street");
await mkdir(dir, { recursive: true });
await writeFile(path.join(dir, "houses.svg"), svg(trace(outline)));
await writeFile(path.join(dir, "windows.svg"), svg(trace(lights)));
console.log(`${at} × ${high} cells, ${lights.length} lit`);
