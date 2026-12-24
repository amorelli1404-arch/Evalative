import { existsSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, isMobileProject, scrollElementToTop, test } from "./fixtures";

// Chapter 5: one large button that starts the 3D flight, a photo of a driveway with the words on it.
// It moves towards the front door, and the words lean towards the pointer.

const THERE = existsSync("public/flight/index.html");
const button = (page: Page) => page.getByRole("link", { name: "Start the flight" });
const scale = (page: Page) => page.locator(".flight-button img").evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a);

async function open(page: Page) {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#flight", 0, 1500);
  await expect(button(page)).toBeInViewport({ ratio: 0.99 });
}

test("5: the button runs from edge to edge, says what it does, and its line stands under it", async ({ page }) => {
  await open(page);
  const box = (await button(page).boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(300);
  expect(box.x).toBeLessThanOrEqual(0.5);
  expect(box.x + box.width).toBeGreaterThanOrEqual((await page.evaluate(() => document.documentElement.clientWidth)) - 0.5);
  const line = (await page.locator("#flight .lede").boundingBox())!;
  expect(line.y).toBeGreaterThan(box.y + box.height);
  // The words fit onto it at every width, and nothing makes the page wider.
  for (const width of [320, 390, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const room = await button(page).evaluate((el) => el.clientWidth - el.querySelector<HTMLElement>(".flight-button__label")!.offsetWidth);
    expect(room, `at ${width}px`).toBeGreaterThan(24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `at ${width}px`).toBe(0);
  }
});

test("5: under the pointer the photo moves to the front door, and back again", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a mouse");
  await open(page);
  await page.mouse.move(2, 90);
  await expect.poll(() => scale(page), { timeout: 5000 }).toBe(1);
  await button(page).hover();
  await expect.poll(() => scale(page), { timeout: 6000 }).toBeCloseTo(1.5, 2);
  // The door is the fixed point: its place in the photo (object-position) is where the photo grows from.
  const [at, from] = await page.locator(".flight-button img").evaluate((el: HTMLElement) => {
    const cs = getComputedStyle(el);
    const [x, y] = cs.transformOrigin.split(" ").map(parseFloat);
    return [cs.objectPosition.split(" ").map(parseFloat), [(x / el.offsetWidth) * 100, (y / el.offsetHeight) * 100]];
  });
  expect(from[0]).toBeCloseTo(at[0], 0);
  expect(from[1]).toBeCloseTo(at[1], 0);
  await page.mouse.move(2, 90);
  await expect.poll(() => scale(page), { timeout: 5000 }).toBe(1);
});

test("5: on a touch screen it moves to the front door while the page scrolls", async ({ page }, info) => {
  test.skip(!isMobileProject(info), "a finger");
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, ".flight-button", (await page.evaluate(() => innerHeight)) * 0.75, 900);
  const far = await scale(page);
  await scrollElementToTop(page, ".flight-button", 80, 900);
  const near = await scale(page);
  expect(far).toBeLessThan(1.1);
  expect(near).toBeGreaterThan(far + 0.12);
  expect(near).toBeLessThanOrEqual(1.35);
});

test("5: the words lean towards the pointer and go back, the photo's edges stay", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a mouse");
  await open(page);
  const lean = () => page.locator(".flight-button__label").evaluate((el) => Math.abs(parseFloat((el as HTMLElement).style.translate || "0")));
  const before = (await button(page).boundingBox())!;
  const box = (await page.locator(".flight-button__label").boundingBox())!;
  await expect(async () => {
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.5);
    await page.mouse.move(box.x + box.width * 0.92, box.y + box.height * 0.5);
    expect(await lean()).toBeGreaterThan(8);
  }).toPass({ timeout: 10_000 });
  expect(await lean()).toBeLessThanOrEqual(27);
  expect((await button(page).boundingBox())!.x).toBe(before.x);
  await page.mouse.move(2, 90);
  await expect.poll(lean, { timeout: 5000 }).toBeLessThan(0.5);
});

test("5: on paper the button is its words, dark, without the photo", async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".flight-button img")).toBeHidden();
  await expect(page.locator(".flight-button__label")).toBeVisible();
  await expect(page.locator(".flight-button__label")).toHaveCSS("color", "rgb(26, 26, 26)");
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
