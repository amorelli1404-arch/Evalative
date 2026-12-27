import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";
import type { MarketRecord } from "../lib/marketRecords";
import { expect, test } from "./fixtures";
import { logInAs } from "./account";
import { answerForTheService } from "./service";

// Opportunities and market changes, from an agency's own files, up to the one-page report.

const content = (page: Page) => page.locator("#workspace-content");
const button = (page: Page, name: string | RegExp) => content(page).getByRole("button", { name }).locator("visible=true");
const card = (page: Page, name: string) => content(page).getByRole("region", { name });
const fitsTheScreen = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const problems = async (page: Page) => (await new AxeBuilder({ page }).include("#workspace-content").analyze()).violations.map(({ id, nodes }) => [id, nodes[0].html]);

const DAY_MS = 86_400_000;
const daysAgo = (days: number): string => new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10);
const record = (id: number, change: Partial<MarketRecord>): MarketRecord => ({
  id: `record-${id}`, importId: "one", importedOn: daysAgo(40), address: `${id} Test Street`, area: "Testville", kind: "sold", price: 400_000, soldOn: daysAgo(60), sqft: 1000, daysOnMarket: 20, source: "Test MLS export", ...change,
});
const NEW = { importId: "two", importedOn: daysAgo(1) };
const RECORDS = [
  ...[1, 2, 3, 4, 5].map((id) => record(id, { price: 400_000 + id * 1000, listPrice: 410_000, originalPrice: id < 3 ? 430_000 : 410_000 })),
  ...[6, 7, 8, 9, 10].map((id) => record(id, { soldOn: daysAgo(250), daysOnMarket: 30 })),
  ...[11, 12, 13].map((id) => record(id, { ...NEW, price: 460_000, soldOn: daysAgo(5), listPrice: 460_000, originalPrice: 460_000 })),
  record(21, { ...NEW, kind: "asking", soldOn: null, price: 499_000, previousPrice: 525_000 }),
  record(22, { ...NEW, kind: "asking", soldOn: null, price: 450_000 }),
  record(31, { ...NEW, kind: "off", soldOn: null, price: 389_000, offStatus: "expired", offOn: daysAgo(6) }),
];

async function open(page: Page, context: BrowserContext, view: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await answerForTheService(page);
  await logInAs(context, { name: "Pat Example" });
  await page.addInitScript((records) => {
    sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1");
    localStorage.setItem("evalative.market.v1:user_test", records);
    localStorage.setItem("evalative.report.branding.v1", JSON.stringify({ agency_name: "Test Street Realty", contact_name: "Pat Example", phone: "(555) 555-0100", email: "pat@example.com", website: "https://example.com", license_number: "TX 0123" }));
  }, JSON.stringify(RECORDS));
  await page.goto(`/dashboard?view=${view}`, { waitUntil: "load" });
}

test("an opportunity says why, and is saved, dismissed and brought back", async ({ page, context }, info) => {
  await open(page, context, "opportunities");
  const item = content(page).getByRole("listitem").filter({ hasText: "31 Test Street" });
  await expect(item).toContainText("This listing ended without a sale.");
  await expect(item).toContainText("Source: Test MLS export");
  await expect(item).toContainText("Next step: Check in your MLS that no other broker has it listed");
  expect(await fitsTheScreen(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("opportunities.png"), fullPage: true });
  expect(await problems(page)).toEqual([]);

  await item.getByRole("button", { name: /^Save/ }).click();
  await content(page).getByRole("radio", { name: "Saved (1)" }).click();
  await item.getByRole("button", { name: /^Dismiss/ }).click();
  await expect(item).toHaveCount(0);
  await expect(content(page).getByRole("status").filter({ hasText: "31 Test Street, Testville: dismissed." })).toBeFocused();
  await page.reload({ waitUntil: "load" });
  await content(page).getByRole("radio", { name: "Dismissed (1)" }).click();
  await item.getByRole("button", { name: /^Bring back/ }).click();
  await expect(item).toHaveCount(0);

  await page.goto("/dashboard", { waitUntil: "load" });
  await expect(card(page, "Opportunities").getByRole("listitem")).toHaveCount(1);
});

test("the market says what the last file changed, and prints on one page", async ({ page, context }, info) => {
  await open(page, context, "market_records");
  const changes = card(page, "What changed since the previous file");
  for (const name of ["Medians that moved", "Price changes (1)", "New listings (1)", "New sales (3)", "Listings that ended (1)"]) await expect(changes.getByRole("heading", { name })).toBeVisible();
  await expect(changes.getByText("$525,000").locator("visible=true")).toBeVisible();
  await expect(content(page).getByText("Sold price against list price")).toBeVisible();
  await expect(content(page).getByText("2 of 8")).toBeVisible();
  await button(page, "Watch Testville").click();
  await expect(changes).toContainText("Watching Testville.");
  expect(await fitsTheScreen(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("market.png"), fullPage: true });
  expect(await problems(page)).toEqual([]);

  await page.evaluate(() => { window.print = () => undefined; });
  await button(page, "Market report").click();
  const paper = content(page).getByRole("article", { name: "Market report, Testville" });
  await expect(paper).toContainText("Test MLS export");
  await expect(paper).not.toContainText("21 Test Street");
  expect(await fitsTheScreen(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("report.png"), fullPage: true });
  expect(await problems(page)).toEqual([]);
  await button(page, "Print or save as PDF").click();
  await expect(page.locator(".rp-print-layer")).toBeAttached();
  const pdf = (await page.pdf({ path: info.outputPath("report.pdf"), format: "Letter", preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page[^s]/g)).toHaveLength(1);
});
