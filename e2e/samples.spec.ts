import { expect, isMobileProject, test } from "./fixtures";

// The public sample dashboards: open without an account, say what they are, agree with the homepage.
const word = 'img[src="/brand/evalative-wordmark.png"]:visible';

for (const plan of ["Pro", "Max"] as const) {
  const path = `/demo-dashboard-${plan.toLowerCase()}`;
  const other = plan === "Pro" ? "Max" : "Pro";

  test(`the sample ${plan} dashboard opens on its analysis and says it is a sample`, async ({ page }) => {
    await page.goto(`${path}?view=overview`, { waitUntil: "load" });
    await expect(page.getByRole("note").first()).toHaveText(/^Sample dashboard\. It starts from a sample home, judged as a rental investment\. Real addresses.*don.t work yet\.$/);
    await expect(page.locator("h1")).toHaveText("Sample property");
    await expect(page.getByText("Investment verdict", { exact: true }).first()).toBeVisible();
    await expect(page.locator(word).first()).toBeVisible();
    // A real address cannot be looked up yet, so the page does not ask for one.
    await expect(page.getByRole("button", { name: "Use your own figures" }).first()).toBeVisible();
    await expect(page.getByText(/Analyze your own property|Connect the real address|Connect an address/)).toHaveCount(0);
    // Nothing is on sale, so nothing here can be cancelled.
    expect(await page.locator("body").innerText()).not.toMatch(/bank-grade|cancel anytime/i);
    // The other sample opens on its analysis too.
    await page.getByRole("link", { name: `See the ${other} sample` }).click();
    await expect(page).toHaveURL(new RegExp(`/demo-dashboard-${other.toLowerCase()}\\?view=overview`));
    await expect(page.locator("h1")).toHaveText("Sample property");
  });
}

test("the homepage and the sample dashboard give the same answer", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const figure = (await page.locator("#verdict").innerText()).match(/\$\d{2,3},\d{3}/g) ?? [];
  await page.goto("/demo-dashboard-max?view=capital_decision", { waitUntil: "load" });
  await expect(page.locator("main")).toContainText("Buying leaves you $80,755 better off than renting over 7 years");
  expect(figure).toContain("$80,755");
});

test("a jump inside a sample stops right under its bar", async ({ page }) => {
  await page.goto("/demo-dashboard-max?view=metrics", { waitUntil: "load" });
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 15_000 }).toBeGreaterThan(100);
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop)).toBe("0px");
  await page.goto("/pricing", { waitUntil: "load" });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop)).toBe("88px");
});

test("the real dashboard still asks for an account", async ({ page }) => {
  await page.goto("/dashboard?view=overview", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await expect(page.getByText("Investment verdict")).toHaveCount(0);
});

test("public pages do not fetch the workspace's typefaces", async ({ page }, info) => {
  test.skip(isMobileProject(info), "one look is enough");
  const fonts: string[] = [];
  page.on("request", (r) => r.resourceType() === "font" && fonts.push(r.url()));
  await page.goto("/", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.length).toBeLessThanOrEqual(2);
});
