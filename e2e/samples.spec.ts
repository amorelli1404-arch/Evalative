import type { TabKey } from "../components/dashboard/PremiumDashboard";
import { viewOf } from "../lib/workspaceNav";
import { expect, isMobileProject, test } from "./fixtures";

// The public sample dashboards: open without an account, say what they are, agree with the homepage.
const word = 'img[src="/brand/evalative-wordmark.png"]:visible';

for (const plan of ["Pro", "Max"] as const) {
  const path = `/demo-dashboard-${plan.toLowerCase()}`;
  const other = plan === "Pro" ? "Max" : "Pro";

  test(`the sample ${plan} dashboard opens on its analysis and says it is a sample`, async ({ page }) => {
    await page.goto(`${path}?view=overview`, { waitUntil: "load" });
    await expect(page.getByRole("note").first()).toHaveText(/^Sample dashboard\. The figures are for a sample home, judged as a rental investment, not a real address\./);
    await expect(page.locator("h1")).toHaveText("Sample property");
    await expect(page.getByText("Investment verdict", { exact: true }).first()).toBeVisible();
    await expect(page.locator(word).first()).toBeVisible();
    // An address cannot be looked up here, so the page does not ask for one.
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

/** The sections that used to offer the address form, a way to it, or a problem with an account nobody has. */
const SECTIONS: TabKey[] = [
  "home", "overview", "properties", "valuation", "financial", "rental", "compare", "market_intelligence", "neighborhood",
  "renovation", "evaluate", "export", "alerts", "advisor", "monitoring", "monthly",
];
/** Blames an account nobody has, or asks for an address nobody can look up. */
const NOT_FOR_A_SAMPLE = /session has ended|sign in again|could not be (loaded|read|reached)|not available yet|\bconnect (a|an|another|the)( real)? (property|address)\b/i;

for (const plan of ["pro", "max"] as const) {
  test(`no section of the sample ${plan} dashboard asks for an address or blames an account`, async ({ page }) => {
    for (const view of SECTIONS) {
      await page.goto(`/demo-dashboard-${plan}?view=${view}`, { waitUntil: "load" });
      // The server sends the home view; the section asked for takes its place once the page runs.
      const content = page.getByRole("region", { name: viewOf(view)?.label, exact: true }).first();
      await expect(content.locator("h1, h2").first(), view).toBeVisible();
      await expect(content.locator('[aria-busy="true"]'), view).toHaveCount(0);
      await expect(page.getByLabel("Street address"), view).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^(connect|analyze your own)\b/i }), view).toHaveCount(0);
      await expect(page.getByRole("button", { name: /try (again|loading mine again)/i }), view).toHaveCount(0);
      expect(await content.innerText(), view).not.toMatch(NOT_FOR_A_SAMPLE);
    }
  });
}

test("the advisor of a sample does not send anyone to connect an address", async ({ page }) => {
  await page.goto("/demo-dashboard-max?view=advisor", { waitUntil: "load" });
  await page.getByRole("button", { name: "Has the value changed since the last valuation?" }).first().click();
  await expect(page.getByRole("button", { name: "Add a home with your own figures" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^connect\b/i })).toHaveCount(0);
});

test("a sample starts on the sample home, whatever address was open in this browser before", async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, "a-property-from-before"), "evalative.dashboard.propertyId.v1");
  await page.goto("/demo-dashboard-pro?view=overview", { waitUntil: "load" });
  await expect(page.getByText("Investment verdict", { exact: true }).first()).toBeVisible();
  await expect(page.locator("h1")).toHaveText("Sample property");
  expect(await page.locator("main").innerText()).not.toMatch(NOT_FOR_A_SAMPLE);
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
