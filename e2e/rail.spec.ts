import { CHAPTER_IDS, expect, isMobileProject, scrollIntoChapter, scrollToY, test } from "./fixtures";

// T3: desktop progress rail (>= 1280px).
test.beforeEach(({}, info) => {
  test.skip(isMobileProject(info), "desktop rail only");
});

test("rail hidden over the cover, tracks the active chapter, focuses headings", async ({ page }) => {
  await page.goto("/");
  const rail = page.locator("[data-progress-rail]");
  await expect(rail).toHaveCSS("opacity", "0");

  await scrollIntoChapter(page, "flight", 300);
  await expect(rail.locator('a[href="#flight"]')).toHaveAttribute("aria-current", "location");
  await expect(rail.locator('a[href="#flight"]')).toContainText("3");
  await expect(rail).toHaveCSS("opacity", "1");

  await rail.locator('a[href="#independence"]').click();
  await expect(page).toHaveURL(/#independence$/);
  await expect.poll(() => page.evaluate(() => document.activeElement?.id), { timeout: 8000 }).toBe("independence-title");
});

test("the rail never sits on the cover's headline or button", async ({ page }) => {
  await page.goto("/");
  const seen: string[] = [];
  let shown = false;
  // Around the point where chapter 1 reaches the middle of the window.
  const from = await page.locator(`#${CHAPTER_IDS[0]}`).evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2) - 60);
  for (let y = from; y <= from + 300; y += 15) {
    await scrollToY(page, y, 340); // the rail fades for 280 ms
    const { opacity, gap } = await page.evaluate((first) => {
      const rail = document.querySelector("[data-progress-rail]")!;
      // The cover stays: what one sees of its copy ends where the first chapter begins.
      const copy = document.querySelector(".cover-copy")!.getBoundingClientRect();
      const chapter = document.getElementById(first)!.getBoundingClientRect().top;
      const seen = Math.min(copy.bottom, chapter);
      return {
        opacity: Number(getComputedStyle(rail).opacity),
        gap: seen > copy.top ? rail.getBoundingClientRect().top - seen : 1,
      };
    }, CHAPTER_IDS[0]);
    if (opacity > 0.05 && gap < 0) seen.push(`scroll ${y}: ${Math.round(gap)}px`);
    shown ||= opacity > 0.95;
  }
  expect(seen).toEqual([]);
  expect(shown).toBe(true);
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
  expect(lastRail - firstRail + 1).toBe(CHAPTER_IDS.length);
  expect(firstMain).toBeGreaterThan(lastRail);
});
