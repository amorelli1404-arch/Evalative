import { SAMPLES } from "../lib/marketingSamples";
import { expect, scrollIntoChapter, scrollThrough, test } from "./fixtures";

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
  const { height, vh } = await track.evaluate((el) => ({ height: el.getBoundingClientRect().height, vh: window.innerHeight }));
  expect(height).toBeLessThan(vh * 3);
  await expect(page.locator(".cinema-stage")).toBeHidden();
  const stills = page.locator(".cinema-static figure");
  await expect(stills).toHaveCount(3);
  for (let i = 0; i < 3; i++) await expect(stills.nth(i)).toBeVisible();

  // The verdict's number is final at once.
  await scrollIntoChapter(page, "verdict", 1200, 50);
  await expect(page.locator("#verdict-panel dd[data-on] .count__shown")).toHaveText(SAMPLES.rent_vs_buy.number, { timeout: 1000 });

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
