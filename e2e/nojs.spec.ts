import { CHAPTER_IDS, expect, isMobileProject, test } from "./fixtures";

// T14: without JS every chapter reads in full; 02 shows a photo above every row.
test.use({ javaScriptEnabled: false });

test("no-JS homepage", async ({ page }, info) => {
  test.skip(isMobileProject(info), "desktop");
  await page.goto("/");
  await expect(page.locator(".sticky-steps__stage")).toBeHidden();
  const rows = page.locator("[data-decision-row]");
  const n = await rows.count();
  expect(n).toBe(4);
  const inline = page.locator(".sticky-steps__inline");
  expect(await inline.count()).toBe(4);
  for (let i = 0; i < 4; i++) await expect(inline.nth(i)).toBeVisible();

  await expect(page.locator(".cinema-static figure")).toHaveCount(3);
  await expect(page.locator('#tours a[href^="https://creativecommons.org/licenses/by/4.0"]').first()).toBeVisible();

  for (const id of CHAPTER_IDS) {
    await expect(page.locator(`#${id}-title`)).toBeVisible();
  }
  const hidden = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-line-reveal], [data-rise], [data-photo-reveal]"))
      .filter((el) => {
        const cs = getComputedStyle(el);
        return cs.visibility === "hidden" || cs.opacity !== "1";
      })
      .map((el) => el.outerHTML.slice(0, 80)),
  );
  expect(hidden).toEqual([]);
});

// Review fix: without JS the rail's tone is never sampled; its numerals must still meet 4.5:1 on their backing.
test("no-JS rail numerals keep AA contrast", async ({ page }, info) => {
  test.skip(isMobileProject(info), "the rail shows from 1280px");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("[data-progress-rail]")).toBeVisible();
  const ratios = await page.evaluate(() => {
    const lum = (c: string) => {
      const [r, g, b] = (/rgba?\(([^)]+)\)/.exec(c)?.[1] ?? "0,0,0").split(/[ ,/]+/).filter(Boolean).map(Number);
      const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const backing = getComputedStyle(document.querySelector("[data-rail-backing]")!).backgroundColor;
    return Array.from(document.querySelectorAll("[data-rail-numeral]")).map((el) => {
      const a = lum(getComputedStyle(el).color);
      const b = lum(backing);
      return { backing, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
    });
  });
  expect(ratios).toHaveLength(8);
  for (const r of ratios) {
    // Solid white (WebKit may still report alpha 0.996 at the end of the colour transition).
    expect(r.backing).toMatch(/^rgba?\(255, 255, 255(, 0?\.99\d*)?\)$/);
    expect(r.ratio).toBeGreaterThanOrEqual(4.5);
  }
});
