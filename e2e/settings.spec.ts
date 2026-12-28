import { expect, isMobileProject, test } from "./fixtures";

// People who change their browser: larger text, a page at 400%, high contrast, paper, no scripts.

test("larger browser text: the first chapter stands still only while its words fit the window", async ({ page }, info) => {
  test.skip(isMobileProject(info), "the scene stands still on desktop only");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".cover-act[data-stays]")).toBeAttached();
  const scene = page.locator(".method-scene");
  await expect(scene).toHaveCSS("position", "sticky");
  await expect(page.locator(".method-step__title button")).toHaveCount(3);

  for (const size of ["125%", "150%", "175%", "200%"]) {
    await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const intro = Array.from(document.querySelector(".method-intro")!.children, (el) => el.getBoundingClientRect().bottom);
            return document.querySelector(".method-steps")!.getBoundingClientRect().top - Math.max(...intro);
          }),
        { message: size },
      )
      .toBeGreaterThan(4);
  }
  // While it stands still, every word is inside the window.
  await page.evaluate(() => (document.documentElement.style.fontSize = "175%"));
  await expect(scene).toHaveCSS("position", "sticky");
  const below = await scene.evaluate((el) => {
    const words = Array.from(el.querySelectorAll(".method-intro > *, .method-steps, .method-glass"), (part) => part.getBoundingClientRect().bottom);
    return Math.max(...words) - el.getBoundingClientRect().top - innerHeight;
  });
  expect(below).toBeLessThanOrEqual(0);
  await page.evaluate(() => (document.documentElement.style.fontSize = "250%"));
  await expect(scene).toHaveCSS("position", "relative");
  await expect(page.locator(".method-step__title button")).toHaveCount(0);
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  await expect(scene).toHaveCSS("position", "sticky");
});

test("a page at 400%: the dashboard's sheet fits the window, with its tabs and its button", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto("/");
  await expect(page.locator(".cover-act[data-stays]")).toBeAttached();
  const sheet = page.locator(".board-sheet");
  await sheet.scrollIntoViewIfNeeded();
  const over = await sheet.evaluate((el) =>
    Array.from(el.querySelectorAll("[role=tab], .board-page:not([hidden]) *, .board-sheet__foot *"))
      .filter((part) => part.getBoundingClientRect().right > innerWidth + 1)
      .map((part) => part.outerHTML.slice(0, 80)),
  );
  expect(over).toEqual([]);
  await expect(sheet.getByRole("link", { name: "See the sample dashboard" })).toBeVisible();
});

test("on paper every billing answer is open", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "printing is checked in Chromium");
  await page.goto("/pricing");
  await page.emulateMedia({ media: "print" });
  const shown = await page.locator(".pricing-ask details > p").evaluateAll((els) => els.map((el) => el.checkVisibility()));
  expect(shown.length).toBeGreaterThan(2);
  expect(shown).toEqual(shown.map(() => true));
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("the menu is a link to the pages at the foot", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator(".header-menu")).toBeHidden();
    await page.getByRole("link", { name: "Menu", exact: true }).click();
    await expect(page.getByRole("navigation", { name: "Footer" })).toBeInViewport();
  });
});
