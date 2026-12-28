import { expect, scrollToY, test } from "./fixtures";
import type { Page } from "@playwright/test";

// For your whole agency: Long Beach drifts a little slower than the page.
// Price a listing: the photo pulls back from a few roofs to the whole city.
const top = (page: Page, id: string) => page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top + scrollY);
const drift = (page: Page) => page.locator("#agency .dusk__drift").evaluate((el) => (getComputedStyle(el).transform === "none" ? null : new DOMMatrix(getComputedStyle(el).transform).f));

test("the agency chapter's photo drifts slower than the page and never shows its edge", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const y = await top(page, "agency");
  const vh = await page.evaluate(() => innerHeight);
  await scrollToY(page, y - vh * 0.8, 300);
  await expect.poll(() => drift(page)).toBeLessThan(-8);
  const before = (await drift(page))!;
  await scrollToY(page, y + vh * 0.6, 300);
  await expect.poll(() => drift(page)).toBeGreaterThan(before + 20);
  await scrollToY(page, y, 300);
  const edge = await page.locator("#agency .dusk").evaluate((el) => {
    const frame = el.getBoundingClientRect();
    const photo = el.querySelector("img")!.getBoundingClientRect();
    return { above: photo.top - frame.top, below: frame.bottom - photo.bottom };
  });
  expect(edge.above).toBeLessThanOrEqual(0.5);
  expect(edge.below).toBeLessThanOrEqual(0.5);
});

test("the first chapter's photo pulls back to the whole city", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const y = await top(page, "how-it-works");
  const vh = await page.evaluate(() => innerHeight);
  const scale = () => page.locator("#how-it-works .chapter-backdrop__frame > div").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  await scrollToY(page, y - vh * 0.9);
  await expect.poll(scale).toBeGreaterThan(1.7);
  await scrollToY(page, y + vh * 0.25);
  await expect.poll(scale).toBeCloseTo(1, 2);
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("no drift and no zoom", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await scrollToY(page, await top(page, "agency"), 300);
    expect(await drift(page)).toBeNull();
    const zoom = await page.locator("#how-it-works .chapter-backdrop__frame > div").evaluate((el) => getComputedStyle(el).transform);
    expect(zoom).toBe("none");
  });
});
