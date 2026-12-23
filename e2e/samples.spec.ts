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

const SCRIPTS = /\/_next\/static\/chunks\/.*\.js$/;

test("a sample asked for another view does not show its analysis first", async ({ page }) => {
  await page.route(SCRIPTS, (route) => route.abort());
  const view = page.locator("[data-view-content]");
  await page.goto("/demo-dashboard-max?view=overview", { waitUntil: "domcontentloaded" });
  await expect(view).toBeVisible();
  for (const search of ["?view=capital_decision", ""]) {
    await page.goto(`/demo-dashboard-max${search}`, { waitUntil: "domcontentloaded" });
    await expect(view, search).toBeHidden();
  }
  // If the scripts never arrive, the analysis is still there to read.
  await expect(view).toBeVisible({ timeout: 12_000 });
});

test("an entrance that was over before the scripts arrived does not wait to play again", async ({ page }) => {
  await page.route(SCRIPTS, async (route) => {
    await new Promise((done) => setTimeout(done, 1000));
    await route.continue();
  });
  await page.goto("/demo-dashboard-pro?view=overview", { waitUntil: "load" });
  const view = page.locator("[data-view-content]");
  await expect(view).toHaveAttribute("data-view-content", "true");
  await expect(view).not.toHaveClass(/ws-in-/);
});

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

test("between 1024 and 1280 px the analysis stands in its place before the scripts are there", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a sidebar only on wide screens");
  await page.setViewportSize({ width: 1100, height: 800 });
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route(SCRIPTS, async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  await page.goto("/demo-dashboard-max?view=overview", { waitUntil: "commit" });
  const view = page.locator("[data-view-content]");
  await expect(view).toBeVisible();
  await page.waitForTimeout(700); // its entrance
  const left = () => view.evaluate((el) => Math.round(el.getBoundingClientRect().left));
  const before = await left();
  release();
  await expect(page.locator('.ws-frame[data-sidebar="rail"]')).toBeAttached();
  await page.waitForTimeout(500);
  expect(Math.abs((await left()) - before)).toBeLessThan(2);
});

test("the sidebar closes and opens without leaving anything out of place, also when pressed twice", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a sidebar only on wide screens");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/demo-dashboard-max?view=overview", { waitUntil: "load" });
  const frame = page.locator(".ws-frame");
  const toggle = page.locator(".ws-sidebar-toggle");
  await expect(frame).toHaveAttribute("data-sidebar", "open");
  const place = () => page.locator("[data-view-content]").evaluate((el) => [el.getBoundingClientRect().left, el.getBoundingClientRect().width].map(Math.round));
  const still = () => expect.poll(() => frame.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity).length)).toBe(0);
  await still();
  const open = await place();
  await toggle.click();
  await page.waitForTimeout(80);
  await toggle.click();
  await expect(frame).toHaveAttribute("data-sidebar", "open");
  await still();
  await expect.poll(place).toEqual(open); // Safari's rectangles are those of the last frame drawn
  await toggle.click();
  await expect(frame).toHaveAttribute("data-sidebar", "rail");
  await still();
  const rail = await place();
  expect(rail[0]).toBeLessThan(open[0]);
  expect(rail[1]).toBeGreaterThan(open[1]);
});

test("a counting figure ends on its value", async ({ page }) => {
  await page.goto("/demo-dashboard-max?view=financial", { waitUntil: "load" });
  await expect(page.locator(".ws-count-live").first()).toBeAttached();
  const apart = () =>
    page.locator(".ws-count-live").evaluateAll((els) => els.filter((el) => el.textContent !== el.nextElementSibling?.textContent).map((el) => `${el.textContent} instead of ${el.nextElementSibling?.textContent}`));
  await expect.poll(apart).toEqual([]);
  const before = await page.locator(".ws-count-final").allTextContents();
  const input = page.locator('main input[type="number"]:visible, main input[inputmode="decimal"]:visible, main input[inputmode="numeric"]:visible').first();
  await input.fill("500000");
  await input.press("Tab");
  await expect.poll(() => page.locator(".ws-count-final").allTextContents()).not.toEqual(before);
  await expect.poll(apart).toEqual([]);
});
