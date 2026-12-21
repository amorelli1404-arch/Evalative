import { expect, scrollIntoChapter, test } from "./fixtures";

// T2: the hero form opens the demo on its questions; a decision row in 02 opens them in place.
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

  test("picking 'Keep renting, or buy?' opens its question, verdict and way back in the same card", async ({ page }) => {
    await page.goto("/");
    await scrollIntoChapter(page, "decisions", 600);
    const link = page.locator('[data-decision-row="buy"]').getByRole("link", { name: /Keep renting, or buy/ });
    await link.scrollIntoViewIfNeeded();
    await link.click();

    const card = page.locator("[data-demo-card]");
    await expect(card).toHaveAttribute("data-demo-goal", "rent_vs_buy");
    await expect(card).toBeInViewport();
    await expect.poll(() => card.evaluate((el) => el.contains(document.activeElement))).toBe(true);

    await expect(page.locator("#decisions [data-chapter-backdrop]")).toHaveAttribute("data-chapter-backdrop", "living");
    await expect(card).toContainText("Question 1 of 1");
    await card.getByRole("button", { name: "I rent where I live" }).click();
    await expect(card.getByRole("heading", { name: /Sample verdict: Keep renting or buy/ })).toBeVisible();
    await expect(card).toContainText(/Sample data/i);
    await card.getByRole("button", { name: "Start over" }).click();
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-decision-goal"))).toBe("rent_vs_buy");
  });

  // The copy says "one or two questions": hold it to that.
  test("no path asks more than two questions", async ({ page }) => {
    for (const goal of ["renovation_evaluation", "sell_vs_rent", "rent_vs_buy"]) {
      await page.goto(`/?decision=${goal}#demo`);
      await expect(page.locator("[data-demo-card]")).toContainText(goal === "renovation_evaluation" ? "Question 1 of 2" : "Question 1 of 1");
    }
  });

  test("refinance is not offered as working", async ({ page }) => {
    await page.goto("/");
    const row = page.locator('[data-decision-row="refinance"]');
    await expect(row).toContainText(/coming soon/i);
    await expect(row.locator("a, button")).toHaveCount(0);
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
