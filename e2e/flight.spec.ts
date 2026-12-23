import { existsSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, isMobileProject, scrollElementToTop, test } from "./fixtures";

// Chapter 5: one large button that starts the 3D flight. A heat map lies in it, and it leans
// towards the pointer.

const THERE = existsSync("public/flight/index.html");
const button = (page: Page) => page.getByRole("link", { name: "Start the flight" });

async function open(page: Page) {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#flight", 0, 1500);
  await expect(button(page)).toBeInViewport({ ratio: 1 });
}
/** Mean brightness of the canvas around a point (shares of its width and height). */
const warmth = (page: Page, x: number, y: number) =>
  page.locator(".heat canvas").evaluate(
    (el: HTMLCanvasElement, [x, y]) => {
      const n = 5;
      const { data } = el.getContext("2d")!.getImageData(Math.round(el.width * x) - 2, Math.round(el.height * y) - 2, n, n);
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += data[i];
      return sum / (n * n);
    },
    [x, y],
  );

/** Waits until two pictures in a row are the same. */
const rests = (page: Page) =>
  expect
    .poll(
      () =>
        page.locator(".heat canvas").evaluate(async (el: HTMLCanvasElement) => {
          const before = el.toDataURL();
          await new Promise((done) => setTimeout(done, 400));
          return el.toDataURL() === before;
        }),
      { timeout: 20_000 },
    )
    .toBe(true);

test("5: the button is large, says what it does, and its line stands under it", async ({ page }) => {
  await open(page);
  const box = (await button(page).boundingBox())!;
  const wide = page.viewportSize()!.width;
  expect(box.height).toBeGreaterThanOrEqual(108);
  expect(box.width).toBeGreaterThanOrEqual(Math.min(700, wide * 0.8));
  expect(Math.abs(box.x + box.width / 2 - wide / 2)).toBeLessThan(16);
  const line = (await page.locator("#flight .lede").boundingBox())!;
  expect(line.y).toBeGreaterThan(box.y + box.height);
  // The words fit into it at every width.
  for (const width of [320, 390, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const room = await button(page).evaluate((el) => el.clientWidth - el.querySelector<HTMLElement>(".heat__label")!.offsetWidth);
    expect(room, `at ${width}px`).toBeGreaterThan(36);
  }
});

test("5: it warms up where the pointer rests and cools again", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a mouse");
  await open(page);
  const box = (await button(page).boundingBox())!;
  const spot = [0.5, 0.5] as const;
  const cold = await warmth(page, ...spot);
  await page.mouse.move(box.x + box.width * spot[0] - 30, box.y + box.height * spot[1]);
  for (let i = 0; i < 12; i++) {
    await page.mouse.move(box.x + box.width * spot[0] + (i % 2) * 8, box.y + box.height * spot[1]);
    await page.waitForTimeout(60);
  }
  await expect.poll(() => warmth(page, ...spot), { timeout: 5000 }).toBeGreaterThan(cold + 25);
  const hot = await warmth(page, ...spot);
  await page.mouse.move(2, 200);
  await expect.poll(() => warmth(page, ...spot), { timeout: 8000 }).toBeLessThan(hot - 20);
});

test("5: it leans towards the pointer and goes back to its place", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a mouse");
  await open(page);
  const lean = () => button(page).evaluate((el) => parseFloat((el as HTMLElement).style.translate || "0"));
  const box = (await button(page).boundingBox())!;
  await expect(async () => {
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.5);
    await page.mouse.move(box.x + box.width * 0.92, box.y + box.height * 0.5);
    expect(await lean()).toBeGreaterThan(8);
  }).toPass({ timeout: 10_000 });
  expect(await lean()).toBeLessThanOrEqual(27);
  await page.mouse.move(2, 200);
  await expect.poll(lean, { timeout: 5000 }).toBe(0);
});

