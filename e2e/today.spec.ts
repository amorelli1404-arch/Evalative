import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";
import type { MarketRecord } from "../lib/marketRecords";
import { expect, isMobileProject, isWebkit, test } from "./fixtures";
import { logInAs } from "./account";
import { AGENCY_NAME, answerForTheService } from "./service";

// The Dashboard as an agency meets it: the sample, nothing entered yet, and with their own market records.

const content = (page: Page) => page.locator("#workspace-content");
const heading = (page: Page, name: string) => content(page).getByRole("heading", { name, exact: true });
const button = (page: Page, name: string | RegExp) => content(page).getByRole("button", { name }).locator("visible=true");
const card = (page: Page, name: string | RegExp) => content(page).getByRole("region", { name });
const fitsTheScreen = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

const DAY_MS = 86_400_000;
const daysAgo = (days: number): string => new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10);
const sale = (id: number, area: string, days: number, price: number): MarketRecord => ({
  id: `sale-${id}`, importId: "one", importedOn: daysAgo(1), address: `${id} Test Street`, area, kind: "sold", price, soldOn: daysAgo(days), sqft: 1000, daysOnMarket: 20, source: "Test MLS export",
});
/** Seven sales in each half year, so both can be compared; and an area with too few. */
const RECORDS = [
  ...[5, 30, 60, 90, 120, 150, 175].map((days, i) => sale(i + 1, "Testville", days, 440_000)),
  ...[190, 220, 250, 280, 310, 340, 360].map((days, i) => sale(i + 11, "Testville", days, 400_000)),
  sale(30, "Smallton", 10, 300_000),
];

async function open(page: Page, context: BrowserContext, path: string, name: string | null) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await logInAs(context, { name });
  await page.addInitScript(() => sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1"));
  await page.goto(path, { waitUntil: "load" });
}

test("the sample: one banner, one main button, the market, valuations, today and the pipeline", async ({ page, context }, info) => {
  await open(page, context, "/sample-dashboard?view=home", null);
  await expect(heading(page, "Sample Realty Group")).toBeVisible();
  for (const name of ["Valuations", "Today", "Pipeline"]) await expect(heading(page, name)).toBeVisible();
  await expect(page.getByText("Sample dashboard.", { exact: true })).toBeVisible();
  await expect(content(page).getByText("Sample data", { exact: true }).locator("visible=true")).toHaveCount(0);
  await expect(button(page, "New valuation")).toHaveCount(1);
  await expect(button(page, /Analyze a property/)).toHaveCount(0);
  // The one nobody has comes first, and "Open" leads to it on Leads.
  await expect(card(page, "Unanswered leads (4)").getByRole("listitem")).toHaveCount(4);
  await expect(card(page, "Unanswered leads (4)").getByRole("listitem").first()).toContainText("Nobody has it");
  // Only what has a date; the price to review and the draft report wait on Tasks, and the link says so.
  await expect(card(page, "Today").getByRole("listitem")).toHaveCount(3);
  await expect(button(page, "All 5 tasks")).toHaveCount(1);
  // Each home once: one with an opportunity is not repeated under Valuations, which still counts it.
  for (const address of ["42 Example Court", "210 Demo Avenue"]) {
    await expect(card(page, "Opportunities").getByRole("listitem").filter({ hasText: address })).toHaveCount(1);
    await expect(card(page, "Valuations").getByText(address).locator("visible=true")).toHaveCount(0);
  }
  await expect(button(page, "All valuations (2)")).toHaveCount(1);
  for (const label of ["Valuations approved", "Presentations created", "Listings won", "Agency profit"]) await expect(card(page, /^Your agency in /).getByText(label, { exact: true })).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("sample.png"), fullPage: true });
  expect((await new AxeBuilder({ page }).include("#workspace-content").analyze()).violations.map(({ id, nodes }) => [id, nodes[0].html])).toEqual([]);
  await button(page, /tasks$/).click();
  await expect(page).toHaveURL(/view=tasks$/);
  await expect(button(page, /^Listing to review 42 Example Court/)).toContainText(/On the market 36 days\. Local typical: \d+ days/);
});

test("the sample: a lead opens from the Dashboard and can be answered, and the month's profit is the figure on Agent profit", async ({ page, context }) => {
  await open(page, context, "/sample-dashboard?view=home", null);
  const tile = card(page, /^Your agency in /);
  const [figure] = (await tile.innerText()).match(/\$[\d,]+/) ?? [];
  await tile.getByRole("button", { name: "Agent profit" }).click();
  await expect(page).toHaveURL(/view=profit$/);
  await expect(page.getByText("Sample dashboard.", { exact: true })).toBeVisible();
  await expect(content(page).getByText(figure as string, { exact: true }).first()).toBeVisible();
  await page.goBack();
  await button(page, "Open the lead from Morgan Tate").click();
  await expect(heading(page, "Morgan Tate")).toBeVisible();
  await button(page, "Take this lead: Morgan Tate").click();
  await expect(content(page).getByText("The lead from Morgan Tate is yours.")).toBeVisible();
});

