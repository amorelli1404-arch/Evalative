import { SAMPLES } from "../lib/marketingSamples";
import { expect, scrollIntoChapter, scrollThrough, test } from "./fixtures";
import { openWalkThrough } from "./tour";

// T5: reduced motion gives the calm static version.
test.use({ contextOptions: { reducedMotion: "reduce" } });

test("no motion classes, no film, everything visible and final", async ({ page }) => {
  const tourRequests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/media/tour/")) tourRequests.push(r.url());
  });
  await page.goto("/", { waitUntil: "load" });
  expect(await page.evaluate(() => document.documentElement.classList.contains("motion-ok"))).toBe(false);

  const track = page.locator(".cinema-track");
  await expect(track).toHaveAttribute("data-mode", "static");
  await expect(page.locator(".cinema-stage")).toHaveCount(0);
  const stills = page.locator(".cinema-static figure");
  await expect(stills).toHaveCount(3);
  await expect(page.locator(".rooms")).toBeHidden();
  // The button opens the three pictures instead of the film, at once and with the focus on them.
  await openWalkThrough(page);
  await expect(page.locator("[data-tour-rooms]")).toBeFocused();
  await expect(page.locator(".cinema-stage")).toHaveCount(0);
  const { height, vh } = await track.evaluate((el) => ({ height: el.getBoundingClientRect().height, vh: window.innerHeight }));
  expect(height).toBeLessThan(vh * 3);
  for (let i = 0; i < 3; i++) await expect(stills.nth(i)).toBeVisible();

  // The dashboard's sheet is there at once, with its figure.
  await scrollIntoChapter(page, "dashboard", 1200, 50);
  await expect(page.locator(".board-sheet")).toHaveCSS("transform", "none", { timeout: 1000 });
  await expect(page.locator("#board-panel")).toContainText(SAMPLES.rent_vs_buy.number.replace("+", ""));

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
  expect(tourRequests).toEqual([]);
});
