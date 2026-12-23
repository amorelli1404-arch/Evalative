import { CHAPTER_IDS, expect, isMobileProject, test } from "./fixtures";

// T14: without JS every chapter reads in full; the decisions say the sample needs it.
test.use({ javaScriptEnabled: false });

test("no-JS homepage", async ({ page }, info) => {
  test.skip(isMobileProject(info), "desktop");
  await page.goto("/");
  await expect(page.locator("[data-decision-row]")).toHaveCount(4);
  await expect(page.locator("#demo noscript p")).toBeVisible();
  await expect(page.locator("#decisions li img").first()).toBeVisible();

  await expect(page.locator(".cinema-static figure")).toHaveCount(3);
  await expect(page.locator('#tours a[href^="https://creativecommons.org/licenses/by/4.0"]').first()).toBeVisible();

  for (const id of CHAPTER_IDS) {
    await expect(page.locator(`#${id}-title`)).toBeVisible();
  }
  const hidden = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-line-reveal], [data-rise]"))
      .filter((el) => {
        const cs = getComputedStyle(el);
        return cs.visibility === "hidden" || cs.opacity !== "1";
      })
      .map((el) => el.outerHTML.slice(0, 80)),
  );
  expect(hidden).toEqual([]);
});

// The menu can't take its colours from what lies under it: it stays with the cover.
test("no-JS: the menu doesn't lie over the chapters", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-site-header]")).toBeInViewport();
  await page.goto("/#pricing");
  await expect(page.locator("#pricing")).toBeInViewport();
  await expect(page.locator("[data-site-header]")).not.toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

// Without JS the rail can know neither its place nor its tone. The menu has the same links.
test("no-JS: no rail, and the menu reaches every chapter", async ({ page }, info) => {
  test.skip(isMobileProject(info), "the rail shows from 1280px");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("[data-progress-rail]")).toBeHidden();
  for (const id of ["tours", "how-it-works", "pricing", "faq"]) {
    await expect(page.locator(`.header-nav a[href$="#${id}"]`).first()).toBeVisible();
  }
});
