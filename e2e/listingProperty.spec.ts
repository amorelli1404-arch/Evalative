import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { EMPTY_LISTING, NO_PRICES, type Listing } from "../lib/listings";
import { expect, test } from "./fixtures";
import { logInAs } from "./account";
import { ADDRESS, answerForTheService } from "./service";

// A listing that moves to another property, and a comparable that was both looked up and typed in.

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