test("nothing entered yet: one short setup path and no empty figures", async ({ page, context }, info) => {
  await answerForTheService(page, { ownsAgency: true });
  await open(page, context, "/dashboard", "Pat Example");
  await expect(heading(page, AGENCY_NAME)).toBeVisible();
  await expect(card(page, "Start here").getByRole("listitem")).toHaveCount(3);
  for (const name of ["Valuations", "Today", "Pipeline"]) await expect(heading(page, name)).toHaveCount(0);
  await expect(content(page).getByText(/\$0/)).toHaveCount(0);
  expect(await fitsTheScreen(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("empty.png"), fullPage: true });
  await card(page, "Start here").getByRole("button", { name: "Import sales" }).click();
  await expect(page).toHaveURL(/view=market_records$/);
});

test("their own records: figures with a change, and none where there are too few sales", async ({ page, context }, info) => {
  await answerForTheService(page);
  await page.addInitScript((records) => localStorage.setItem("evalative.market.v1:user_test", records), JSON.stringify(RECORDS));
  await open(page, context, "/dashboard", "Pat Example");
  const market = card(page, "Testville market");
  await expect(market).toContainText("$440,000");
  await expect(market).toContainText("Up 10.0% from $400,000");
  await expect(market).toContainText("Source: Test MLS export.");
  await expect(content(page).getByText("Sample data", { exact: true })).toHaveCount(0);
  expect(await fitsTheScreen(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("records.png"), fullPage: true });
  await content(page).getByLabel("Area", { exact: true }).selectOption("Smallton");
  await expect(card(page, "Smallton market").getByText("Too few sales")).toHaveCount(3);
  await expect(card(page, "Smallton market")).not.toContainText(/ from \$/);
  // The area goes along to Market.
  await card(page, "Smallton market").getByRole("button", { name: "Open Market" }).click();
  await expect(content(page).getByLabel("Area", { exact: true })).toHaveValue("Smallton");
});

test("the menu puts the Deal Analyzer under Tools and Settings and Help last", async ({ page, context }, info) => {
  test.skip(isMobileProject(info), "The side menu is for wide screens.");
  await open(page, context, "/sample-dashboard?view=home", null);
  await expect(page.getByRole("group", { name: "Tools" }).getByRole("button", { name: "Deal Analyzer" })).toBeVisible();
  const foot = page.getByRole("navigation", { name: "Settings and help" });
  for (const name of ["Settings", "Help"]) await expect(foot.getByRole("button", { name })).toBeVisible();
});

const BARS = ".ws-bar, .ws-bottom-bar, .ask";
/** Whether a press in the middle of it reaches it. */
const isOnTop = (el: Element): boolean => {
  const { x, y, width, height } = el.getBoundingClientRect();
  return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
};
/** What has the keyboard: whether that is a part of the page and not of a bar, and what is wrong with where it stands. */
const focusedNow = (bars: string) => {
  const focused = document.activeElement;
  if (!focused || !focused.closest("footer, .ws-anchor, .ws-bottom-bar")) return null;
  // A hidden radio button is seen by its label.
  const seen = focused.closest("label") ?? focused;
  const { x, y, width, height } = seen.getBoundingClientRect();
  const isCovered = [y + 2, y + height / 2, y + height - 2].some((at) => {
    const hit = document.elementFromPoint(x + width / 2, at);
    return hit === null || hit.closest(bars) !== null;
  });
  const isInBar = focused.closest(bars) !== null;
  return { isInContent: focused.closest("#workspace-content") !== null, hidden: isCovered && !isInBar ? seen.outerHTML.slice(0, 120) : null };
};

test("nothing covers the end of the page or what has the keyboard, on a phone, a tablet and a wide screen", async ({ page, context }, info) => {
  test.skip(isMobileProject(info) || isWebkit(info), "It sets its own widths, and WebKit skips links on Tab.");
  await open(page, context, "/sample-dashboard?view=home", null);
  for (const [width, height] of [[390, 844], [768, 1024], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.reload({ waitUntil: "load" });
    await expect(heading(page, "Pipeline")).toBeVisible();
    await expect(button(page, "All 5 tasks")).toBeVisible();

    // The last button is brought to the foot of the window, where the bar is; the last link is at the end of the page.
    const lastButton = content(page).locator("button:visible").last();
    await lastButton.evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
    await expect.poll(() => lastButton.evaluate(isOnTop), { message: `the last button at ${width}` }).toBe(true);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    const lastLink = page.locator("footer a").last();
    await expect.poll(() => lastLink.evaluate(isOnTop), { message: `the last link at ${width}` }).toBe(true);

    // Back up the page by keyboard: that way controls come in under the bar at the top. Then down again, for the one at the bottom.
    await lastLink.focus();
    for (const key of ["Shift+Tab", "Tab"]) {
      const hidden: string[] = [];
      let inContent = 0;
      for (let press = 0; press < 150; press++) {
        await page.keyboard.press(key);
        const now = await page.evaluate(focusedNow, BARS);
        if (now === null) break;
        if (now.isInContent) inContent += 1;
        if (now.hidden !== null) hidden.push(now.hidden);
      }
      expect(hidden, `${key} at ${width}`).toEqual([]);
      expect(inContent, `${key} at ${width} went through the page`).toBeGreaterThan(8);
    }
  }
});
