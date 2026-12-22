/**
 * scripts/build-house-stills.mjs
 *
 * The still pictures of the cube houses: what stands in each place
 * (components/marketing/voxels/HouseSlot.tsx) with reduced motion, without
 * JavaScript or WebGL2. Drawn by the same engine that draws them on the page.
 *
 *   node scripts/build-house-stills.mjs                       every shape, every hour
 *   node scripts/build-house-stills.mjs ranch:dusk card:night  only these
 *
 * Writes public/houses/<shape>-<hour>.webp. Needs the project's own dev
 * dependencies (esbuild comes with vitest, playwright, sharp).
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = process.env.OUT ?? path.join(root, "public/houses");
const HOURS = ["dusk", "night", "dawn"];
const WIDE = 860;

const code = await build({
  stdin: {
    resolveDir: path.join(root, "components/marketing/voxels"),
    loader: "ts",
    contents: `
      import { bake } from "./things";
      import { createEngine } from "./engine";
      import { LIGHTS } from "./lights";
      import { EXTENT, HOUSE_POSE, POSE } from "./names";
      window.SHAPES = Object.keys(EXTENT);
      window.still = (name, hour, wide) => {
        const [yaw, pitch] = POSE[name] ?? HOUSE_POSE;
        const [ew, eh, ed] = EXTENT[name];
        const across = ew * Math.abs(Math.cos(yaw)) + ed * Math.abs(Math.sin(yaw));
        const deep = ew * Math.abs(Math.sin(yaw)) + ed * Math.abs(Math.cos(yaw));
        const high = eh * Math.cos(pitch) + deep * Math.sin(pitch);
        const scale = (wide * 0.8) / across; // room for the shadow all round
        const w = wide, h = Math.ceil(high * scale + wide * 0.2);
        const canvas = document.createElement("canvas");
        canvas.style.cssText = "position:absolute;left:0;top:0;width:" + w + "px;height:" + h + "px";
        document.body.replaceChildren(canvas);
        const engine = createEngine(canvas);
        engine.resize(w, h, 1);
        engine.draw(
          { width: w, height: h, over: 0, time: 0, pointer: [0, 0, 0], storm: [0, 0, w, h], quiet: [] },
          [{ shape: bake(name), x: 0, y: -h / 2 + (deep / 2) * Math.sin(pitch) * scale + wide * 0.12, z: 0, scale, yaw, pitch, gather: 1, light: LIGHTS[hour], grain: 8, seed: 1, shadow: 0.55 }],
        );
        const url = canvas.toDataURL("image/png");
        engine.dispose();
        return url;
      };`,
  },
  bundle: true,
  format: "iife",
  write: false,
});

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: WIDE, height: 900 } });
await page.setContent("<body></body>");
await page.addScriptTag({ content: code.outputFiles[0].text });
const wanted = process.argv.length > 2 ? process.argv.slice(2).map((a) => a.split(":")) : (await page.evaluate(() => window.SHAPES)).flatMap((s) => HOURS.map((h) => [s, h]));
await mkdir(out, { recursive: true });
let bytes = 0;
for (const [shape, hour] of wanted) {
  const url = await page.evaluate(([s, h, w]) => window.still(s, h, w), [shape, hour, WIDE]);
  const file = await sharp(Buffer.from(url.split(",")[1], "base64")).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 6 }).webp({ quality: 82, alphaQuality: 80, effort: 6 }).toBuffer();
  bytes += file.length;
  await writeFile(path.join(out, `${shape}-${hour}.webp`), file);
}
await browser.close();
console.log(`${wanted.length} pictures, ${Math.round(bytes / 1024)} KB`);
