import { expect, openFigures, scrollIntoChapter, test } from "./fixtures";

// T2: the cover's link opens the sample answer; a decision row in chapter 3 opens it in place.
test.describe("with JS", () => {
  test("the cover hands its decision to the demo and focuses it", async ({ page, baseURL }) => {
    await page.goto("/");
    await page.locator('label[for="cover-decision-sell_vs_rent"]').click();
    await expect(page.getByRole("radio", { name: "Sell or rent" })).toBeChecked();
    await page.locator("#top").getByRole("link", { name: "See a sample answer" }).click();

    const card = page.locator("[data-demo-card]");
    await expect(card).toHaveAttribute("data-demo-goal", "sell_vs_rent");
    await expect(card).toBeInViewport();
    expect(page.url()).toBe(`${baseURL}/`);
    await expect.poll(() => page.evaluate(() => document.activeElement?.textContent ?? "")).toMatch(/^Sample answer: Sell or rent/);
  });

  test("picking 'Keep renting, or buy?' opens its answer and the way back in the same card", async ({ page }) => {
    await page.goto("/");
    await scrollIntoChapter(page, "decisions", 600);
    const row = page.locator('[data-decision-row="buy"]');
    await row.scrollIntoViewIfNeeded();
    await expect(row.getByRole("link")).toBeHidden(); // its photo is closed: the first press opens it
    await row.getByRole("button", { name: /Keep renting, or buy/ }).click();
    await row.getByRole("link", { name: /See the answer/ }).click();

    const card = page.locator("[data-demo-card]");
    await expect(card).toHaveAttribute("data-demo-goal", "rent_vs_buy");
    await expect(card).toBeInViewport();
    await expect.poll(() => card.evaluate((el) => el.contains(document.activeElement))).toBe(true);

    await expect(page.locator("#decisions [data-chapter-backdrop]")).toHaveAttribute("data-chapter-backdrop", "facade");
    await expect(card.getByRole("heading", { name: /Sample answer: Keep renting or buy/ })).toBeVisible();
    await expect(card).toContainText(/A sample home, not a real address/i);
    await card.getByRole("button", { name: "Start over" }).click();
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-decision-goal"))).toBe("rent_vs_buy");
  });

  for (const [kitchen, project, figure] of [
    ["Never updated", "Major kitchen remodel", "66%"],
    ["Updated 5-15 years ago", "Minor kitchen remodel", "108%"],
  ]) {
    test(`the answer names its project and leads to that page of the dashboard: ${project}`, async ({ page }) => {
      await page.goto("/?decision=renovation_evaluation#demo");
      const card = page.locator("[data-demo-card]");
      await card.getByRole("button", { name: kitchen }).click();
      await expect(card).toContainText(figure);
      await expect(card).toContainText(project);
      await expect(card.getByRole("link", { name: "See it in the dashboard" })).toHaveAttribute("href", "/demo-dashboard-max?view=renovation");
    });
  }

  // Nothing is asked that the answer does not use.
  test("only a renovation asks something first", async ({ page }) => {
    for (const goal of ["renovation_evaluation", "sell_vs_rent", "rent_vs_buy"]) {
      await page.goto(`/?decision=${goal}#demo`);
      await expect(page.locator("[data-demo-card]")).toHaveAttribute("data-demo-step", goal === "renovation_evaluation" ? "question" : "result");
    }
  });

  test("the question and the sample home never lie on each other while the page scrolls", async ({ page }) => {
    await page.goto("/?decision=sell_vs_rent#demo");
    const card = page.locator("[data-demo-card]");
    await expect(card).toHaveAttribute("data-demo-goal", "sell_vs_rent");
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

  test("refinance is answered in the dashboard, and its photo leads there", async ({ page }) => {
    test.fixme(true, "The homepage still offers an answer the dashboard no longer has. Its pages are rewritten in Stage 6.");
    await page.goto("/");
    const row = page.locator('[data-decision-row="refinance"]');
    await expect(row.locator("button")).toHaveCount(0);
    await row.getByRole("link", { name: /See it in the dashboard/ }).click();
    await expect(page).toHaveURL(/\/demo-dashboard-max\?view=capital_decision&decision=refinance/);
    await expect(page.getByRole("heading", { name: "Should your client refinance or keep the current mortgage?" })).toBeVisible();
    await openFigures(page);
    await expect(page.getByLabel("New rate")).toBeVisible();
  });

  test("a press on the refinance photo counts, also while the row is still coming up", async ({ page }) => {
    test.fixme(true, "The homepage still offers an answer the dashboard no longer has. Its pages are rewritten in Stage 6.");
    await page.goto("/");
    const link = page.locator('[data-decision-row="refinance"]').getByRole("link");
    await link.scrollIntoViewIfNeeded();
    const box = (await link.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(400);
    await page.mouse.up();
    await expect(page).toHaveURL(/decision=refinance/);
  });

  test("the answer to selling or renting opens the dashboard on that decision", async ({ page }) => {
    await page.goto("/?decision=sell_vs_rent#demo");
    const href = await page.locator("[data-demo-card]").getByRole("link", { name: "See it in the dashboard", exact: true }).getAttribute("href");
    await page.goto(href!);
    await expect(page.getByRole("heading", { name: "Should your client sell or rent it out?" })).toBeVisible();
  });

  test("after Start over, the cover's link brings the whole answer into view again", async ({ page }) => {
    await page.goto("/?decision=sell_vs_rent#demo");
    const card = page.locator("[data-demo-card]");
    await card.getByRole("button", { name: "Start over" }).click();
    await expect(card).toHaveAttribute("data-demo-step", "decision");
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.locator("#top").getByRole("link", { name: "See a sample answer" }).click();
    await expect(card).toHaveAttribute("data-demo-goal", "rent_vs_buy");
    await page.waitForTimeout(2500); // the ride down
    await expect.poll(() => card.evaluate((el) => Math.abs(el.getBoundingClientRect().top - 88))).toBeLessThan(6);
  });
});

test.describe("without JS", () => {
  test.use({ javaScriptEnabled: false });

  test("the cover's link lands on /?decision=rent_vs_buy#demo", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".cover-card__tabs")).toBeHidden(); // the tabs need JS
    await page.locator("#top").getByRole("link", { name: "See a sample answer" }).click();
    await page.waitForURL(/\?decision=rent_vs_buy#demo$/);
  });
});
