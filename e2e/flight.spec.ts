import { existsSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, scrollElementToTop, test } from "./fixtures";

// The 3D flight: one button on the homepage, and a page of its own.

const THERE = existsSync("public/flight/index.html");
const button = (page: Page) => page.locator("#flight").getByRole("link", { name: "Start the 3D flight" });

async function open(page: Page) {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#flight", 0, 1500);
  await expect(button(page)).toBeInViewport({ ratio: 0.99 });
}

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

test("the flight's start screen has a way back to the homepage", async ({ page }) => {
  test.skip(!THERE, "the flight is not in public/flight");
  await page.goto("/flight", { waitUntil: "load" });
  const back = page.getByRole("link", { name: "Back to the homepage" });
  // Big enough for a finger, on the screen, and clear of the name and the button at every size.
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    const box = (await back.boundingBox())!;
    const name = (await page.locator(".cover-word").boundingBox())!;
    expect(box.height, `${width}x${height}`).toBeGreaterThan(43.9);
    expect(box.x, `${width}x${height}`).toBeGreaterThanOrEqual(12);
    expect(box.x + box.width, `${width}x${height}`).toBeLessThan(width);
    expect(box.y + box.height, `${width}x${height}`).toBeLessThanOrEqual(name.y);
  }
  await back.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: "Open the dashboard" }).first()).toBeAttached();
});

test("the flight's own page opens, starts on a press and counts sample prices only", async ({ page }) => {
  test.skip(!THERE, "the flight is not in public/flight");
  const failed: string[] = [];
  page.on("pageerror", (error) => failed.push(error.message));
  page.on("response", (response) => response.status() >= 400 && failed.push(`${response.status()} ${response.url()}`));
  await page.goto("/flight");
  const start = page.getByRole("button", { name: "Start the flight" });
  await expect(page.locator("body")).toHaveClass(/\bready\b/, { timeout: 30_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "nothing wider than the screen").toBeLessThanOrEqual(0);
  await start.click({ force: true }); // the drone goes round it all the time
  await expect(page.locator("body")).toHaveClass(/\bflying\b/);
  await expect(page.getByText(/of 12 items.*sample prices/)).toBeVisible({ timeout: 20_000 });
  expect(await page.locator("body").innerText()).not.toMatch(/king county|home value|estimated value|upgrade/i);
  expect(failed).toEqual([]);
});
