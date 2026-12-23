import { expect, scrollIntoChapter, test } from "./fixtures";

// T2: the cover's button opens the demo on its questions; a decision row in chapter 3 opens them in place.
test.describe("with JS", () => {
  test("the cover hands its decision to the demo and focuses it", async ({ page, baseURL }) => {
    await page.goto("/");
    await page.locator('label[for="cover-decision-sell_vs_rent"]').click();
    await expect(page.getByRole("radio", { name: "Sell or rent" })).toBeChecked();
    await page.getByRole("link", { name: "Get a sample verdict" }).click();

    const card = page.locator("[data-demo-card]");
    await expect(card).toHaveAttribute("data-demo-goal", "sell_vs_rent");
    await expect(card).toBeInViewport();
    expect(page.url()).toBe(`${baseURL}/`);
    await expect.poll(() => card.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  });

  test("picking 'Keep renting, or buy?' opens its question, verdict and way back in the same card", async ({ page }) => {
    await page.goto("/");
    await scrollIntoChapter(page, "decisions", 600);
    const row = page.locator('[data-decision-row="buy"]');
    await row.scrollIntoViewIfNeeded();
    await expect(row.getByRole("link")).toBeHidden(); // its photo is closed: the first press opens it
    await row.getByRole("button", { name: /Keep renting, or buy/ }).click();
    await row.getByRole("link", { name: /See the sample verdict/ }).click();

    const card = page.locator("[data-demo-card]");
    await expect(card).toHaveAttribute("data-demo-goal", "rent_vs_buy");
    await expect(card).toBeInViewport();
    await expect.poll(() => card.evaluate((el) => el.contains(document.activeElement))).toBe(true);

    await expect(page.locator("#decisions [data-chapter-backdrop]")).toHaveAttribute("data-chapter-backdrop", "facade");
    await expect(card).toContainText("Question 1 of 1");
    await card.getByRole("button", { name: "I rent where I live" }).click();
    await expect(card.getByRole("heading", { name: /Sample verdict: Keep renting or buy/ })).toBeVisible();
    await expect(card).toContainText(/Sample data/i);
    await card.getByRole("button", { name: "Start over" }).click();
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-decision-goal"))).toBe("rent_vs_buy");
  });

  for (const [kitchen, project, figure] of [
    ["Never updated", "Major kitchen remodel", "66%"],
    ["Updated 5-15 years ago", "Minor kitchen remodel", "108%"],
  ]) {
    test(`the report is about the answer it was opened from: ${project}`, async ({ page }) => {
      await page.goto("/?decision=renovation_evaluation#demo");
      const card = page.locator("[data-demo-card]");
      await card.getByRole("button", { name: "I own it and live in it" }).click();
      await card.getByRole("button", { name: kitchen }).click();
      await expect(card).toContainText(figure);
      await card.getByRole("button", { name: "Open the full sample report" }).click();
      const report = page.getByRole("dialog");
      await expect(report).toContainText(figure);
      await expect(report).toContainText(project);
    });
  }

  // The copy says "one or two questions": hold it to that.
  test("no path asks more than two questions", async ({ page }) => {
    for (const goal of ["renovation_evaluation", "sell_vs_rent", "rent_vs_buy"]) {
      await page.goto(`/?decision=${goal}#demo`);
      await expect(page.locator("[data-demo-card]")).toContainText(goal === "renovation_evaluation" ? "Question 1 of 2" : "Question 1 of 1");
    }
  });

  test("the question and the sample home never lie on each other while the page scrolls", async ({ page }) => {
    await page.goto("/?decision=sell_vs_rent#demo");
    const card = page.locator("[data-demo-card]");
    await expect(card).toHaveAttribute("data-demo-goal", "sell_vs_rent");
    await card.getByRole("button", { name: "I own it and live in it" }).click();
    await expect(card).toContainText("Rent it out");
    const smallest = await page.evaluate(async () => {
      const head = document.querySelector(".sample__head")!;
      const facts = document.querySelector(".home-facts")!;
      const top = document.querySelector(".sample")!.getBoundingClientRect().top + scrollY;
      const end = top + document.querySelector<HTMLElement>(".sample")!.offsetHeight;
      let gap = Infinity;
      for (let y = top - innerHeight; y < end; y += 40) {
        scrollTo({ top: y, behavior: "instant" });
        await new Promise((done) => setTimeout(done, 0));
        gap = Math.min(gap, facts.getBoundingClientRect().top - head.getBoundingClientRect().bottom);
      }
      return gap;
    });
    expect(smallest).toBeGreaterThan(16);
  });

  test("refinance is not offered as working", async ({ page }) => {
    await page.goto("/");
    const row = page.locator('[data-decision-row="refinance"]');
    await expect(row).toContainText(/in the Max sample only/i);
    await expect(row.locator("a, button")).toHaveCount(0);
  });
});

test.describe("without JS", () => {
  test.use({ javaScriptEnabled: false });

  test("the cover's button lands on /?decision=rent_vs_buy#demo", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".cover-card__tabs")).toBeHidden(); // the tabs need JS
    await page.getByRole("link", { name: "Get a sample verdict" }).click();
    await page.waitForURL(/\?decision=rent_vs_buy#demo$/);
  });
});
