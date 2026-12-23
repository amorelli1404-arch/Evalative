#!/usr/bin/env node
// scripts/build-dashboard-pictures.mjs
//
// Photographs the sample dashboard for chapter 04 of the homepage
// (components/marketing/dashboard/DashboardSample.tsx). The pictures are the
// real pages with their real figures: nothing is drawn or typed in here.
//
//   npm run build && npx next start -p 3100     # the site, in another window
//   node scripts/build-dashboard-pictures.mjs   # or --base=http://localhost:3100
//
// Writes public/dashboard/<view>-<size>.webp at twice its size on the page.
// It also writes components/marketing/dashboard/pictures.json: the figures that
// can be read in the wide pictures. e2e/samples.spec.ts fails when a page no
// longer shows one of them. Then run this again and commit all the files.
//
// Uses the Edge that comes with Windows; set BROWSER_CHANNEL for another one.

import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const sharp = require("sharp");

const base = process.argv.find((a) => a.startsWith("--base="))?.slice(7) ?? "http://localhost:3100";
const out = join(process.cwd(), "public/dashboard");

/** Window width, and the part of the page that is kept: from a little above an element, this wide and high. */
const SIZES = {
  wide: { window: 1240, left: 84, width: 1156, height: 724 },
  middle: { window: 820, left: 0, width: 820, height: 720 },
  phone: { window: 390, left: 0, width: 390, height: 560 },
};

/** Where each picture begins: the heading of the page; on a phone, the part that shows the answer. */
const VIEWS = {
  capital_decision: { search: "&decision=all", heading: "Four decisions, one set of numbers", phone: "Rent vs. buy" },
  financial: { heading: "What does this deal return at your numbers?", phone: "Results" },
  renovation: { heading: "How much of the cost comes back at sale?", phone: "Minor Kitchen Remodel" },
};
const ABOVE = { wide: 8, middle: 14, phone: 32 };

/** Every dollar amount and percentage in the text inside a part of the page, once each, as it is written there. */
const figuresIn = (page, part) =>
  page.locator("#workspace-content").evaluate((root, { x, y, width, height }) => {
    const found = new Set();
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      const inside = box.width > 1 && box.left >= x && box.right <= x + width && box.top + scrollY >= y && box.bottom + scrollY <= y + height;
      if (inside) (node.textContent.match(/\$\d[\d,]*|\d+(?:\.\d+)?%/g) ?? []).forEach((figure) => found.add(figure));
    }
    return Array.from(found);
  }, part);
const figures = {};

mkdirSync(out, { recursive: true });

/** One browser per size, side by side. In one browser the views follow one another: photographed at the same time, a picture has come out with a piece of another in it. */
await Promise.all(
  Object.entries(SIZES).map(async ([size, box]) => {
    const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? "msedge" });
    const context = await browser.newContext({ viewport: { width: box.window, height: 2600 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
    for (const [view, at] of Object.entries(VIEWS)) {
      const page = await context.newPage();
      await page.goto(`${base}/demo-dashboard-max?view=${view}${at.search ?? ""}`, { waitUntil: "load" });
      const text = size === "phone" ? at.phone : at.heading;
      const start = page.locator("#workspace-content").getByText(text, { exact: true }).locator("visible=true").first();
      await start.waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(2500); // charts and figures have settled
      const { y } = await start.boundingBox();
      const clip = { x: box.left, y: Math.round(y - ABOVE[size]), width: box.width, height: box.height };
      const shot = await page.screenshot({ fullPage: true, clip });
      if (size === "wide") figures[view] = await figuresIn(page, clip);
      const name = `${view}-${size}.webp`;
      const { size: bytes } = await sharp(shot).webp({ quality: 82, smartSubsample: true }).toFile(join(out, name));
      console.log(`${name}  ${box.width * 2}x${box.height * 2}  ${Math.round(bytes / 1024)} KB`);
      await page.close();
    }
    await browser.close();
  }),
);

const list = join(process.cwd(), "components/marketing/dashboard/pictures.json");
writeFileSync(list, `${JSON.stringify(Object.fromEntries(Object.keys(VIEWS).map((view) => [view, figures[view]])), null, 2)}\n`);
console.log(`${list}  ${Object.values(figures).flat().length} figures`);
