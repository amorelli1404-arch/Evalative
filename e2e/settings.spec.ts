import { expect, isMobileProject, test } from "./fixtures";

// People who change their browser: larger text, a page at 400%, high contrast, paper, no scripts.

test("larger browser text: chapter 4 stands still only while its words fit the window", async ({ page }, info) => {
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
  await expect(scene).toHaveCSS("position", "relative");
  await expect(page.locator(".method-step__title button")).toHaveCount(0);
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  await expect(scene).toHaveCSS("position", "sticky");
});

test("larger browser text: the questions stay inside their photos", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  const out = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>(".choice"))
      .filter((el) => !el.hasAttribute("data-open") && el.querySelector(".choice__open"))
      .map((el) => {
        const words = el.querySelector(".choice__question")!.getBoundingClientRect();
        const seen = el.querySelector(".choice__open")!.getBoundingClientRect();
        // the ring lies 7px inside the visible part, whatever the layout
        const ring = getComputedStyle(el.querySelector(".choice__open")!, "::after");
        const part = {
          left: seen.left + parseFloat(ring.left) - 7,
          right: seen.right - parseFloat(ring.right) + 7,
          top: seen.top + parseFloat(ring.top) - 7,
          bottom: seen.bottom - parseFloat(ring.bottom) + 7,
        };
        return Math.max(words.right - part.right, words.bottom - part.bottom, part.top - words.top, part.left - words.left);
      }),
  );
  expect(out).toHaveLength(2); // the open one has room, and the planned one is no button
  for (const over of out) expect(over).toBeLessThanOrEqual(1);
});

test("a page at 400%: the sample report scrolls as a whole", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto("/");
  await expect(page.locator(".cover-act[data-stays]")).toBeAttached();
  const button = page.getByRole("button", { name: "Open the full sample report" });
  await button.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200); // the sheet rises into place
  await button.click();
  const report = page.locator(".report");
  await expect(report).toBeVisible();
  const [seen, all] = await report.evaluate((el) => [el.clientHeight, el.scrollHeight]);
  expect(seen).toBeGreaterThan(200);
  expect(all).toBeGreaterThan(seen);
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

test("in a low, wide window the film's caption and its total stand side by side", async ({ page }) => {
  for (const [width, height] of [
    [932, 430],
    [1024, 480],
    [1280, 500],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator(".cinema-track")).not.toHaveAttribute("data-mode", "pending");
    const gap = await page.evaluate(() => {
      const words = Math.max(...Array.from(document.querySelectorAll(".cinema-sheet .cinema-beat"), (el) => el.getBoundingClientRect().right));
      const beats = Array.from(document.querySelectorAll<HTMLElement>(".cinema-sheet .cinema-beat"), (el) => el.scrollWidth - el.clientWidth);
      return { words: document.querySelector(".cinema-sum")!.getBoundingClientRect().left - words, over: Math.max(...beats) };
    });
    expect(gap.words, `${width}x${height}`).toBeGreaterThanOrEqual(0);
    expect(gap.over, `${width}x${height}`).toBeLessThanOrEqual(1);
  }
});
