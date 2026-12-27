import type { Page } from "@playwright/test";
import { expect, isWebkit, scrollElementToTop, test } from "./fixtures";

// What the homepage folds away (components/marketing/closing/Fold.tsx): the comparison with a free estimate,
// what each plan includes and the words under the three terms. It has to stay one clear press away, open for
// links, on paper and without scripts, and say the same as the plans page, where nothing is folded.

const TERMS = ["No account needed.", "Nothing is charged today.", "Sample data is labeled."];
const PRICES = [/^\$0$/, /^\$9\.99 a month$/, /^\$19\.99 a month$/, /^\$29 per report$/, /^Custom pricing$/];

/** How far below the menu an element stands, in pixels. */
const belowMenu = (page: Page, selector: string) =>
  page.evaluate((s) => document.querySelector(s)!.getBoundingClientRect().top - document.querySelector(".header-pill")!.getBoundingClientRect().bottom, selector);

const inPlace = async (page: Page) => {
  await expect(page.locator("details#compare")).toHaveAttribute("open", "");
  await expect(page.locator("#compare table")).toBeVisible();
  await expect.poll(() => belowMenu(page, "#compare"), { timeout: 15_000 }).toBeLessThan(160);
  await page.waitForTimeout(500);
  expect(await belowMenu(page, "#compare")).toBeGreaterThanOrEqual(-1);
};

test("a link to the comparison opens it and stops there", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("details#compare")).not.toHaveAttribute("open", "");
  await page.goto("/pricing", { waitUntil: "load" });
  await page.goto("/#compare", { waitUntil: "load" });
  await inPlace(page);
});

test("a link in the page to the comparison opens it too, also when the address already names it", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => {
      document.querySelector<HTMLDetailsElement>("#compare")!.open = false;
      window.scrollTo({ top: 0, behavior: "instant" });
      const link = Object.assign(document.createElement("a"), { href: "#compare", textContent: "Compare" });
      document.body.append(link);
      link.click();
      link.remove();
    });
    await inPlace(page);
  }
});

test("the plans show price, purpose and button at once, and what is included after one press", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, ".tiers", 100, 900);
  const sheet = page.locator("#pricing .tiers");
  await expect(sheet.locator(".tier__price")).toHaveText(PRICES);
  for (const price of await sheet.locator(".tier__price").all()) await expect(price).toBeVisible();
  await expect(sheet.locator(".tier .status-tag")).toHaveText([/Free to use/, /Free to try/, /Free to try/]);
  for (const words of TERMS) await expect(sheet.getByText(words, { exact: true })).toBeVisible();
  await expect(sheet.locator("details[open]")).toHaveCount(0);

  const pro = sheet.locator("details", { hasText: "What's included: Pro" });
  const first = pro.getByRole("listitem").first();
  await expect(first).toBeHidden();
  await pro.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(first).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(pro).not.toHaveAttribute("open", "", { timeout: 3000 });
  await expect(first).toBeHidden();
});

test("the plans page folds nothing, and both say the same", async ({ page }) => {
  const included = () => page.locator(".tiers .tier__list li").allTextContents();
  const terms = async () => (await page.locator(".tiers__terms p").allTextContents()).map((text) => TERMS.reduce((rest, words) => rest.replace(words, ""), text).trim());
  await page.goto("/pricing", { waitUntil: "load" });
  await scrollElementToTop(page, ".tiers", 100, 900);
  await expect(page.locator(".tiers details")).toHaveCount(0);
  for (const line of await page.locator(".tiers .tier__list li, .tiers__terms p").all()) await expect(line).toBeVisible();
  const [open, openTerms] = [await included(), await terms()];
  expect(open.length).toBeGreaterThan(15);
  await page.goto("/", { waitUntil: "load" });
  expect(await included()).toEqual(open);
  expect(await terms()).toEqual(openTerms);
});

test("an open fold moves what is below it along, and a link further down still arrives", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, ".tiers", 100, 900);
  for (const fold of await page.locator("#pricing .plans-place details").all()) await fold.locator("summary").click();
  await expect(page.locator("#pricing .plans-place details[open]")).toHaveCount(8);
  await page.waitForTimeout(600);
  await page.locator('footer a[href$="#faq"], footer a[href$="#how-it-works"]').first().evaluate((el: HTMLElement) => el.click());
  const id = await page.evaluate(() => document.querySelector('footer a[href$="#faq"], footer a[href$="#how-it-works"]')!.getAttribute("href")!.split("#")[1]);
  await expect.poll(() => page.locator(`#${id}`).evaluate((el) => Math.abs(el.getBoundingClientRect().top)), { timeout: 15_000 }).toBeLessThan(200);
});

test("nothing in the folds is wider than the smallest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/", { waitUntil: "load" });
  await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>("main details").forEach((fold) => (fold.open = true)));
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const small = await page.locator("main details > summary").evaluateAll((all) => all.filter((el) => el.getBoundingClientRect().height < 44).map((el) => el.textContent));
  expect(small).toEqual([]);
});

test("on paper every fold is open", async ({ page }, info) => {
  test.skip(isWebkit(info), "printing is checked in Chromium");
  await page.goto("/", { waitUntil: "load" });
  await page.emulateMedia({ media: "print" });
  const shown = await page.locator("#independence .fold__inside, #pricing .fold__inside").evaluateAll((all) => all.map((el) => el.checkVisibility() && el.getBoundingClientRect().height > 20));
  expect(shown).toHaveLength(9);
  expect(shown).not.toContain(false);
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("the plans can be read, and the folds open", async ({ page }) => {
    await page.goto("/");
    const sheet = page.locator("#pricing .tiers");
    await expect(sheet.locator(".tier__price").first()).toBeVisible();
    await expect(sheet.getByText("Nothing is charged today.", { exact: true })).toBeVisible();
    const max = sheet.locator("details", { hasText: "What's included: Max" });
    await max.locator("summary").click();
    await expect(max.getByRole("listitem").first()).toBeVisible();
    await page.locator("#compare > summary").click();
    await expect(page.locator("#compare table")).toBeVisible();
  });
});
