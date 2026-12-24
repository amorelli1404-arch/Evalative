import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { LOCAL_PORTFOLIO_KEY } from "../lib/localPortfolio";
import { logInAs } from "./account";
import { expect, isMobileProject, test } from "./fixtures";

// An agency's own path: a client, their home, the answer to what they asked, and a report with both names on it.

const CLIENTS = "/demo-dashboard-max?view=clients";
const DASHBOARD = "/demo-dashboard-max?view=home";
const CLIENT = "Dana Ruiz";
const HOME = "18 Alder Court";
const content = (page: Page) => page.locator("#workspace-content");
const button = (page: Page, name: string | RegExp) => content(page).getByRole("button", { name }).locator("visible=true");
const heading = (page: Page, name: string) => content(page).getByRole("heading", { name, exact: true });
const sections = (page: Page) => page.getByRole("navigation", { name: "Workspace sections" }).locator("visible=true");

const signedOut = { name: null };

async function addClient(page: Page, name = CLIENT) {
  await button(page, "Add a client").click();
  await content(page).getByLabel("Client name").fill(name);
  await content(page).getByLabel("What are they deciding?").selectOption({ label: "Refinance" });
  await content(page).getByLabel("Email (optional)").fill("dana@example.com");
  await content(page).getByLabel("Phone (optional)").fill("(555) 010-0199");
  await content(page).getByLabel("Next step (optional)").fill("Send the report");
  await content(page).getByLabel("Do it by (optional)").fill("2020-01-15");
  await button(page, "Add client").click();
  await expect(heading(page, name)).toBeFocused();
}

async function addHome(page: Page) {
  await button(page, "Add a home").click();
  await content(page).getByLabel("Street address or name").fill(HOME);
  await content(page).getByLabel("City and state (optional)").fill("Austin, TX");
  await content(page).getByLabel("What it is worth ($)").fill("520000");
  await content(page).getByLabel("Monthly rent ($)").fill("2900");
  await button(page, "Add this home").click();
  await expect(content(page).getByRole("status").filter({ hasText: `${HOME} was added for ${CLIENT}.` })).toBeVisible();
}

const fitsTheScreen = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("a client, their home, the decision they asked about and a report with their name", async ({ page, context }, info) => {
  await logInAs(context, signedOut);
  await page.goto(CLIENTS);
  await addClient(page);
  await expect(content(page).getByRole("link", { name: "dana@example.com" })).toHaveAttribute("href", "mailto:dana@example.com");
  await expect(content(page).getByRole("link", { name: "(555) 010-0199" })).toHaveAttribute("href", "tel:5550100199");
  await addHome(page);
  await expect(content(page).getByText("$520,000").locator("visible=true").first()).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("client.png"), fullPage: true });
  expect((await new AxeBuilder({ page }).include("#workspace-content").analyze()).violations).toEqual([]);

  await button(page, /^Compare the options/).click();
  await expect(page).toHaveURL(/view=capital_decision&decision=refinance/);

  await page.goBack();
  await expect(heading(page, CLIENT)).toBeVisible();
  await button(page, /^Make the report/).click();
  await expect(page).toHaveURL(/view=export/);
  await expect(sections(page).getByRole("button", { name: "Clients" })).toBeVisible();
  const paper = content(page).getByText(`Prepared for ${CLIENT}`, { exact: true }).locator("visible=true").first();
  await expect(paper).toBeVisible();
  await page.screenshot({ path: info.outputPath("report.png") });
  await button(page, /^Your details and notes/).click();
  await content(page).getByLabel(`Print "Prepared for ${CLIENT}" on page one`).uncheck();
  await expect(paper).toHaveCount(0);
  // The choice lasts: the next report must not print the name again.
  await page.reload();
  await expect(content(page).getByText(/Prepared for/).locator("visible=true")).toHaveCount(0);

  // Kept through a reload, with the home still theirs.
  await page.goto(CLIENTS);
  if (isMobileProject(info)) await button(page, new RegExp(`^${CLIENT}`)).click();
  await expect(heading(page, CLIENT)).toBeVisible();
  await expect(content(page).getByText(HOME, { exact: true }).locator("visible=true").first()).toBeVisible();
});

