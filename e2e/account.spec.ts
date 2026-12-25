import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";
import { expect, isMobileProject, test } from "./fixtures";
import { logInAs } from "./account";
import { ADDRESS, answerForTheService, NEW_RENT, NEW_VALUE, NOT_FOUND, RENT, TOO_EARLY, VALUE } from "./service";

// /dashboard for each kind of visitor. Nobody can buy a plan yet: whoever logs in must find something to use.

// The readers are in the United States, west of the clock the service writes its dates by.
test.use({ timezoneId: "America/Los_Angeles" });

const note = (page: Page) => page.getByRole("note").filter({ hasText: "Sample dashboard." });
/** What the decisions page asks anyone who comes without a decision. */
const decisions = (page: Page) => page.locator("#workspace-content").getByText(/^Pick one\. You see the answer/);
const deadEnd = (page: Page) => page.getByText(/Subscribe to unlock|plan required/i);
/** The welcome through the house is tested on its own; here it would stand in front. */
const skipEntrance = (page: Page) => page.addInitScript(() => sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1"));

const content = (page: Page) => page.locator("#workspace-content");
const openAccount = async (page: Page, context: BrowserContext, view = "") => {
  await logInAs(context, { name: "Pat Example" });
  await skipEntrance(page);
  await page.goto(`/dashboard${view}`, { waitUntil: "load" });
};
const addHome = async (page: Page) => {
  const form = page.getByRole("form", { name: "Add a home by its address" });
  await form.getByLabel("Address").fill(ONE_LINE);
  await form.getByRole("button", { name: "Find this home" }).click();
};
const ONE_LINE = `${ADDRESS.street}, ${ADDRESS.city}, ${ADDRESS.state} ${ADDRESS.zip}`;
const setup = (page: Page) => page.getByRole("region", { name: /, step \d of 6$/ });
const card = (page: Page) => page.getByRole("region", { name: ADDRESS.street });
const dollars = (value: number) => `$${value.toLocaleString("en-US")}`;

test("logged in without a plan: their own dashboard, not the sample, and no dead end", async ({ page, context }, info) => {
  const asked = await answerForTheService(page);
  await openAccount(page, context);
  await expect(content(page).getByText("Pat Example")).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(isMobileProject(info) ? page.locator("span.ws-over-photo", { hasText: /^Max$/ }) : page.getByText("Max dashboard", { exact: true })).toBeVisible();
  await expect(note(page)).toHaveCount(0);
  await expect(deadEnd(page)).toHaveCount(0);
  expect(asked).toContain("GET /properties");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("logged in without a plan: a page of the dashboard survives a reload, and Back", async ({ page, context }) => {
  await answerForTheService(page);
  await openAccount(page, context);
  await expect(content(page).getByText("Pat Example")).toBeVisible();
  await page.goto("/dashboard?view=capital_decision", { waitUntil: "load" });
  await expect(decisions(page)).toBeVisible();
  await page.reload({ waitUntil: "load" });
  await expect(decisions(page)).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\?view=capital_decision$/);
  await page.goBack();
  await expect(content(page).getByText("Pat Example")).toBeVisible();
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

test("a new account starts with the address, sees what was found, then adds its own numbers", async ({ page, context }) => {
  const asked = await answerForTheService(page);
  await openAccount(page, context);
  // Nothing but the address is asked for first.
  await expect(setup(page).getByRole("heading", { name: "Add a property" })).toBeVisible();
  await expect(setup(page).getByRole("textbox")).toHaveCount(1);
  await addHome(page);
  await expect(setup(page).getByRole("heading", { name: `What we found for ${ADDRESS.street}` })).toBeFocused();
  await expect(setup(page)).toContainText("$512,000");
  await expect(setup(page)).toContainText(`${dollars(RENT)}/mo`);
  await expect(setup(page)).toContainText("1,840 sq ft");
  await setup(page).getByRole("button", { name: "Next: add your numbers" }).click();

  await expect(setup(page).getByLabel("Value ($)")).toHaveValue("512,000");
  await expect(setup(page).getByLabel("Monthly rent ($)")).toHaveValue("2,650");
  await setup(page).getByLabel("What you still owe ($)").fill("210,000");
  await setup(page).getByRole("button", { name: "Save and continue" }).click();
  // The account takes the balance and the rate together.
  await expect(setup(page).getByLabel("Interest rate (%)")).toBeFocused();
  await setup(page).getByLabel("Interest rate (%)").fill("6.5");
  await setup(page).getByRole("button", { name: "Save and continue" }).click();
  await expect(setup(page).getByRole("heading", { name: "Your name" })).toBeVisible();
  expect(asked.filter((call) => call === "PATCH /properties/{id}/mortgage-info")).toHaveLength(1);
  expect(asked.filter((call) => call === "POST /properties")).toHaveLength(1);
});

test("a home can still be typed in by hand", async ({ page, context }) => {
  await answerForTheService(page);
  await openAccount(page, context);
  await setup(page).getByRole("button", { name: "Enter it by hand instead" }).click();
  await setup(page).getByLabel("Name or street address").fill("The lake house");
  await setup(page).getByRole("button", { name: "Save and continue" }).click();
  await expect(setup(page).getByLabel("Price, or what you think it is worth ($)")).toBeVisible();
});

test("the address box is in sight on arrival until there is a home, then one press away", async ({ page, context }, info) => {
  await answerForTheService(page);
  await openAccount(page, context);
  await setup(page).getByRole("button", { name: "Skip this step" }).click();
  const skipped = setup(page).getByRole("form", { name: "Add a home by its address" });
  await expect(skipped.getByRole("textbox", { name: "Address" })).toBeInViewport();
  await page.reload({ waitUntil: "load" });
  await expect(skipped.getByRole("textbox", { name: "Address" })).toBeVisible();
  await page.screenshot({ path: `test-results/box-skipped-${info.project.name}.png` });

  // Another visit, with the setup left at a later step.
  const visit = await context.newPage();
  await answerForTheService(visit);
  await skipEntrance(visit);
  await visit.goto("/dashboard", { waitUntil: "load" });
  const form = visit.getByRole("form", { name: "Add a home by its address" });
  const box = form.getByRole("textbox", { name: "Address" });
  await expect(box).toBeInViewport();
  await visit.screenshot({ path: `test-results/box-setup-${info.project.name}.png` });

  await setup(visit).getByRole("button", { name: "Finish later" }).click();
  await expect(visit.getByRole("heading", { name: "Add your home" })).toBeVisible();
  await visit.evaluate(() => window.scrollTo(0, 0));
  await expect(box).toBeInViewport();
  await expect(form).toHaveCount(1);
  await visit.screenshot({ path: `test-results/box-closed-${info.project.name}.png` });

  await addHome(visit);
  await visit.getByRole("region", { name: "The home you added" }).getByRole("button", { name: "Not now" }).click();
  // Arrived at from another page: a reload would keep the place it was scrolled to.
  await visit.goto("/dashboard?view=capital_decision", { waitUntil: "load" });
  await visit.goto("/dashboard", { waitUntil: "load" });
  // The home itself comes first now.
  await expect(content(visit).getByRole("heading", { name: ADDRESS.street }).first()).toBeInViewport();
  await expect(form).toHaveCount(0);
  await visit.screenshot({ path: `test-results/box-home-${info.project.name}.png` });
  await visit.getByRole("button", { name: "Add another home" }).click();
  await expect(box).toBeFocused();
  await expect(box).toBeInViewport();

  // From any other page, on a phone too.
  await visit.goto("/dashboard?view=capital_decision", { waitUntil: "load" });
  const button = visit.locator("button:visible", { hasText: /^Add a home$/ }).last();
  await expect(button).toBeInViewport();
  await visit.screenshot({ path: `test-results/box-button-${info.project.name}.png` });
  await button.click();
  await expect(box).toBeFocused();
  await expect(box).toBeInViewport();
});

test("an address nothing is found for stays in the form with the reason, on the dashboard too", async ({ page, context }) => {
  await answerForTheService(page, { adding: ["not found", "found"] });
  await openAccount(page, context);
  await setup(page).getByRole("button", { name: "Finish later" }).click();
  await addHome(page);
  const form = page.getByRole("form", { name: "Add a home by its address" });
  await expect(form).toHaveCount(1);
  await expect(form.getByRole("alert")).toHaveText(NOT_FOUND);
  await expect(form.getByLabel("Street address")).toHaveValue(ADDRESS.street);
  await form.getByRole("button", { name: "Find this home" }).click();
  const added = page.getByRole("region", { name: "The home you added" });
  await expect(added.getByRole("heading", { name: "Now add your numbers" })).toBeVisible();
  await added.getByRole("button", { name: "Not now" }).click();
  await expect(added).toHaveCount(0);
  await expect(page.getByText("You can add your numbers at any time under My Properties.")).toBeFocused();
});

test("the address box stays when a lookup fails and the sample is opened instead", async ({ page, context }, info) => {
  await answerForTheService(page, { adding: ["not found", "found"] });
  await openAccount(page, context);
  await setup(page).getByRole("button", { name: "Finish later" }).click();
  await addHome(page);
  const form = page.getByRole("form", { name: "Add a home by its address" });
  await expect(form.getByRole("alert")).toHaveText(NOT_FOUND);
  await page.getByRole("button", { name: "Use the sample property" }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(form.getByRole("textbox", { name: "Address" })).toBeInViewport();
  await page.screenshot({ path: `test-results/box-sample-${info.project.name}.png` });
  await addHome(page);
  await expect(page.getByRole("region", { name: "The home you added" }).getByRole("heading", { name: "Now add your numbers" })).toBeVisible();
});

test("an address that had to be guessed is checked before anything is looked up", async ({ page, context }) => {
  const asked = await answerForTheService(page);
  await openAccount(page, context, "?view=properties");
  const form = page.getByRole("form", { name: "Add a home by its address" });
  await form.getByLabel("Address").fill(`${ADDRESS.street} ${ADDRESS.city} ${ADDRESS.state}`);
  await form.getByRole("button", { name: "Find this home" }).click();
  await expect(form.getByRole("alert")).toHaveText("Check each part and fill in what is missing.");
  await expect(form.getByLabel("City")).toHaveValue(ADDRESS.city);
  await expect(form.getByLabel("ZIP code")).toBeFocused();
  expect(asked).not.toContain("POST /properties");
  await form.getByLabel("ZIP code").fill(ADDRESS.zip);
  await form.getByRole("button", { name: "Find this home" }).click();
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
  await expect(content(page).getByText("As of Dec 3, 2026").locator("visible=true").first()).toBeVisible();
  await expect(content(page).getByText("Dec 2, 2026")).toHaveCount(0);
});

test("a date from the service is the same day for every reader", async ({ page, context }) => {
  await answerForTheService(page);
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  await expect(card(page)).toContainText("last updated Dec 3, 2026");
  await page.goto("/dashboard?view=overview", { waitUntil: "load" });
  await expect(content(page).getByText("Valued Dec 3, 2026")).toBeVisible();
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
  const form = page.getByRole("form", { name: "Add a home by its address" });
  await expect(form.getByRole("alert")).toHaveText("The answer did not reach this page. Try again: the same address is never added twice.");
  await form.getByRole("button", { name: "Find this home" }).click();
  await expect(card(page)).toContainText("last updated Dec 3, 2026");
});

test("a full account says what to do, not to buy a plan nobody can buy", async ({ page, context }) => {
  await answerForTheService(page, { adding: ["account full"] });
  await openAccount(page, context, "?view=properties");
  await addHome(page);
  const alert = page.getByRole("form", { name: "Add a home by its address" }).getByRole("alert");
  await expect(alert).toContainText("Your account already has all the homes it can look up.");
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
  await expect(content(page).getByText("Pat Example")).toBeVisible();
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
  test("the page with somebody's own home: axe finds nothing", async ({ page, context }, info) => {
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
