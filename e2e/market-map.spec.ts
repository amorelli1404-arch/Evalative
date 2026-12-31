import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";
import type { MarketRecord } from "../lib/marketRecords";
import { logInAs } from "./account";
import { expect, test } from "./fixtures";
import { answerForTheService } from "./service";

// The market map with its filters, layers and ways to a record; then an opportunity from the market, from open to done.

const content = (page: Page) => page.locator("#workspace-content");
const fitsTheScreen = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const problems = async (page: Page) => (await new AxeBuilder({ page }).include("#workspace-content").analyze()).violations.map(({ id, nodes }) => [id, nodes[0].html]);

const DAY_MS = 86_400_000;
const daysAgo = (days: number): string => new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10);
const record = (id: number, change: Partial<MarketRecord>): MarketRecord => ({
  id: `record-${id}`, importId: "one", importedOn: daysAgo(1), address: `${id} Test Street`, area: "78701", kind: "sold", price: 400_000 + id * 1000, soldOn: daysAgo(40), sqft: 1000, daysOnMarket: 20, source: "Test MLS export",
  office: id % 2 === 0 ? "Test Street Realty" : "Rival Homes", propertyType: "Single-family home", bedrooms: 3, bathrooms: 2, latitude: 30.27 + id / 2000, longitude: -97.74 - id / 3000, ...change,
});
const forSale = (id: number, change: Partial<MarketRecord>) => record(id, { kind: "asking", soldOn: null, ...change });
const RECORDS = [
  ...[1, 2, 3, 4, 5, 6].map((id) => record(id, {})),
  forSale(21, { daysOnMarket: 3 }),
  forSale(23, { daysOnMarket: 70, previousPrice: 450_000, propertyType: "Condo" }),
  forSale(24, { daysOnMarket: 50 }),
  // No coordinates: listed, never placed.
  forSale(25, { daysOnMarket: 5, area: "78702", latitude: undefined, longitude: undefined }),
];
const BUYER = { id: "c1", name: "Dana Buyer", email: "", phone: "", goal: "buy", stage: "working", nextStep: "", nextStepOn: null, notes: "", propertyIds: [], addedAt: "2026-01-01T12:00:00.000Z", buying: { areas: ["78701"], minPrice: null, maxPrice: 430_000, minBedrooms: 3, minBathrooms: null, minSqft: null, propertyTypes: [], notedOn: "2026-01-01" } };

async function open(page: Page, context: BrowserContext, view: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // The tiles are not what is tested, and no test should lean on a public service.
  await context.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  await answerForTheService(page);
  await logInAs(context, { name: "Pat Example" });
  await page.addInitScript(([records, clients]) => {
    sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1");
    if (localStorage.getItem("evalative.market.v1:user_test") === null) localStorage.setItem("evalative.market.v1:user_test", records);
    if (localStorage.getItem("evalative.clients.v1:user_test") === null) localStorage.setItem("evalative.clients.v1:user_test", clients);
    localStorage.setItem("evalative.report.branding.v1", JSON.stringify({ agency_name: "Test Street Realty", contact_name: "Pat Example", phone: "", email: "", website: "", license_number: "" }));
  }, [JSON.stringify(RECORDS), JSON.stringify([BUYER])]);
  await page.goto(`/dashboard?view=${view}`, { waitUntil: "load" });
}

test("layers and filters change the map and its list, a mark opens its evidence, and leads to the records", async ({ page, context }, info) => {
  await open(page, context, "market_map");
  const homes = content(page).getByRole("list", { name: "Homes" });
  const map = content(page).locator(".leaflet-container");
  await expect(map).toBeVisible();
  await expect(homes.getByRole("listitem").filter({ hasText: "Test Street" })).toHaveCount(3);
  await expect(homes).toContainText("Not on the map: no coordinates");
  await page.screenshot({ path: info.outputPath("map.png"), fullPage: true });
  expect(await fitsTheScreen(page)).toBe(true);
  expect(await problems(page)).toEqual([]);

  // One layer alone, then another added.
  await content(page).getByRole("checkbox", { name: /^Competitor listings/ }).uncheck();
  await content(page).getByRole("checkbox", { name: /^New listings/ }).uncheck();
  await expect(homes.getByRole("listitem").filter({ hasText: "Test Street" })).toHaveCount(1);
  await expect(homes).toContainText("23 Test Street");
  await content(page).getByRole("checkbox", { name: /^Recently sold \(6\)/ }).check();
  await expect(homes.getByRole("listitem").filter({ hasText: "Test Street" })).toHaveCount(7);
  await content(page).getByLabel("Property type", { exact: true }).selectOption("Condo");
  await expect(homes.getByRole("listitem").filter({ hasText: "Test Street" })).toHaveCount(1);

  // The only home left has the only mark; pressing it opens the same home in the list.
  await map.locator(".leaflet-marker-icon:not(:has(span))").first().click();
  await expect(homes).toContainText("Price lowered from $450,000, by 6.0%, since the file before.");
  await expect(homes).toContainText("Test MLS export");
  await content(page).getByRole("button", { name: "Clear filters" }).click();

  await content(page).getByLabel("Areas on the map").selectOption("share");
  const areas = content(page).getByRole("list", { name: "Areas" });
  await areas.getByRole("button", { name: /^78701/ }).click();
  await expect(areas).toContainText("3 of 6 homes sold are yours.");
  await content(page).getByLabel("Areas on the map").selectOption("demand");
  await areas.getByRole("button", { name: /^78701/ }).click();
  await expect(areas).toContainText("1 open buyer wants this area");
  await expect(areas).not.toContainText("Dana");
  await areas.getByRole("button", { name: "Offices here" }).click();
  await expect(page).toHaveURL(/view=competitors$/);
  await expect(content(page).getByRole("region", { name: "Homes sold in 78701" }).first()).toContainText("Rival Homes");
  expect(await fitsTheScreen(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("competitors.png"), fullPage: true });
  expect(await problems(page)).toEqual([]);
});

test("a buyer's match says why, is marked as done, stays done after a reload and can be opened again", async ({ page, context }, info) => {
  await open(page, context, "opportunities");
  const item = content(page).getByRole("listitem").filter({ hasText: "Dana Buyer" });
  await expect(item).toContainText("21 Test Street, 78701, asking $421,000");
  await expect(item).toContainText("Source: Test MLS export");
  await expect(item).toContainText("Next step: Check in your MLS that they are still for sale");
  await page.screenshot({ path: info.outputPath("opportunities.png"), fullPage: true });
  expect(await fitsTheScreen(page)).toBe(true);
  expect(await problems(page)).toEqual([]);

  await item.getByRole("button", { name: /^Mark as done/ }).click();
  await expect(content(page).getByRole("status").filter({ hasText: "Dana Buyer: done." })).toBeFocused();
  await expect(item).toHaveCount(0);
  await page.reload({ waitUntil: "load" });
  await content(page).getByRole("radio", { name: "Done (1)" }).click();
  await item.getByRole("button", { name: /^Not done yet/ }).click();
  await content(page).getByRole("radio", { name: /^Open \(1\)/ }).click();
  await item.getByRole("button", { name: /^Open the client/ }).click();
  await expect(content(page)).toContainText("up to $430,000");
});
