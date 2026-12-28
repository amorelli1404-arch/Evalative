import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { EMPTY_LISTING, NO_PRICES, type Listing } from "../lib/listings";
import { expect, test } from "./fixtures";
import { logInAs } from "./account";
import { ADDRESS, answerForTheService } from "./service";

// A listing or a valuation that moves to another property, and a comparable that was both looked up and typed in.

const content = (page: Page) => page.locator("#workspace-content");
const card = (page: Page, name: string) => content(page).getByRole("region", { name });
const problems = async (page: Page) => (await new AxeBuilder({ page }).include("#workspace-content").analyze()).violations.map(({ id, nodes }) => [id, nodes[0].html]);
const AT = "2026-12-20T15:00:00Z";
const LISTING: Listing = {
  ...EMPTY_LISTING, id: "l1", propertyId: "gone", listPrice: 450_000, prices: { ...NO_PRICES, middle: 450_000 },
  costs: { mortgagePayoff: 210_000, commissionPercent: 5, closingCosts: 6_000, otherCosts: null },
  comparables: [{ id: "c1", address: "12 Oak St", price: 480_000, sqft: 1700, kind: "sold", daysOnMarket: 12 }],
  typicalDaysEntered: null, presentation: "none", presentationOn: null, addedAt: AT, updatedAt: AT,
};
const QUESTION = "What was entered for the old property";

/** Opens the listing and chooses the looked-up home for it. */
async function moveListing(page: Page) {
  await page.goto("/dashboard?view=listings", { waitUntil: "load" });
  await content(page).getByRole("button", { name: /^(Property no longer saved|100 Test Street)/ }).locator("visible=true").first().click();
  await content(page).getByRole("button", { name: "Edit details" }).click();
  await expect(content(page).getByLabel(QUESTION)).toHaveCount(0);
  await content(page).getByLabel("Property", { exact: true }).selectOption({ label: `${ADDRESS.street}, ${ADDRESS.city}, ${ADDRESS.state} ${ADDRESS.zip}` });
}

test("a listing that moves asks about the old figures, and a home found twice counts once", async ({ page, context }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await answerForTheService(page, { hasHome: true, comparables: [{ address: "12 Oak Street, Austin, TX 78701", price: 500_000 }, { address: "40 Elm Ave, Austin, TX 78701", price: 400_000 }] });
  await logInAs(context, { name: "Pat Example" });
  await page.addInitScript((listings) => {
    sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1");
    localStorage.setItem("evalative.listings.v1:user_test", listings);
  }, JSON.stringify([LISTING]));

  await moveListing(page);
  const question = content(page).getByLabel(QUESTION);
  await content(page).getByRole("button", { name: "Save changes" }).click();
  await expect(question).toBeFocused();
  await expect(content(page).getByText("Choose whether to remove or keep it.")).toBeVisible();
  expect(await problems(page)).toEqual([]);
  await page.screenshot({ path: info.outputPath("question.png"), fullPage: true });
  await question.selectOption("keep");
  await content(page).getByRole("button", { name: "Save changes" }).click();
  await expect(content(page).getByLabel("Mortgage payoff ($)")).toHaveValue("210,000");
  await expect(card(page, "Comparables")).toContainText("The lookup also found 12 Oak Street, Austin, TX 78701.");
  await expect(card(page, "Pricing strategy")).toContainText("1 of 2 comparables are priced below it.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("once.png"), fullPage: true });

  await moveListing(page);
  await question.selectOption("remove");
  await content(page).getByRole("button", { name: "Save changes" }).click();
  await expect(content(page).getByText("What was entered for the old property was removed.")).toBeVisible();
  await expect(content(page).getByLabel("Mortgage payoff ($)")).toHaveValue("");
  await expect(content(page).getByLabel("Commission (% of price)")).toHaveValue("5");
  await expect(card(page, "Comparables")).not.toContainText("12 Oak St,");
  await expect(card(page, "Comparables")).not.toContainText("The lookup also found");
});

test("a valuation with another address asks before anything is saved", async ({ page, context }, info) => {
  await logInAs(context, { name: null });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1"));
  await page.goto("/sample-dashboard?view=valuations", { waitUntil: "load" });
  await content(page).getByRole("button", { name: /^18 Sample Lane/ }).locator("visible=true").first().click();
  const step = (name: string) => content(page).getByRole("navigation").getByRole("button", { name: new RegExp(name) }).locator("visible=true").first().click();
  await step("Property");
  const address = content(page).getByLabel("Street address");
  const question = content(page).getByRole("alert").filter({ hasText: "Is this a different home?" });

  // The same home, written another way, is saved without a question.
  await address.fill("18 Sample Ln");
  await address.blur();
  await expect(content(page).getByRole("heading", { level: 2, name: "18 Sample Ln" })).toBeVisible();
  await expect(question).toHaveCount(0);

  await address.fill("9 Elm Street");
  await address.blur();
  await expect(question).toContainText("mortgage payoff");
  await expect(content(page).getByRole("heading", { level: 2, name: "18 Sample Ln" })).toBeVisible();
  expect(await problems(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("valuation.png"), fullPage: true });
  await step("Comparables");
  await expect(content(page).getByText("Something here is not saved yet")).toBeVisible();

  // Undone, and typed again: it waits while another page is open.
  await question.getByRole("button", { name: "Put the old address back" }).click();
  await expect(address).toHaveValue("18 Sample Ln");
  await expect(question).toHaveCount(0);
  await address.fill("9 Elm Street");
  await content(page).getByRole("button", { name: "All valuations", exact: true }).click();
  await content(page).getByRole("button", { name: /^18 Sample Ln/ }).locator("visible=true").first().click();
  await expect(address).toHaveValue("9 Elm Street");
  await question.getByRole("button", { name: /^Different home/ }).click();
  await expect(content(page).getByText("What was entered for 18 Sample Ln was removed.")).toBeFocused();
  await expect(content(page).getByLabel("Living area (sq ft)")).toHaveValue("");
  await expect(content(page).getByLabel("Saved property (optional)")).toHaveValue("");
  await expect(content(page).getByRole("heading", { level: 2, name: "9 Elm Street" })).toBeVisible();
  await step("Net proceeds");
  await expect(content(page).getByLabel("Mortgage payoff ($)")).toHaveValue("");
});
