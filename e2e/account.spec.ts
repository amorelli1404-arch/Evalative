import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";
import { expect, isMobileProject, test } from "./fixtures";
import { logInAs } from "./account";
import { ADDRESS, answerForTheService, NEW_RENT, NEW_VALUE, NOT_FOUND, RENT, TOO_EARLY, VALUE } from "./service";

// /dashboard for each kind of visitor. Nobody can buy a plan yet: whoever logs in must find something to use.

// The readers are in the United States, west of the clock the service writes its dates by.
test.use({ timezoneId: "America/Los_Angeles" });

const note = (page: Page) => page.getByRole("note").filter({ hasText: "Sample dashboard." });
/** The seller consultation, for anyone who comes without a decision. */
const decisions = (page: Page) => page.locator("#workspace-content").getByRole("heading", { name: "Sell, rent out or renovate first?" });
const deadEnd = (page: Page) => page.getByText(/Subscribe to unlock|plan required/i);
/** The welcome through the house is tested on its own; here it would stand in front. */
const skipEntrance = (page: Page) => page.addInitScript(() => sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1"));

const content = (page: Page) => page.locator("#workspace-content");
/** The dashboard of somebody who has entered nothing yet. */
const ownDashboard = (page: Page) => content(page).getByRole("heading", { name: "Start here", exact: true });
const openAccount = async (page: Page, context: BrowserContext, view = "") => {
  await logInAs(context, { name: "Pat Example" });
  await skipEntrance(page);
  await page.goto(`/dashboard${view}`, { waitUntil: "load" });
};
const ADDRESS_FORM = "Look up a property by its address";
const addHome = async (page: Page) => {
  const form = page.getByRole("form", { name: ADDRESS_FORM });
  await form.getByLabel("Address").fill(ONE_LINE);
  await form.getByRole("button", { name: "Analyze a property" }).click();
};
const ONE_LINE = `${ADDRESS.street}, ${ADDRESS.city}, ${ADDRESS.state} ${ADDRESS.zip}`;
const card = (page: Page) => page.getByRole("region", { name: ADDRESS.street });
const dollars = (value: number) => `$${value.toLocaleString("en-US")}`;

test("logged in without a plan: their own dashboard, not the sample, and no dead end", async ({ page, context }) => {
  const asked = await answerForTheService(page);
  await openAccount(page, context);
  await expect(ownDashboard(page)).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(note(page)).toHaveCount(0);
  await expect(deadEnd(page)).toHaveCount(0);
  expect(asked).toContain("GET /properties");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("logged in without a plan: a page of the dashboard survives a reload, and Back", async ({ page, context }) => {
  await answerForTheService(page);
  await openAccount(page, context);
  await expect(ownDashboard(page)).toBeVisible();
  await page.goto("/dashboard?view=capital_decision", { waitUntil: "load" });
  await expect(decisions(page)).toBeVisible();
  await page.reload({ waitUntil: "load" });
  await expect(decisions(page)).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\?view=capital_decision$/);
  await page.goBack();
  await expect(ownDashboard(page)).toBeVisible();
});

test("adding a home by its address opens it with its own figures", async ({ page, context }) => {
  const asked = await answerForTheService(page);
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  await expect(card(page)).toContainText("last updated Dec 3, 2026");
  await expect(card(page).getByRole("alert")).toHaveCount(0);
  await expect(content(page).getByText(dollars(VALUE)).locator("visible=true").first()).toBeVisible();
  await expect(content(page).getByText(/Single-family home/).first()).toBeVisible();
  expect(asked.filter((call) => call === "POST /properties")).toHaveLength(1);
});

test("a property just looked up shows what was found, then takes the agent's own figures", async ({ page, context }) => {
  const asked = await answerForTheService(page);
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  const added = page.getByRole("region", { name: "The property you added" });
  await expect(added.getByRole("heading", { name: `What we found for ${ADDRESS.street}` })).toBeFocused();
  await expect(added).toContainText("$512,000");
  await expect(added).toContainText(`${dollars(RENT)}/mo`);
  await expect(added).toContainText("1,840 sq ft");

  await expect(added.getByLabel("Value ($)")).toHaveValue("512,000");
  await expect(added.getByLabel("Monthly rent ($)")).toHaveValue("2,650");
  await added.getByLabel("Mortgage balance ($)").fill("210,000");
  await added.getByRole("button", { name: "Save your figures" }).click();
  // The account takes the balance and the rate together.
  await expect(added.getByLabel("Interest rate (%)")).toBeFocused();
  await added.getByLabel("Interest rate (%)").fill("6.5");
  await added.getByRole("button", { name: "Save your figures" }).click();
  await expect(added).toHaveCount(0);
  expect(asked.filter((call) => call === "PATCH /properties/{id}/mortgage-info")).toHaveLength(1);
  expect(asked.filter((call) => call === "POST /properties")).toHaveLength(1);
});

test("search opens the address box from the Dashboard and from any other page", async ({ page, context }) => {
  await answerForTheService(page);
  await openAccount(page, context);
  const box = page.getByRole("form", { name: ADDRESS_FORM }).getByRole("textbox", { name: "Address" });
  for (const view of ["", "?view=capital_decision"]) {
    await page.goto(`/dashboard${view}`, { waitUntil: "load" });
    const search = page.getByRole("combobox", { name: /^Search clients/ });
    // The shortcut works once the scripts are there.
    await expect(async () => {
      await page.keyboard.press("Control+k");
      await expect(search).toBeVisible({ timeout: 1000 });
    }).toPass();
    await search.fill("Analyze a property");
    await page.getByRole("option", { name: /^Analyze a property/ }).click();
    await expect(box).toBeFocused();
    await expect(box).toBeInViewport();
  }
});

test("an address nothing is found for stays in the form with the reason", async ({ page, context }) => {
  await answerForTheService(page, { adding: ["not found", "found"] });
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  const form = page.getByRole("form", { name: ADDRESS_FORM });
  await expect(form.getByRole("alert")).toHaveText(NOT_FOUND);
  await expect(form.getByLabel("Address")).toHaveValue(ONE_LINE);
  await form.getByRole("button", { name: "Analyze a property" }).click();
  await expect(page.getByRole("region", { name: "The property you added" }).getByRole("heading", { name: "Now add your figures" })).toBeVisible();
});

test("an address that had to be guessed is checked before anything is looked up", async ({ page, context }) => {
  const asked = await answerForTheService(page);
  await openAccount(page, context, "?view=properties");
  const form = page.getByRole("form", { name: ADDRESS_FORM });
  await form.getByLabel("Address").fill(`${ADDRESS.street} ${ADDRESS.city} ${ADDRESS.state}`);
  await form.getByRole("button", { name: "Analyze a property" }).click();
  await expect(form.getByRole("alert")).toHaveText("Check each part and fill in what is missing.");
  await expect(form.getByLabel("City")).toHaveValue(ADDRESS.city);
  await expect(form.getByLabel("ZIP code")).toBeFocused();
  expect(asked).not.toContain("POST /properties");
  await form.getByLabel("ZIP code").fill(ADDRESS.zip);
  await form.getByRole("button", { name: "Analyze a property" }).click();
  await expect(card(page)).toContainText("last updated Dec 3, 2026");
});

test("a home's analysis starts from its own rent estimate, not from the sample's rent", async ({ page, context }) => {
  await answerForTheService(page);
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  await expect(card(page)).toContainText("last updated Dec 3, 2026");
  // The open home is remembered in this browser, so another page of the dashboard opens on it too.
  await page.goto("/dashboard?view=rental", { waitUntil: "load" });
  await expect(content(page).getByText(`${dollars(RENT)}/mo`).locator("visible=true").first()).toBeVisible();
  await expect(content(page).getByText("$2,400")).toHaveCount(0);
  await expect(content(page).getByText("Looked up Dec 3, 2026.").locator("visible=true").first()).toBeVisible();
  await expect(content(page).getByText("Dec 2, 2026")).toHaveCount(0);
});

test("a date from the service is the same day for every reader", async ({ page, context }) => {
  await answerForTheService(page);
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  await expect(card(page)).toContainText("last updated Dec 3, 2026");
  await page.goto("/dashboard?view=overview", { waitUntil: "load" });
  await expect(content(page).getByText("Figures from Dec 3, 2026")).toBeVisible();
});

test("an address without data says so in the service's own words", async ({ page, context }) => {
  await answerForTheService(page, { adding: ["not found"] });
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  await expect(card(page)).toContainText(NOT_FOUND);
  await expect(content(page).getByText(dollars(VALUE))).toHaveCount(0);
});

test("a lost answer can be asked for again, and the home is there once", async ({ page, context }) => {
  await answerForTheService(page, { adding: ["answer lost", "found"] });
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  const form = page.getByRole("form", { name: ADDRESS_FORM });
  await expect(form.getByRole("alert")).toHaveText("The answer did not reach this page. Try again: the same address is never added twice.");
  await form.getByRole("button", { name: "Analyze a property" }).click();
  await expect(card(page)).toContainText("last updated Dec 3, 2026");
});

test("a full account says what to do, not to buy a plan nobody can buy", async ({ page, context }) => {
  await answerForTheService(page, { adding: ["account full"] });
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  const alert = page.getByRole("form", { name: ADDRESS_FORM }).getByRole("alert");
  await expect(alert).toContainText("Your account already has all the properties it can look up.");
  await expect(alert).not.toContainText(/upgrade|subscription/i);
});

test("updating a home brings its new value and rent into the analysis", async ({ page, context }) => {
  const asked = await answerForTheService(page, { adding: ["found"] });
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  await expect(content(page).getByText(dollars(VALUE)).locator("visible=true").first()).toBeVisible();
  const before = asked.length;
  await card(page).getByRole("button", { name: "Update again" }).click();
  await expect(card(page).getByRole("status")).toHaveText("The figures are up to date.");
  await expect(content(page).getByText(dollars(NEW_VALUE)).locator("visible=true").first()).toBeVisible();
  await expect(content(page).getByText(dollars(VALUE))).toHaveCount(0);
  // The rent comes with its own request. It has to be asked for again, without a reload of the page.
  expect(asked.slice(before)).toContain("GET /properties/{id}/market-intelligence");
  const storedRent = () => page.evaluate(() => Object.entries(localStorage).filter(([key]) => key.startsWith("evalative.dashboard.liveFigures.v1")).map(([, value]) => JSON.parse(value).monthlyRent));
  await expect.poll(storedRent).toEqual([NEW_RENT]);
});

test("an update that comes too early says when it can be done", async ({ page, context }) => {
  await answerForTheService(page, { updating: "too early" });
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  await card(page).getByRole("button", { name: "Update again" }).click();
  await expect(card(page).getByRole("alert")).toHaveText(TOO_EARLY);
});

test("logging out closes the dashboard and asks to log in again", async ({ page, context }) => {
  await answerForTheService(page);
  await openAccount(page, context);
  await expect(ownDashboard(page)).toBeVisible();
  await page.evaluate(() => (window as unknown as { Clerk: { signOut: () => Promise<void> } }).Clerk.signOut());
  await expect(page.getByRole("heading", { name: "Log in to open your dashboard" })).toBeVisible();
  await expect(content(page)).toHaveCount(0);
});

test("not logged in: the way to log in, and nothing else", async ({ page, context }) => {
  await logInAs(context, { name: null });
  await page.goto("/dashboard", { waitUntil: "load" });
  await expect(page.getByRole("heading", { name: "Log in to open your dashboard" })).toBeVisible();
  await expect(page.locator("#workspace-content")).toHaveCount(0);
  await expect(note(page)).toHaveCount(0);
});

// Pro and Max are one plan: an account that still has "pro" opens the same dashboard.
for (const plan of ["pro", "max"] as const) {
  test(`with the ${plan} plan: their own dashboard, not the sample`, async ({ page, context }) => {
    await logInAs(context, { name: "Pat Example", plan });
    await skipEntrance(page);
    await page.goto("/dashboard", { waitUntil: "load" });
    await expect(ownDashboard(page)).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(decisions(page)).toHaveCount(0);
    await expect(note(page)).toHaveCount(0);
    await expect(deadEnd(page)).toHaveCount(0);
  });
}

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the page with a property of the account: axe finds nothing", async ({ page, context }, info) => {
    test.skip(isMobileProject(info), "the same parts as on a wide screen, checked for the samples themselves");
    await answerForTheService(page, { hasHome: true });
    await openAccount(page, context, "?view=properties");
    await expect(content(page).getByText(ADDRESS.street).first()).toBeVisible();
    await page.waitForTimeout(1500);
    // The faint house number where a photo would be is decoration, hidden from screen readers: the address stands beside it.
    const { violations } = await new AxeBuilder({ page }).exclude(".ws-plate").analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
  });
});
