import type { Page } from "@playwright/test";
import { SAMPLES } from "../lib/marketingSamples";
import { expect, scrollIntoChapter, scrollThrough, test } from "./fixtures";

// T5: reduced motion gives the calm static version.
test.use({ contextOptions: { reducedMotion: "reduce" } });

/** Everything that comes in with motion and is not simply there. */
const hidden = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-line-reveal], [data-rise], [data-photo-reveal]"))
      .map((el) => {
        const cs = getComputedStyle(el);
        return { el: el.outerHTML.slice(0, 80), vis: cs.visibility, op: cs.opacity, tf: cs.transform, clip: cs.clipPath };
      })
      .filter((s) => s.vis === "hidden" || s.op !== "1" || (s.tf !== "none" && s.tf !== "") || (s.clip !== "none" && s.clip !== "")),
  );

test("no motion classes, everything visible and final", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  expect(await page.evaluate(() => document.documentElement.classList.contains("motion-ok"))).toBe(false);

  // The photo in the flight's button stands still, under a pointer too.
  await page.locator(".flight-button").hover();
  await page.waitForTimeout(300);
  await expect(page.locator(".flight-button img")).toHaveCSS("transform", "none");

  await scrollThrough(page, 600, 40);
  expect(await hidden(page)).toEqual([]);
});

test("/about: the dashboard's sheet is there at once, with its figure, and nothing stays hidden", async ({ page }) => {
  await page.goto("/about", { waitUntil: "load" });
  await scrollIntoChapter(page, "dashboard", 1200, 50);
  await expect(page.locator(".board-sheet")).toHaveCSS("transform", "none", { timeout: 1000 });
  await expect(page.locator("#board-panel")).toContainText(SAMPLES.rent_vs_buy.number.replace("+", ""));
  await scrollThrough(page, 600, 40);
  expect(await hidden(page)).toEqual([]);
});
