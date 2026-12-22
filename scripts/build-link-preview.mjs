// scripts/build-link-preview.mjs
//
// The picture shown when a link to the site is shared (app/opengraph-image.tsx
// serves it): the cover of the homepage at 1200 x 630, from the same layers
// (public/hero/sunset-*) and the same outlines of the name. Run it again when
// one of them changes:
//
//   node scripts/build-link-preview.mjs
//
// It needs the browser of Playwright; nothing here runs in the site's build.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public/brand/link-preview.jpg");

const outlines = [...readFileSync(path.join(ROOT, "components/marketing/brand/wordmark.ts"), "utf8").matchAll(/^\s+"(M[^"]+)",$/gm)].map((m) => m[1]);
const layer = (file, type) => `data:${type};base64,${readFileSync(path.join(ROOT, "public/hero", file)).toString("base64")}`;
const box = (left, top, width, height) => `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px`;

const W = 1200;
const H = (W * 1768) / 2800;
const SUN = { x: 0.2665, y: 0.642, w: 0.3068, h: 0.4274 }; // its place in the photo, as in cover/photo.ts
const name = { w: W * 0.93, h: (W * 0.93 * 737) / 3425 };
name.left = W * 0.4922 - name.w / 2; // the E's serifs reach further out than the last e
name.top = H * 0.442 - (name.h * 725) / 737; // the line the letters stand on

const html = `<body style="margin:0;background:#120b0e;overflow:hidden">
<div style="${box(0, -52, W, H)}">
<img src="${layer("sunset-sky.jpg", "image/jpeg")}" style="${box(0, 0, W, H)}">
<img src="${layer("sunset-sun.webp", "image/webp")}" style="${box((SUN.x - SUN.w / 2) * W, (SUN.y - SUN.h / 2) * H, SUN.w * W, SUN.h * H)}">
<svg viewBox="0 -725 3425 737" style="${box(name.left, name.top, name.w, name.h)};overflow:visible">
<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="-725" y2="12"><stop offset="0" stop-color="#fffcf5"/><stop offset=".5" stop-color="#fff4e0"/><stop offset="1" stop-color="#ffd9a0"/></linearGradient></defs>
${outlines.map((d) => `<path fill="url(#g)" d="${d}"/>`).join("")}</svg>
<img src="${layer("sunset-city.webp", "image/webp")}" style="${box(0, 0, W, H)}">
</div></body>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: 630 } });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())));
const picture = await page.screenshot();
await browser.close();
await sharp(picture).jpeg({ quality: 88 }).toFile(OUT);
console.log(`${path.relative(ROOT, OUT)}: ${outlines.length} letters`);
