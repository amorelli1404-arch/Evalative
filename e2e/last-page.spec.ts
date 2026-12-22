import { expect, isMobileProject, scrollToY, test } from "./fixtures";
import type { Page } from "@playwright/test";

// The end of the homepage: one house at night, and every word straight on the photo.
const toLast = async (page: Page, share = 0) => {
  const { top, height, vh } = await page.locator(".last").evaluate((el) => ({ top: el.getBoundingClientRect().top + scrollY, height: el.getBoundingClientRect().height, vh: innerHeight }));
  await scrollToY(page, top + (height - vh) * share, 300);
};
const arrived = (page: Page) =>
  expect
    .poll(() => page.locator(".house img").evaluateAll((all) => all.every((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0)), { timeout: 40_000 })
    .toBe(true);

test("no information on the last page has a ground of its own", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const grounds = await page.locator(".last__ask, .last .site-footer").evaluateAll((parts) =>
    parts
      .flatMap((part) => [part, ...Array.from(part.querySelectorAll("*"))])
      // The photo is the ground, and the button is a button.
      .filter((el) => !el.closest(".house, .mk-btn"))
      .filter((el) => {
        const cs = getComputedStyle(el);
        return cs.backgroundColor !== "rgba(0, 0, 0, 0)" || cs.backgroundImage !== "none" || cs.boxShadow !== "none" || !["", "none", undefined].includes(cs.backdropFilter);
      })
      .map((el) => el.outerHTML.slice(0, 100)),
  );
  expect(grounds).toEqual([]);
});

test("the photo lies behind all of it, and nothing stands on the house", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium-desktop", "geometry: once is enough");
  for (const [width, height] of [[2560, 1080], [1920, 1080], [1440, 900], [1280, 600], [1024, 768], [844, 390], [820, 1180], [768, 1024], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/", { waitUntil: "load" });
    const m = await page.evaluate(() => {
      const rect = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const house = rect(".house"), last = rect(".last"), foot = rect(".last .site-footer"), lit = rect(".house__dark");
      const at = (share: number) => house.top + house.height * share;
      // The house itself, in shares of the photo (scripts/build-night.py).
      const upright = matchMedia("(max-aspect-ratio: 3/4)").matches;
      const left = house.left + house.width * (upright ? 0.28 : 0.62), right = house.left + house.width * (upright ? 0.82 : 0.85);
      const on = Array.from(document.querySelectorAll(".last h2, .last .mk-btn, .last p, .last a, .last dt, .last dd, .last [data-footer-logo]"))
        .filter((el) => {
          const words = document.createRange();
          words.selectNodeContents(el);
          return Array.from(words.getClientRects()).some((r) => r.width > 2 && r.bottom > at(0.516) && r.top < at(0.72) && r.right > left && r.left < right);
        })
        .map((el) => el.textContent);
      return { on, wide: house.left <= 0 && house.right >= last.right - 1, water: foot.top - at(0.6506), lit: lit.width > 0, spill: document.documentElement.scrollWidth - innerWidth };
    });
    const at = `${width}x${height}`;
    expect(m.on, at).toEqual([]);
    expect(m.wide, at).toBe(true);
    expect(m.water, `the footer begins on the water at ${at}`).toBeGreaterThan(0);
    expect(m.spill, at).toBeLessThanOrEqual(0);
  }
});

test("the lights come on once the house is in view, and stay on", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("html")).toHaveClass(/motion-ok/);
  const dark = page.locator(".house__dark");
  await expect(dark).toHaveCSS("opacity", "1");
  await toLast(page);
  await dark.scrollIntoViewIfNeeded();
  await expect(dark).toHaveCSS("opacity", "0", { timeout: 6000 });
  await scrollToY(page, 0, 200);
  await expect(dark).toHaveCSS("opacity", "0");
});

test.describe("without motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the lights are on from the start", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await expect(page.locator(".house__dark")).toHaveCSS("opacity", "0");
  });
});

test("its button leads to the sample, and the menu is there to the end", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await toLast(page, 1);
  await expect.poll(() => page.locator("[data-site-header]").evaluate((el) => el.getBoundingClientRect().bottom)).toBeGreaterThan(40);
  await expect(page.locator("[data-site-header]")).toHaveAttribute("data-tone", "ink");
  await toLast(page);
  await page.locator(".last").getByRole("link", { name: "Try the sample" }).click();
  await expect(page.locator("[data-demo-card]")).toBeInViewport();
  await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest("[data-demo-card]")))).toBe(true);
});

test("the photo is there when one arrives", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  await toLast(page);
  await arrived(page);
  const src = await page.locator(".house picture img").evaluate((el) => (el as HTMLImageElement).currentSrc);
  expect(src).toContain(isMobileProject(info) ? "marsh-house-upright" : "marsh-house-2580");
});