test("5: the heat map lives while somebody scrolls, and comes to rest when left alone or out of sight", async ({ page }) => {
  await open(page);
  await page.mouse.move(2, 200);
  const picture = () => page.locator(".heat canvas").evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const first = await picture();
  await expect.poll(picture, { timeout: 5000 }).not.toBe(first); // it lives by itself
  await rests(page);
  const rested = await picture();
  await page.evaluate(() => window.scrollBy({ top: 12, behavior: "instant" }));
  await expect.poll(picture, { timeout: 5000 }).not.toBe(rested);
  await scrollElementToTop(page, "#faq", 0, 800);
  const gone = await picture();
  await page.waitForTimeout(500);
  expect(await picture()).toBe(gone);
});

test("5: it also rests under a mouse that lies still, and keeps its picture when the window changes", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a mouse");
  await open(page);
  const box = (await button(page).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5);
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await rests(page);
  // Setting a canvas's size empties it: it is drawn again before anybody sees that.
  await page.setViewportSize({ width: 700, height: 800 });
  await expect.poll(() => page.locator(".heat canvas").evaluate((el: HTMLCanvasElement) => el.width)).toBeLessThan(140);
  const alpha = await page.locator(".heat canvas").evaluate((el: HTMLCanvasElement) => el.getContext("2d")!.getImageData(el.width / 2, el.height / 2, 1, 1).data[3]);
  expect(alpha).toBe(255);
});

test("5: on paper the button is dark letters without the heat", async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".heat canvas")).toBeHidden();
  await expect(page.locator(".heat__label")).toBeVisible();
});

test("an old /#tours link lands on the flight", async ({ page }) => {
  await page.goto("/#tours", { waitUntil: "load" });
  await expect(button(page)).toBeInViewport({ timeout: 8000 });
});

test("nothing is left of the old drone tours, and their addresses lead to the flight", async ({ page, request }) => {
  for (const path of ["/tours", "/tours?home=penthouse", "/tours/engine"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(307);
    expect(res.headers().location, path).toMatch(/^\/flight(\?|$)/);
  }
  await page.goto("/", { waitUntil: "load" });
  expect(await page.locator('a[href^="/tours"], .cinema-track').count()).toBe(0);
  const pictures = await page.locator("img, source, video").evaluateAll((els) => els.map((el) => decodeURIComponent(`${el.getAttribute("src")} ${el.getAttribute("srcset")}`)).join(" "));
  expect(pictures).not.toMatch(/\/media\/tour|\/tours/);
  expect(await page.locator("body").innerText()).not.toMatch(/\bdrones?\b/i);
});

test("the button opens the flight", async ({ page }) => {
  test.skip(!THERE, "the flight itself (public/flight) has not been added yet");
  // Everything it asks this site for has to be there (paths in it are read from "/", not from "/flight/").
  const missing: string[] = [];
  page.on("response", (r) => {
    if (r.status() >= 400 && new URL(r.url()).origin === new URL(page.url()).origin) missing.push(`${r.status()} ${r.url()}`);
  });
  await open(page);
  missing.length = 0;
  const answer = page.waitForResponse((r) => new URL(r.url()).pathname === "/flight");
  await button(page).click();
  expect((await answer).status()).toBe(200);
  await expect(page).toHaveURL(/\/flight($|[?#])/);
  await expect(page).not.toHaveTitle(/not found/i);
  await page.waitForLoadState("load");
  await page.waitForTimeout(1500);
  expect(missing).toEqual([]);
});

// The whole home page was 19,500px long on a desktop and 23,000px on a tablet and a phone. It may not grow back.
const LIMITS = [
  [1440, 900, 12_500],
  [820, 1180, 15_000],
  [390, 844, 15_000],
] as const;

test("the home page stays short", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  for (const [width, height, limit] of LIMITS) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => document.documentElement.scrollHeight), `${width} by ${height}`).toBeLessThan(limit);
  }
});