test("removing a client asks first and leaves their home in My Properties", async ({ page, context }) => {
  await logInAs(context, signedOut);
  await page.goto(CLIENTS);
  await addClient(page);
  await addHome(page);
  await button(page, "Remove").click();
  await expect(button(page, "Keep")).toBeFocused();
  await button(page, "Keep").click();
  await expect(heading(page, CLIENT)).toBeFocused();
  await button(page, "Remove").click();
  await button(page, "Yes, remove").click();
  await expect(heading(page, "Add your first client").or(content(page).getByText("Add your first client"))).toBeVisible();
  await sections(page).getByRole("button", { name: /Properties$/ }).click();
  await expect(content(page).getByText(HOME).locator("visible=true").first()).toBeVisible();
});

test("a form that cannot be saved says why and adds nobody", async ({ page, context }) => {
  await logInAs(context, signedOut);
  await page.goto(CLIENTS);
  await button(page, "Add a client").click();
  await content(page).getByLabel("Email (optional)").fill("nope");
  await button(page, "Add client").click();
  await expect(content(page).getByText("Enter the client's name.")).toBeVisible();
  await expect(content(page).getByLabel("Client name")).toBeFocused();
  await expect(content(page).getByText("This does not look like an email address.")).toBeVisible();
  await button(page, "Cancel").click();
  await expect(content(page).getByText("Add your first client")).toBeVisible();
});

test("the menu lists Clients for an agency and not for a homeowner", async ({ page, context }) => {
  await logInAs(context, signedOut);
  await page.goto(DASHBOARD);
  await expect(sections(page).getByRole("button", { name: "Reports" })).toBeVisible();
  await expect(sections(page).getByRole("button", { name: "Clients" })).toHaveCount(0);
  await content(page).getByRole("button", { name: "Agency", exact: true }).or(content(page).getByRole("radio", { name: "Agency" })).or(content(page).getByRole("tab", { name: "Agency" })).first().click();
  await sections(page).getByRole("button", { name: "Clients" }).click();
  await expect(page).toHaveURL(/view=clients$/);
  await expect(heading(page, "Your clients")).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
});

test("the list belongs to the account that wrote it", async ({ page, context }) => {
  await logInAs(context, { name: "Morgan Lee", plan: "max" });
  await page.goto(CLIENTS);
  await addClient(page);
  // The last stand-in to be set answers first: the next person on this computer.
  await logInAs(context, signedOut);
  await page.goto(CLIENTS);
  await expect(content(page).getByText("Add your first client")).toBeVisible();
  await expect(content(page).getByText(CLIENT)).toHaveCount(0);
});

test("without an answer from sign-in the page says so instead of waiting for good", async ({ page }) => {
  await page.goto(CLIENTS);
  await expect(content(page).getByText("Your clients could not be opened.")).toBeVisible({ timeout: 20_000 });
  await expect(button(page, "Try again")).toBeVisible();
});

test("the open client stays open when saving reorders the list", async ({ page, context }, info) => {
  test.skip(isMobileProject(info), "a phone shows one client at a time");
  await logInAs(context, signedOut);
  await page.goto(CLIENTS);
  await addClient(page, "Avery Stone");
  await addClient(page, "Blake Moss");
  await page.reload();
  const open = content(page).getByRole("heading", { level: 3 });
  const name = await open.innerText();
  await button(page, "Edit details").click();
  await expect(content(page).getByLabel("Client name")).toBeFocused();
  await content(page).getByLabel("Do it by (optional)").fill("2099-01-15");
  await button(page, "Save changes").click();
  await expect(open).toHaveText(name);
  await expect(open).toBeFocused();
});

test("a home the browser will not keep is refused, not reported as added", async ({ page, context }) => {
  await logInAs(context, signedOut);
  await page.goto(CLIENTS);
  await addClient(page);
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name: string, value: string) {
      if (name === key) throw new DOMException("full", "QuotaExceededError");
      write.call(this, name, value);
    };
  }, LOCAL_PORTFOLIO_KEY);
  await button(page, "Add a home").click();
  await expect(content(page).getByLabel("Street address or name")).toBeFocused();
  await content(page).getByLabel("Street address or name").fill(HOME);
  await button(page, "Add this home").click();
  await expect(content(page).getByRole("alert")).toContainText("refused to keep the home");
  await expect(content(page).getByLabel("Street address or name")).toHaveValue(HOME);
});
