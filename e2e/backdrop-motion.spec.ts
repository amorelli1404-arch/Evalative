import { expect, scrollToY, test } from "./fixtures";
import type { Page } from "@playwright/test";

// 05: "No stake." stands behind the house and is gone before the heading reaches it.
// 04: the aerial photo pulls back from a few roofs to the whole neighbourhood.
const top = (page: Page, id: string) => page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top + scrollY);

const word = (page: Page) =>
  page.evaluate(() => {
    const box = document.querySelector<HTMLElement>("[data-backdrop-word]")!;
    const text = Array.from(box.querySelectorAll("text")).find((t) => t.getClientRects().length > 0)!;
    const r = text.getBoundingClientRect();
    const h = document.querySelector("#independence-title")!.getBoundingClientRect();
    return { shown: Number(getComputedStyle(box).opacity) * Number(getComputedStyle(text).opacity), left: r.left, right: r.right, bottom: r.bottom, heading: h.top, vw: innerWidth };
  });

test("the word behind 05's house fits the screen and clears the heading", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const y = await top(page, "independence");
  await scrollToY(page, y - 200, 400);
  await expect(page.locator("[data-backdrop-word]")).toHaveAttribute("data-backdrop-word", "ready", { timeout: 20_000 });
  await scrollToY(page, y);
  await expect.poll(async () => (await word(page)).shown).toBeGreaterThan(0.85);
  const at = await word(page);
  expect(at.left).toBeGreaterThanOrEqual(0);
  expect(at.right).toBeLessThanOrEqual(at.vw);
  const vh = await page.evaluate(() => innerHeight);
  await scrollToY(page, y + vh * 0.27);
  await expect.poll(async () => (await word(page)).shown).toBeLessThan(0.05);
});

test("04's photo pulls back to the whole neighbourhood", async ({ page }) => {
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
  test("no word and no zoom", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await scrollToY(page, await top(page, "independence"), 500);
    expect((await word(page)).shown).toBe(0);
  });
});
