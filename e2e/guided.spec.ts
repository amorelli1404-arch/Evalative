import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { GUIDE_OPTIONS, GUIDE_QUESTION } from "../lib/decisionGuide";
import { expect, isMobileProject, test } from "./fixtures";

// The guided start: one question, one decision to a page, an answer in five parts, and everything else one press away.

const DECISIONS = "/demo-dashboard-max?view=capital_decision";
const content = (page: Page) => page.locator("#workspace-content");
const question = (page: Page) => content(page).getByRole("heading", { name: GUIDE_QUESTION });
const choice = (page: Page, label: string) => content(page).getByRole("button", { name: new RegExp(`^${label}`) });
/** The difference in dollars, as the answer states it. */
const difference = (page: Page) => content(page).getByText(/^About \$[\d,]+ ahead /).locator("visible=true").first();

/** Each decision's page: its title, a figure that changes the answer, and one that waits under Advanced assumptions. */
const PAGES = [
  { id: "rent_vs_buy", title: "Keep renting, or buy this home?", figure: "Rent you pay ($/mo)", value: "3100", advanced: "Property tax", changed: "2.4" },
  { id: "sell_vs_rent", title: "Sell now, or keep it and rent it out?", figure: "Rent it would bring ($/mo)", value: "3100", advanced: "Vacancy", changed: "15" },
  { id: "renovate_vs_sell", title: null, figure: "Home value today ($)", value: "610000", advanced: "Selling cost", changed: "9" },
  { id: "refinance", title: "Keep your mortgage, or replace it with a new one?", figure: "New rate (%)", value: "5", advanced: null, changed: "" },
] as const;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1"));
});

test("a new user is asked first, goes straight to the decision, and Back returns", async ({ page }) => {
  await page.goto("/demo-dashboard-max", { waitUntil: "load" });
  await expect(question(page)).toBeVisible();
  for (const { label } of GUIDE_OPTIONS) await expect(choice(page, label)).toBeVisible();
  await choice(page, "Sell or rent out").click();
  await expect(page).toHaveURL(/view=capital_decision&decision=sell_vs_rent$/);
  await expect(content(page).getByRole("heading", { name: PAGES[1].title! })).toBeVisible();
  await expect(difference(page)).toBeVisible();
  // Answered once, it is not asked again on the home.
  await page.goBack();
  await expect(content(page).getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.reload({ waitUntil: "load" });
  await expect(content(page).getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(question(page)).toHaveCount(0);
});

test("the question can be put aside, and stays away", async ({ page }) => {
  await page.goto("/demo-dashboard-max", { waitUntil: "load" });
  await content(page).getByRole("button", { name: "Not now" }).click();
  await expect(question(page)).toHaveCount(0);
  await page.reload({ waitUntil: "load" });
  await expect(content(page).getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.waitForTimeout(800);
  await expect(question(page)).toHaveCount(0);
});

for (const { id, title, figure, value, advanced, changed } of PAGES) {
  test(`${id}: the answer comes in five parts and follows the figures`, async ({ page }) => {
    await page.goto(`${DECISIONS}&decision=${id}`, { waitUntil: "load" });
    if (title) await expect(content(page).getByRole("heading", { name: title })).toBeVisible();
    for (const part of ["Estimated better option", "Main reason", "What it depends on most", "What to do next"]) {
      await expect(content(page).getByText(part, { exact: true }).locator("visible=true")).toHaveCount(1);
    }
    const before = await difference(page).innerText();
    // Few figures to begin with; the rest are folded away.
    const fields = content(page).getByRole("spinbutton").locator("visible=true");
    expect(await fields.count()).toBeLessThanOrEqual(6);
    const own = content(page).getByLabel(figure, { exact: true });
    await own.fill(value);
    await expect(difference(page)).not.toHaveText(before);
    if (!advanced) return;
    const after = await difference(page).innerText();
    await content(page).locator("summary", { hasText: "Advanced assumptions" }).locator("visible=true").first().click();
    await content(page).getByLabel(new RegExp(`^${advanced}`)).locator("visible=true").first().fill(changed);
    await expect(difference(page)).not.toHaveText(after);
  });
}

test("a figure says that it is a sample until it is the reader's own", async ({ page }) => {
  await page.goto(`${DECISIONS}&decision=rent_vs_buy`, { waitUntil: "load" });
  await expect(difference(page)).toBeVisible();
  await expect(content(page).getByText("Your figure", { exact: true }).locator("visible=true")).toHaveCount(0);
  await content(page).getByLabel("Rent you pay ($/mo)", { exact: true }).fill("2750");
  await expect(content(page).getByText("Your figure", { exact: true }).locator("visible=true")).toHaveCount(1);
  // And it is kept.
  await page.reload({ waitUntil: "load" });
  await expect(content(page).getByLabel("Rent you pay ($/mo)", { exact: true })).toHaveValue("2750");
});

test("all four decisions are one press away, and so is one again", async ({ page }) => {
  await page.goto(DECISIONS, { waitUntil: "load" });
  await expect(question(page)).toBeVisible();
  await choice(page, "Explore all decisions").click();
  await expect(page).toHaveURL(/&decision=all$/);
  await expect(content(page).getByRole("heading", { name: "Four decisions, one set of numbers" })).toBeVisible();
  await expect(content(page).getByRole("tab")).toHaveCount(4);
  await content(page).getByRole("tab", { name: /^Refinance vs\. current mortgage/ }).click();
  await expect(content(page).getByLabel("New rate (%)", { exact: true })).toBeVisible();
  await content(page).getByRole("button", { name: "Just one decision" }).click();
  await expect(question(page)).toBeVisible();
});

test("the question and its answer work with the keyboard alone", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari's Tab key skips buttons by default");
  await page.goto(DECISIONS, { waitUntil: "load" });
  await expect(question(page)).toBeVisible();
  await choice(page, "Buy or keep renting").focus();
  await page.keyboard.press("Tab");
  await expect(choice(page, "Sell or rent out")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(content(page).getByRole("heading", { name: PAGES[1].title! })).toBeVisible();
  // The focus is at the top of the new page: Tab goes on from there.
  await page.keyboard.press("Tab");
  await expect(content(page).getByRole("button", { name: "Change question" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(content(page).getByLabel("Home value today ($)", { exact: true })).toBeFocused();
});

test("the Pro sample answers with the views Pro has", async ({ page }) => {
  await page.goto("/demo-dashboard-pro", { waitUntil: "load" });
  await expect(question(page)).toBeVisible();
  await choice(page, "Renovate or sell as-is").click();
  await expect(page).toHaveURL(/\/demo-dashboard-pro\?view=renovation$/);
});

test("where figures come from can be looked up beside them", async ({ page }) => {
  await page.goto(`${DECISIONS}&decision=rent_vs_buy`, { waitUntil: "load" });
  await content(page).getByText("What the labels beside the figures mean").click();
  for (const label of ["Sample data", "Your figure", "Estimate", "External data"]) {
    await expect(content(page).locator("dt, th, strong, span").filter({ hasText: new RegExp(`^${label}$`) }).locator("visible=true").first()).toBeVisible();
  }
  await content(page).getByText("Where to find figures you can rely on").click();
  await expect(content(page).getByText(/county/i).locator("visible=true").first()).toBeVisible();
});

test("the report can be printed from the sample, and says what it is", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed += 1;
    };
  });
  await page.goto("/demo-dashboard-max?view=export", { waitUntil: "load" });
  const print = content(page).getByRole("button", { name: /print|PDF/i }).locator("visible=true").first();
  await expect(print).toBeEnabled();
  await print.click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed)).toBeGreaterThan(0);
  expect(await content(page).innerText()).toMatch(/sample/i);
});

