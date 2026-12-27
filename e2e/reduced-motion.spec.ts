import { SAMPLE_VALUATION } from "../lib/marketingValuation";
import { expect, scrollIntoChapter, scrollThrough, test } from "./fixtures";

// T5: reduced motion gives the calm static version.
test.use({ contextOptions: { reducedMotion: "reduce" } });

test("no motion classes, everything visible and final", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  expect(await page.evaluate(() => document.documentElement.classList.contains("motion-ok"))).toBe(false);

  // The dashboard's sheet is there at once, with its figure.
  await scrollIntoChapter(page, "dashboard", 1200, 50);
  await expect(page.locator(".board-sheet")).toHaveCSS("transform", "none", { timeout: 1000 });
  await expect(page.locator("#board-panel")).toContainText(SAMPLE_VALUATION.range);

  await scrollThrough(page, 600, 40);
  const hidden = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-line-reveal], [data-rise], [data-photo-reveal]"))
      .map((el) => {
        const cs = getComputedStyle(el);
        return { el: el.outerHTML.slice(0, 80), vis: cs.visibility, op: cs.opacity, tf: cs.transform, clip: cs.clipPath };
      })
      .filter((s) => s.vis === "hidden" || s.op !== "1" || (s.tf !== "none" && s.tf !== "") || (s.clip !== "none" && s.clip !== "")),
  );
  expect(hidden).toEqual([]);
});
