#!/usr/bin/env node
// scripts/build-dashboard-pictures.mjs
//
// Photographs the sample dashboard for "The dashboard" on the homepage
// (components/marketing/dashboard/DashboardSample.tsx). The pictures are the
// real pages with their real figures: nothing is drawn or typed in here.
//
//   npm run build && npx next start -p 3100     # the site, in another window
//   node scripts/build-dashboard-pictures.mjs   # or --base=http://localhost:3100
//
// Writes public/pictures/<view>-<size>.webp at twice its size on the page.
// It also writes components/marketing/dashboard/pictures.json: the figures that
// can be read in the wide pictures. e2e/samples.spec.ts fails when a page no
// longer shows one of them. Then run this again and commit all the files.
//
// Uses the Edge that comes with Windows. Set BROWSER_CHANNEL for another one, or
// BROWSER_PATH for the program file of a browser.

import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const sharp = require("sharp");

const base = process.argv.find((a) => a.startsWith("--base="))?.slice(7) ?? "http://localhost:3100";
const out = join(process.cwd(), "public/pictures");

/** Window width, and the part of the page that is kept: from a little above an element, this wide and high. */
const SIZES = {
  wide: { window: 1240, left: 84, width: 1156, height: 528 },
  middle: { window: 820, left: 0, width: 820, height: 670 },
  phone: { window: 340, left: 0, width: 340, height: 560 }, // as wide as it is shown at 390, so its letters keep their size
};

const SAMPLE_HOME = "18 Sample Lane";
const content = (page) => page.locator("#workspace-content");
const visible = (locator) => locator.locator("visible=true").first();

/** Opens the valuation of the sample home at the figures of its range. */
async function openRange(page) {
  await visible(content(page).getByRole("button", { name: SAMPLE_HOME, exact: true })).click();
  await page.getByRole("navigation", { name: "Steps of the valuation" }).getByRole("button", { name: /^Value range/ }).click();
}

/** A phone has room for less, so there the pipeline starts at the sample home, just inside its own row. */
const listingsStart = (page, size) =>
  size === "phone"
    ? content(page).getByRole("table", { name: "Listings" }).getByRole("button", { name: SAMPLE_HOME, exact: true })
    : content(page).getByRole("group", { name: "Show listings by stage" });

/** The home, with the value range and the recommended price under it. The homepage says itself that it is a sample. */
const presentationStart = (page) =>
  content(page).getByRole("article", { name: `Listing presentation, ${SAMPLE_HOME}` }).getByText("Listing presentation", { exact: true });

/** The list of what is due on the dashboard's first page. */
const todayStart = (page) => content(page).getByRole("heading", { level: 2, name: "Today", exact: true });

/** The first of what one could act on. */
const opportunitiesStart = (page) => content(page).getByText("Review the price", { exact: true });

/**
 * Where each picture begins: a little above the element that shows the answer
 * (`above`, in pixels). Each distance is chosen so that no line of text is cut
 * at the top or the bottom. The homepage has its own heading over the picture.
 */
const VIEWS = {
  home: { start: todayStart, above: { wide: 30, middle: 36, phone: 22 } },
  valuations: { open: openRange, start: (page) => content(page).getByText("Lowest adjusted sale", { exact: true }), above: { wide: 37, middle: 24, phone: 20 } },
  opportunities: { start: opportunitiesStart, above: { wide: 30, middle: 30, phone: 46 } },
  listings: { start: listingsStart, above: { wide: 18, middle: 19, phone: 6 } },
  presentation: { start: presentationStart, above: { wide: 18, middle: 2, phone: 2 } },
};

/** Every dollar amount and percentage in the visible text inside a part of the page, once each, as it is written there. */
const figuresIn = (page, part) =>
  page.locator("#workspace-content").evaluate((root, { x, y, width, height }) => {
    const found = new Set();
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      const inside = box.width > 1 && box.left >= x && box.right <= x + width && box.top + scrollY >= y && box.bottom + scrollY <= y + height;
      const visible = node.parentElement.checkVisibility({ visibilityProperty: true }); // not in a closed fold or explanation
      if (inside && visible) (node.textContent.match(/\$\d+(?:,\d{3})*|\d+(?:\.\d+)?%/g) ?? []).forEach((figure) => found.add(figure));
    }
    return Array.from(found);
  }, part);
const figures = {};

/** Opens a view and returns the part of the page its picture shows, once everything in it has settled. */
async function settledPart(page, view, size) {
  const box = SIZES[size];
  const at = VIEWS[view];
  await page.goto(`${base}/sample-dashboard?view=${view}`, { waitUntil: "load" });
  await at.open?.(page);
  const start = visible(at.start(page, size));
  await start.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: "nextjs-portal { display: none; }" }); // the badge of a development server
  // Neither the pointer nor the focus of the last press is in the picture.
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForTimeout(2500); // charts and figures have settled
  const y = await start.evaluate((el) => el.getBoundingClientRect().top + scrollY);
  return { x: box.left, y: Math.round(y - at.above[size]), width: box.width, height: box.height };
}

async function photograph(context, view, size) {
  const page = await context.newPage();
  const clip = await settledPart(page, view, size);
  const shot = await page.screenshot({ fullPage: true, clip });
  if (size === "wide") figures[view] = await figuresIn(page, clip);
  const name = `${view}-${size}.webp`;
  const { size: bytes } = await sharp(shot).webp({ quality: 82, smartSubsample: true }).toFile(join(out, name));
  console.log(`${name}  ${clip.width * 2}x${clip.height * 2}  ${Math.round(bytes / 1024)} KB`);
  await page.close();
}

const { BROWSER_PATH, BROWSER_CHANNEL } = process.env;
const program = BROWSER_PATH ? { executablePath: BROWSER_PATH } : { channel: BROWSER_CHANNEL ?? "msedge" };

/** All views in one size, in a browser of its own. The window is higher than any page, so that the bar at its foot on a phone is in no picture. */
async function photographAll(size) {
  const browser = await chromium.launch(program);
  try {
    const context = await browser.newContext({ viewport: { width: SIZES[size].window, height: 5200 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
    for (const view of Object.keys(VIEWS)) await photograph(context, view, size);
  } finally {
    await browser.close();
  }
}

mkdirSync(out, { recursive: true });

/** One size after the other, and one view after the other: photographed at the same time, a picture has come out with a piece of another in it. */
for (const size of Object.keys(SIZES)) await photographAll(size);

const list = join(process.cwd(), "components/marketing/dashboard/pictures.json");
writeFileSync(list, `${JSON.stringify(Object.fromEntries(Object.keys(VIEWS).map((view) => [view, figures[view]])), null, 2)}\n`);
console.log(`${list}  ${Object.values(figures).flat().length} figures`);
