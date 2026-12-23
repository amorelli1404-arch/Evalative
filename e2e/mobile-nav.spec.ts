import { expect, isMobileProject, scrollIntoChapter, test } from "./fixtures";

// T4: header chapter label, menu and segmented bar below 1280px.
test.beforeEach(({}, info) => {
  test.skip(!isMobileProject(info), "mobile only");
});

test("chapter label, menu groups and the 7-segment bar", async ({ page }) => {
  await page.goto("/");
  await scrollIntoChapter(page, "verdict", 300);
  const label = page.locator("[data-chapter-label]");
  await expect(label).toHaveText(/04\/07\s*·\s*See a sample verdict/);
  await label.click();
  await expect(page.locator("#mobile-menu")).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest("[data-menu-chapters]")))).toBe(true);
  await expect(page.locator("[data-chapter-bar] [data-bar-segment]")).toHaveCount(7);
});

for (const width of [1200, 900]) {
  test(`menu-button header and no rail at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
    await expect(page.locator("[data-progress-rail]")).toBeHidden();
  });
}
