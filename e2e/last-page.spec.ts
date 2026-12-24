import { expect, isMobileProject, scrollToY, test } from "./fixtures";
import type { Page } from "@playwright/test";

// The end of the homepage: one house at night, and every word straight on the photo.
const toLast = async (page: Page, share = 0) => {
  const { top, height, vh } = await page.locator(".last").evaluate((el) => ({ top: el.getBoundingClientRect().top + scrollY, height: el.getBoundingClientRect().height, vh: innerHeight }));
  await scrollToY(page, top + (height - vh) * share, 300);
};
const arrived = (page: Page) =>
  expect
    .poll(() => page.locator(".house img").evaluateAll((all) => all.length === 2 && all.every((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0)), { timeout: 40_000 })
    .toBe(true);

test("no information on the last page has a ground of its own", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".last__ask, .last .site-footer")).toHaveCount(2);
  const grounds = await page.locator(".last__ask, .last .site-footer").evaluateAll((parts) =>
    parts
      .flatMap((part) => [part, ...Array.from(part.querySelectorAll("*"))])
      // The photo is the ground, and the button is a button.
      .filter((el) => !el.closest(".house, .mk-btn"))
      .filter((el) =>
        [undefined, "::before", "::after"].some((part) => {
          const cs = getComputedStyle(el, part);
          if (part && ["none", "normal"].includes(cs.content)) return false;
          return cs.backgroundColor !== "rgba(0, 0, 0, 0)" || cs.backgroundImage !== "none" || cs.boxShadow !== "none" || !["", "none", undefined].includes(cs.backdropFilter);
        }),
      )
      .map((el) => el.outerHTML.slice(0, 100)),
  );
  expect(grounds).toEqual([]);
});

test("the photo is as wide as the page, the footer begins on its water, and nothing stands on the house", async ({ page }, info) => {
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

test("the menu steps aside on the way down, and is back on the way up and for the keyboard", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("html")).toHaveClass(/motion-ok/);
  const bar = page.locator("[data-site-header]");
  const bottom = () => bar.evaluate((el) => el.getBoundingClientRect().bottom);
  const down = async () => {
    await toLast(page);
    for (const share of [0.5, 0.8, 1]) await toLast(page, share);
    await expect.poll(bottom).toBeLessThanOrEqual(0);
    // The bar looks at the page once a frame. On a busy machine this jump and the next would otherwise be one to it.
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done())))));
  };
  await down();
  await toLast(page, 0.8);
  await expect.poll(bottom).toBeGreaterThan(40);
  await expect(bar).toHaveAttribute("data-tone", "ink");
  await down();
  await bar.locator("a").first().evaluate((el: HTMLElement) => el.focus({ focusVisible: true, preventScroll: true } as FocusOptions));
  await expect.poll(bottom).toBeGreaterThan(40);
});

// At 1440x900 and 1920x1080 the bar would lie on the button or the headline there.
for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`one jump to the end, motion: ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } });
    test("leaves nothing under the menu", async ({ page }) => {
      await page.goto("/", { waitUntil: "load" });
      const bar = page.locator("[data-site-header]");
      await expect(bar.locator(".header-logo")).toBeAttached();
      await scrollToY(page, 200, 200);
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" as ScrollBehavior }));
      await expect.poll(() => bar.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
    });
  });
}

test("a footer link to a place on the page takes the keyboard there", async ({ page }, info) => {
  test.skip(info.project.name.startsWith("webkit"), "Tab skips links in WebKit");
  await page.goto("/", { waitUntil: "load" });
  const links = page.locator(".last nav a[href^='/#']");
  for (const [name, target] of [["Pricing", "pricing"], ["How it works", "how-it-works"], ["What you can do today", "works-today"]]) {
    const link = links.filter({ hasText: name });
    await link.focus();
    await page.keyboard.press("Enter");
    const inside = () => page.evaluate((id) => Boolean(document.activeElement?.id === `${id}-title` || document.activeElement?.closest(`#${id}`)), target);
    await expect.poll(inside, { message: name, timeout: 15_000 }).toBe(true);
    await expect(page.locator(`#${target}`)).toBeInViewport();
  }
});

test("it says that the house is not the sample home, and its button opens the sample dashboard", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await toLast(page);
  await expect(page.locator(".last__ask")).toContainText("Photo: Essex, Massachusetts, not the sample home");
  await page.locator(".last__ask").getByRole("link", { name: "Open the sample dashboard" }).click();
  await expect(page).toHaveURL(/\/demo-dashboard-max\?view=capital_decision/);
});

test("the photo is there when one arrives", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  await toLast(page);
  await arrived(page);
  const src = await page.locator(".house picture img").evaluate((el) => (el as HTMLImageElement).currentSrc);
  expect(src).toContain(isMobileProject(info) ? "marsh-house-upright" : "marsh-house-2580");
});
