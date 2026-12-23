import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, isMobileProject, test } from "./fixtures";
import { logInAs } from "./account";

// /dashboard for each kind of visitor. Nobody can buy a plan yet: whoever logs in must find something to use.

const note = (page: Page) => page.getByRole("note").filter({ hasText: "Sample dashboard." });
/** What the decisions page asks anyone who comes without a decision. */
const decisions = (page: Page) => page.locator("#workspace-content").getByText(/^Pick one\. You see the answer/);
const deadEnd = (page: Page) => page.getByText(/Subscribe to unlock|plan required/i);
/** The welcome through the house is tested on its own; here it would stand in front. */
const skipEntrance = (page: Page) => page.addInitScript(() => sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1"));

test("logged in without a plan: the sample dashboard, and no dead end", async ({ page, context }) => {
  const asked: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http://localhost:9/")) asked.push(r.url());
  });
  await logInAs(context, { name: "Pat Example" });
  await page.goto("/dashboard", { waitUntil: "load" });
  await expect(note(page)).toBeVisible();
  await expect(note(page)).toHaveCount(1);
  await expect(decisions(page)).toBeVisible(); // the page the homepage opens it on, not an empty one
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(deadEnd(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "See the Pro sample" })).toHaveAttribute("href", "/demo-dashboard-pro?view=overview");
  await page.waitForTimeout(1500);
  expect(asked, "a sample asks the account service for nothing").toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("logged in without a plan: the dashboard's home has their name, and survives a reload and Back", async ({ page, context }) => {
  await logInAs(context, { name: "Pat Example" });
  await page.goto("/dashboard", { waitUntil: "load" });
  await expect(decisions(page)).toBeVisible();
  const home = page.getByRole("button", { name: /^(Home|Dashboard)$/ }).locator("visible=true").first();
  await home.click();
  const greeting = page.locator("#workspace-content").getByText("Pat Example");
  await expect(greeting).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\?view=home$/);
  await page.reload({ waitUntil: "load" });
  await expect(greeting).toBeVisible();
  await page.goBack();
  await expect(decisions(page)).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("logged in without a plan: a link to one view opens that view of the sample", async ({ page, context }) => {
  await logInAs(context, { name: "Pat Example" });
  await page.goto("/dashboard?view=overview", { waitUntil: "load" });
  await expect(note(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sample property", exact: true })).toBeVisible();
  await expect(decisions(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard\?view=overview$/);
});

test("logging out leaves the sample and asks to log in again", async ({ page, context }) => {
  await logInAs(context, { name: "Pat Example" });
  await page.goto("/dashboard", { waitUntil: "load" });
  await expect(note(page)).toBeVisible();
  await page.evaluate(() => (window as unknown as { Clerk: { signOut: () => Promise<void> } }).Clerk.signOut());
  await expect(page.getByRole("heading", { name: "Log in to open your dashboard" })).toBeVisible();
  await expect(note(page)).toHaveCount(0);
  await expect(page.locator("#workspace-content")).toHaveCount(0);
});

test("not logged in: the way to log in, and nothing else", async ({ page, context }) => {
  await logInAs(context, { name: null });
  await page.goto("/dashboard", { waitUntil: "load" });
  await expect(page.getByRole("heading", { name: "Log in to open your dashboard" })).toBeVisible();
  await expect(page.locator("#workspace-content")).toHaveCount(0);
  await expect(note(page)).toHaveCount(0);
});

for (const plan of ["pro", "max"] as const) {
  test(`with the ${plan} plan: their own dashboard, on its home, not the sample`, async ({ page, context }, info) => {
    await logInAs(context, { name: "Pat Example", plan });
    await skipEntrance(page);
    await page.goto("/dashboard", { waitUntil: "load" });
    await expect(page.locator("#workspace-content").getByText("Pat Example")).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard$/);
    const label = plan === "max" ? "Max" : "Pro";
    await expect(isMobileProject(info) ? page.locator("span.ws-over-photo", { hasText: new RegExp(`^${label}$`) }) : page.getByText(`${label} dashboard`, { exact: true })).toBeVisible();
    await expect(decisions(page)).toHaveCount(0);
    await expect(note(page)).toHaveCount(0);
    await expect(deadEnd(page)).toHaveCount(0);
  });
}

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the sample for somebody logged in: axe finds nothing", async ({ page, context }, info) => {
    test.skip(isMobileProject(info), "the same parts as on a wide screen, checked for the samples themselves");
    await logInAs(context, { name: "Pat Example" });
    await page.goto("/dashboard", { waitUntil: "load" });
    await expect(note(page)).toBeVisible();
    await page.waitForTimeout(1500);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
  });
});
