import { expect, scrollIntoChapter, test } from "./fixtures";

// T2: hero form and "Try this decision" pre-fill the demo and bring it into view.
test.describe("with JS", () => {
  test("hero hand-off pre-fills the demo and focuses it", async ({ page, baseURL }) => {
    await page.goto("/");
    await page.locator('label[for="hero-decision-sell_vs_rent"]').click();
    await expect(page.getByRole("radio", { name: /Sell or rent it out/ })).toBeChecked();
    await page.getByRole("button", { name: "See a sample verdict" }).click();

    const card = page.locator("[data-demo-card]");
    await expect(card).toHaveAttribute("data-demo-goal", "sell_vs_rent");
    await expect(card).toBeInViewport();
    expect(page.url()).toBe(`${baseURL}/`);
    await expect.poll(() => card.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  });

  test("'Try this decision' on the Keep-renting row pre-fills rent_vs_buy", async ({ page }) => {
    await page.goto("/");
    await scrollIntoChapter(page, "decisions", 600);
    const link = page.locator('[data-decision-row="buy"]').getByRole("link", { name: /Try this decision/ }).first();
    await link.scrollIntoViewIfNeeded();
    await link.click();

    const card = page.locator("[data-demo-card]");
    await expect(card).toHaveAttribute("data-demo-goal", "rent_vs_buy");
    await expect(card).toBeInViewport();
    await expect.poll(() => card.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  });
});

test.describe("without JS", () => {
  test.use({ javaScriptEnabled: false });

  test("the hero form lands on /?decision=sell_vs_rent#demo", async ({ page }) => {
    await page.goto("/");
    await page.locator('label[for="hero-decision-sell_vs_rent"]').click();
    await expect(page.getByRole("radio", { name: /Sell or rent it out/ })).toBeChecked();
    await page.getByRole("button", { name: "See a sample verdict" }).click();
    await page.waitForURL(/\?decision=sell_vs_rent#demo$/);
  });
});