test("the cover opens the dashboard on the question", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await page.locator("#top").getByRole("link", { name: "Open the dashboard" }).click();
  await expect(page).toHaveURL(/\/demo-dashboard-max\?view=capital_decision$/);
  await expect(question(page)).toBeVisible();
});

test("the 3D film can be skipped as soon as it is on the screen", async ({ page }, info) => {
  test.skip(info.project.name.startsWith("webkit"), "this WebKit cannot play the film");
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cinema-track")).not.toHaveAttribute("data-mode", "pending");
  const skip = page.getByRole("link", { name: "Skip the 3D film" });
  await page.locator(".cinema-film").evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + innerHeight * 0.4, behavior: "instant" }));
  await page.waitForTimeout(600);
  await expect(skip).toBeInViewport({ ratio: 1 });
  expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await skip.click();
  await expect(page.locator("#tours-end")).toBeInViewport({ timeout: 8000 });
  // After it, the dashboard is the button; the 3D home is the link beside it.
  const gold = page.locator("#tours-end .tours-same__actions .mk-btn");
  await expect(gold).toHaveCount(1);
  await expect(gold).toHaveAttribute("href", /^\/demo-dashboard-max/);
});

test("demonstration cases are marked as such, and agree with the dashboard they open", async ({ page }) => {
  await page.goto("/about", { waitUntil: "load" });
  const proof = page.locator(".about-proof");
  await expect(proof).toContainText("not customers");
  await expect(proof.getByText("Demonstration case", { exact: true })).toHaveCount(2);
  await expect(proof.getByText("Example report", { exact: true })).toHaveCount(1);
  await expect(proof.locator("blockquote")).toHaveCount(0);
  const stated = (await proof.locator(".about-proof__answer").first().innerText()).match(/About \$[\d,]+ ahead [^\n]+/)![0];
  await proof.getByRole("link", { name: /^Open this case/ }).first().click();
  await expect(difference(page)).toHaveText(stated.trim());
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  for (const [name, path] of [
    ["the home's question", "/demo-dashboard-max"],
    ["the question", DECISIONS],
    ["one decision", `${DECISIONS}&decision=rent_vs_buy`],
    ["renovating", `${DECISIONS}&decision=renovate_vs_sell`],
    ["all four", `${DECISIONS}&decision=all`],
    ["the inputs of the model", "/demo-dashboard-max?view=financial"],
  ] as const) {
    test(`${name}: fits the screen, and axe finds nothing`, async ({ page }, info) => {
      await page.goto(path, { waitUntil: "load" });
      await expect(content(page).getByRole("heading").first()).toBeVisible();
      await page.waitForTimeout(1200);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      for (const fold of await content(page).locator("summary:visible").all()) await fold.click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      if (isMobileProject(info)) return;
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
    });
  }
});
