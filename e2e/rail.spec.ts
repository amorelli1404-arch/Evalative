import { expect, isMobileProject, scrollIntoChapter, test } from "./fixtures";

// T3: desktop progress rail (>= 1280px).
test.beforeEach(({}, info) => {
  test.skip(isMobileProject(info), "desktop rail only");
});

test("rail hidden over the cover, tracks the active chapter, focuses headings", async ({ page }) => {
  await page.goto("/");
  const rail = page.locator("[data-progress-rail]");
  await expect(rail).toHaveCSS("opacity", "0");

  await scrollIntoChapter(page, "verdict", 300);
  await expect(rail.locator('a[href="#verdict"]')).toHaveAttribute("aria-current", "location");
  await expect(rail.locator('a[href="#verdict"]')).toContainText("03");
  await expect(rail).toHaveCSS("opacity", "1");

  await rail.locator('a[href="#independence"]').click();
  await expect(page).toHaveURL(/#independence$/);
  await expect.poll(() => page.evaluate(() => document.activeElement?.id), { timeout: 8000 }).toBe("independence-title");
});

test("tab order: header, then the rail, then main", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit skips links on Tab unless the OS setting is on");
  await page.goto("/");
  const where: string[] = [];
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    where.push(
      await page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return "none";
        if (el.closest("[data-site-header]")) return "header";
        if (el.closest("[data-progress-rail]")) return "rail";
        if (el.closest("main")) return "main";
        return "other";
      }),
    );
  }
  const lastHeader = where.lastIndexOf("header");
  const firstRail = where.indexOf("rail");
  const lastRail = where.lastIndexOf("rail");
  const firstMain = where.indexOf("main");
  expect(firstRail).toBeGreaterThan(lastHeader);
  expect(lastRail - firstRail + 1).toBe(7);
  expect(firstMain).toBeGreaterThan(lastRail);
});
