import { expect, isMobileProject, scrollElementToTop, scrollToY, test } from "./fixtures";

// The page as a whole: the way back up, and nothing wider than the window.
test("back to top: appears after the cover, goes up and hands focus to the headline", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const button = page.locator(".to-top");
  await expect(button).toHaveAttribute("data-shown", "false");
  await scrollElementToTop(page, "#pricing", 0);
  // Below 1440px it comes when one turns back, so that it never lies over what one reads.
  if (await page.evaluate(() => innerWidth < 1440)) await expect(button).toHaveAttribute("data-shown", "false");
  await expect(async () => {
    // Again where a picture arrived at that very moment: the page's own movement counts as nobody's direction.
    await page.evaluate(() => scrollBy({ top: -220, behavior: "instant" as ScrollBehavior }));
    await expect(button).toHaveAttribute("data-shown", "true", { timeout: 1000 });
  }).toPass();
  await page.getByRole("button", { name: "Back to top" }).click();
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 8000 }).toBeLessThan(2);
  await expect(page.locator("#hero-title")).toBeFocused();
});

test("nothing makes the page wider than the window", async ({ page }, info) => {
  for (const width of isMobileProject(info) ? [320, 390, 430] : [820, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/", { waitUntil: "load" });
    await scrollToY(page, 2000);
    const over = await page.evaluate(() => {
      window.scrollTo({ left: 400, top: scrollY, behavior: "instant" as ScrollBehavior });
      return { x: scrollX, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect({ width, ...over }).toEqual({ width, x: 0, wide: 0 });
  }
});
