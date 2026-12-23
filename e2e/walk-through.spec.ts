import type { Page } from "@playwright/test";
import { docTop, expect, scrollElementToTop, scrollThrough, test } from "./fixtures";
import { openFilm, openWalkThrough } from "./tour";

// Chapter 5 is a short page with an optional 3D walk-through: closed until the visitor opens it, and easy to leave again.

const start = (page: Page) => page.getByRole("button", { name: "Start the 3D walk-through" });
const close = (page: Page) => page.getByRole("button", { name: "Close the 3D walk-through" });
const pageHeight = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight);
/** Where what follows the film stands in the window. */
const sameTop = (page: Page) => page.locator(".tours-same").evaluate((el) => Math.round(el.getBoundingClientRect().top));

test("closed at first: a picture, a button, the total, and no video", async ({ page }) => {
  const mp4: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes(".mp4")) mp4.push(r.url());
  });
  await page.goto("/", { waitUntil: "load" });
  const track = page.locator(".cinema-track");
  await expect(track).not.toHaveAttribute("data-mode", "pending");
  await scrollThrough(page, 600, 60);
  await scrollElementToTop(page, "#tours", 0, 800);
  await expect(page.locator(".cinema-film")).toHaveCount(0);
  await expect(page.locator(".rooms")).toBeHidden();
  await expect(close(page)).toHaveCount(0);
  await expect(start(page)).toBeVisible();
  await expect(page.locator(".tours-window img")).toBeVisible();
  // What it is, and that it is a demo, is said before anything opens.
  const chapter = page.locator("#tours");
  await expect(chapter).toContainText("Demo, computer-generated home");
  await expect(chapter).toContainText("Takes about a minute. Scroll to move.");
  await expect(page.locator("[data-tour-end-total]")).toBeVisible();
  await expect(page.locator("[data-dashboard-total]")).toBeVisible();
  await expect(chapter.getByRole("link", { name: "Walk through it yourself" })).toBeVisible();
  await expect(chapter.locator('a[href^="https://creativecommons.org/licenses/by/4.0"]')).toBeVisible();
  expect(mp4).toEqual([]);
});

test("the button opens the film, goes to its start and takes the keyboard along; Skip closes it and goes on", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const short = await pageHeight(page);
  await openFilm(page); // it waits until the film stands at the top of the window
  await expect(page.locator(".cinema-film")).toBeFocused();
  expect(await pageHeight(page)).toBeGreaterThan(short + 1000);
  await expect(start(page)).toBeHidden();

  await page.getByRole("link", { name: "Skip the 3D film" }).click();
  await expect(page.locator(".cinema-film")).toHaveCount(0);
  await expect(page.locator("#tours-end")).toBeFocused();
  await expect.poll(() => sameTop(page)).toBeGreaterThan(60);
  expect(await sameTop(page)).toBeLessThan(200);
  expect(Math.abs((await pageHeight(page)) - short)).toBeLessThan(4);
});

test("Close brings the short page back and leaves the reader where they are", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await openFilm(page);
  await scrollElementToTop(page, ".tours-close", 300, 900);
  const before = await sameTop(page);
  await close(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".cinema-film")).toHaveCount(0);
  await expect(start(page)).toBeFocused();
  await expect(start(page)).toBeInViewport();
  expect(Math.abs((await sameTop(page)) - before)).toBeLessThan(4);
  // It can be opened again.
  await openFilm(page);
  await expect(page.locator(".cinema-film")).toBeFocused();
});

test("the scenes under the film keep their places when it opens and closes", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const label = () => page.evaluate(() => document.querySelector("[data-progress-rail] [aria-current]")?.getAttribute("href"));
  const atMethod = async () => {
    await scrollElementToTop(page, "#how-it-works", -200, 900);
    await expect.poll(label).toBe("#how-it-works");
    // The photo behind that chapter has finished its zoom here: it was measured again.
    const scale = () => page.locator("#how-it-works .chapter-backdrop__frame > div").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
    await expect.poll(scale).toBeCloseTo(1, 1);
  };
  await openFilm(page);
  await atMethod();
  await scrollElementToTop(page, ".tours-close", 300, 500);
  await close(page).click();
  await atMethod();
});

test("a link to the chapter lands on it and opens nothing", async ({ page }) => {
  await page.goto("/#tours", { waitUntil: "load" });
  await expect(page.locator(".cinema-track")).not.toHaveAttribute("data-mode", "pending");
  await expect.poll(async () => Math.abs(Math.round((await docTop(page, "#tours")) - (await page.evaluate(() => scrollY)))), { timeout: 8000 }).toBeLessThan(120);
  await expect(page.locator(".cinema-track")).not.toHaveAttribute("data-open", /.*/);
  await expect(start(page)).toBeVisible();
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the same button opens three pictures, and Close puts them away", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await expect(page.locator("#tours")).toContainText("Three pictures, one for each room.");
    await openWalkThrough(page);
    await expect(page.locator(".rooms")).toBeVisible();
    await expect(page.locator("[data-tour-rooms]")).toBeFocused();
    await expect(page.locator("[data-tour-rooms]")).toBeInViewport();
    const before = await sameTop(page);
    await close(page).click();
    await expect(page.locator(".rooms")).toBeHidden();
    await expect(start(page)).toBeFocused();
    expect(before).toBeGreaterThan(0);
  });
});

// The whole home page was 19,500px long on a desktop and 23,000px on a tablet and a phone. It may not grow back.
const LIMITS = [
  [1440, 900, 12_500],
  [820, 1180, 15_000],
  [390, 844, 15_000],
] as const;

test("the home page stays short", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cinema-track")).not.toHaveAttribute("data-mode", "pending");
  for (const [width, height, limit] of LIMITS) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(600);
    expect(await pageHeight(page), `${width} by ${height}`).toBeLessThan(limit);
  }
});
