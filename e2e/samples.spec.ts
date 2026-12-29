import type { TabKey } from "../components/dashboard/PremiumDashboard";
import { dashboardHref, type DashboardViewId } from "../components/marketing/dashboard/links";
import PICTURES from "../components/marketing/dashboard/pictures.json";
import { DASHBOARD_VIEWS } from "../components/marketing/dashboard/views";
import { SAMPLE_VALUATION } from "../lib/marketingValuation";
import { viewOf } from "../lib/workspaceNav";
import { logInAs } from "./account";
import { expect, isMobileProject, test } from "./fixtures";

// The public sample dashboard: opens without an account, says what it is, agrees with the homepage.
const word = 'img[src="/brand/evalative-wordmark.png"]:visible';

test("the sample dashboard opens on its analysis and says it is a sample", async ({ page }) => {
  await page.goto("/sample-dashboard?view=overview", { waitUntil: "load" });
  await expect(page.getByRole("note").first()).toHaveText(/^Sample dashboard\. It opens on a made-up agency with sample clients, listings and figures/);
  await expect(page.locator("h1")).toHaveText("Sample property");
  await expect(page.getByText("Investment verdict", { exact: true }).first()).toBeVisible();
  await expect(page.locator(word).first()).toBeVisible();
  // An address cannot be looked up here, so the page does not ask for one.
  await expect(page.getByRole("button", { name: "Enter a property's figures" }).first()).toBeVisible();
  await expect(page.getByText(/Analyze your own property|Connect the real address|Connect an address/)).toHaveCount(0);
  // Nothing is on sale, so nothing here can be cancelled.
  expect(await page.locator("body").innerText()).not.toMatch(/bank-grade|cancel anytime/i);
});

const SCRIPTS = /\/_next\/static\/chunks\/.*\.js$/;

test("a sample asked for another view does not show its analysis first", async ({ page }) => {
  await page.route(SCRIPTS, (route) => route.abort());
  const view = page.locator("[data-view-content]");
  await page.goto("/sample-dashboard?view=overview", { waitUntil: "domcontentloaded" });
  await expect(view).toBeVisible();
  for (const search of ["?view=capital_decision", ""]) {
    await page.goto(`/sample-dashboard${search}`, { waitUntil: "domcontentloaded" });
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
  await page.goto("/sample-dashboard?view=overview", { waitUntil: "load" });
  const view = page.locator("[data-view-content]");
  await expect(view).toHaveAttribute("data-view-content", "true");
  await expect(view).not.toHaveClass(/ws-in-/);
});

/** The sections that used to offer the address form, a way to it, or a problem with an account nobody has. */
const SECTIONS: TabKey[] = [
  "home", "overview", "properties", "valuation", "financial", "rental", "compare", "market_intelligence", "neighborhood",
  "renovation", "evaluate", "export", "alerts", "advisor", "monitoring", "monthly", "leads", "profit",
];
/** Blames an account nobody has, or asks for an address nobody can look up. */
const NOT_FOR_A_SAMPLE = /session has ended|sign in again|could not be (loaded|read|reached)|not available yet|\bconnect (a|an|another|the)( real)? (property|address)\b/i;

test("no section of the sample dashboard asks for an address or blames an account", async ({ page, context }) => {
  // Clients belong to an account, so Today waits for the log-in to say that nobody is logged in.
  await logInAs(context, { name: null });
  for (const view of SECTIONS) {
    await page.goto(`/sample-dashboard?view=${view}`, { waitUntil: "load" });
    // The server sends the home view; the section asked for takes its place once the page runs.
    const content = page.getByRole("region", { name: viewOf(view)?.label, exact: true }).first();
    await expect(content.locator("h1, h2").first(), view).toBeVisible();
    await expect(content.locator('[aria-busy="true"]'), view).toHaveCount(0);
    await expect(page.getByRole("form", { name: "Look up a property by its address" }), view).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^(connect|analyze your own)\b/i }), view).toHaveCount(0);
    await expect(page.getByRole("button", { name: /try (again|loading mine again)/i }), view).toHaveCount(0);
    expect(await content.innerText(), view).not.toMatch(NOT_FOR_A_SAMPLE);
  }
});

test("a sample starts on the sample home, whatever address was open in this browser before", async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, "a-property-from-before"), "evalative.dashboard.propertyId.v1");
  await page.goto("/sample-dashboard?view=overview", { waitUntil: "load" });
  await expect(page.getByText("Investment verdict", { exact: true }).first()).toBeVisible();
  await expect(page.locator("h1")).toHaveText("Sample property");
  expect(await page.locator("main").innerText()).not.toMatch(NOT_FOR_A_SAMPLE);
});

// The homepage shows photographs of these pages (scripts/build-dashboard-pictures.mjs). The script also
// writes down the figures one can read in them. If this fails, a page has changed: make the pictures again.
test("the pages on the homepage's pictures still show the figures in the pictures", async ({ page, context }, info) => {
  test.skip(isMobileProject(info), "the figures are read from the wide pictures");
  await logInAs(context, { name: null }); // valuations and listings wait for the log-in to say that nobody is logged in
  await page.setViewportSize({ width: 1240, height: 900 });
  const content = page.locator("#workspace-content");
  for (const [view, figures] of Object.entries(PICTURES)) {
    // Today's list names no amount, and an opportunity the one of its listing.
    expect(figures.length, view).toBeGreaterThanOrEqual(view === "home" ? 0 : view === "opportunities" ? 1 : 3);
    await page.goto(dashboardHref(view as DashboardViewId), { waitUntil: "load" });
    if (view === "valuations") {
      await content.getByRole("button", { name: SAMPLE_VALUATION.address, exact: true }).locator("visible=true").first().click();
      await page.getByRole("navigation", { name: "Steps of the valuation" }).getByRole("button", { name: /^Value range/ }).click();
    }
    for (const figure of figures) await expect(content, `${figure} on ${view}`).toContainText(figure);
  }
});

test("the homepage names figures that can be read in its pictures of the dashboard", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.getByRole("group", { name: "Sample valuation" })).toContainText(SAMPLE_VALUATION.range);
  await expect(page.locator("#dashboard")).toContainText(SAMPLE_VALUATION.range);
  const named = DASHBOARD_VIEWS.find((view) => view.id === "valuations")!.text.match(/\$[\d,]*\d/g) ?? [];
  expect(named.length).toBeGreaterThan(0);
  for (const figure of named) expect(PICTURES.valuations).toContain(figure);
});

test("a jump inside a sample stops right under its bar", async ({ page }) => {
  await page.goto("/sample-dashboard?view=metrics", { waitUntil: "load" });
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
  await page.goto("/sample-dashboard?view=overview", { waitUntil: "commit" });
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
  await page.goto("/sample-dashboard?view=overview", { waitUntil: "load" });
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
  await page.goto("/sample-dashboard?view=financial", { waitUntil: "load" });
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
