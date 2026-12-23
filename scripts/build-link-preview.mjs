// scripts/build-link-preview.mjs
//
// The picture shown when a link to the site is shared (app/opengraph-image.tsx
// serves it): the cover of the homepage at 1200 x 630, from the same photo
// (public/photos/la-dawn-3000.jpg) and the same outlines of the name. Run it
// again when one of them changes:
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

const outlines = [...readFileSync(path.join(ROOT, "components/marketing/brand/outlines.ts"), "utf8").matchAll(/^\s+"(M[^"]+)",$/gm)].map((m) => m[1]);
const photo = `data:image/jpeg;base64,${readFileSync(path.join(ROOT, "public/photos/la-dawn-3000.jpg")).toString("base64")}`;
const box = (left, top, width, height) => `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px`;

// The cover's own geometry (cover/dawn-photo.css, cover/cover.css).
const W = 1200;
const H = 630;
const PHOTO = { w: W * 1.02, h: W * 1.02 * 0.69633, towers: 0.6358, city: 0.7179 };
const name = { w: W * 0.94, h: W * 0.94 * 0.2152 };
const clear = name.w * 0.035;
const skyline = 58 + name.w * 0.2117 + clear;
const top = skyline - PHOTO.h * PHOTO.towers;

const html = `<body style="margin:0;background:#120b0e;overflow:hidden">
<img src="${photo}" style="${box((W - PHOTO.w) / 2, top, PHOTO.w, PHOTO.h)}">
<div style="${box(0, top + PHOTO.h * PHOTO.city, W, PHOTO.h * (1 - PHOTO.city) + 2)};background:linear-gradient(180deg,rgb(18 11 14/0),rgb(18 11 14/.3) 40%,rgb(18 11 14/.75) 100%)"></div>
<svg viewBox="0 -725 3425 737" style="${box((W - name.w) / 2, skyline - clear - name.w * 0.2117, name.w, name.h)};overflow:visible">
<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="-170" y2="8"><stop offset="0" stop-color="#152466"/><stop offset=".5" stop-color="#152466" stop-opacity=".95"/><stop offset="1" stop-color="#152466" stop-opacity=".78"/></linearGradient></defs>
${outlines.map((d) => `<path fill="url(#g)" d="${d}"/>`).join("")}</svg>
</body>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())));
const picture = await page.screenshot();
await browser.close();
await sharp(picture).jpeg({ quality: 88 }).toFile(OUT);
console.log(`${path.relative(ROOT, OUT)}: ${outlines.length} letters`);
