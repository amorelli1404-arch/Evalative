import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { ASSUMPTIONS_STORAGE_KEY } from "../lib/assumptionStorage";
import { CLIENT_DECISIONS } from "../lib/clientWording";
import { ANSWER_LABELS } from "../lib/decisionInsight";
import { LOCAL_PORTFOLIO_KEY } from "../lib/localPortfolio";
import { DEFAULT_ASSUMPTIONS, type PropertyAssumptions } from "../lib/premiumTypes";
import { STARTING_NOTICE_TITLE } from "../lib/startingNotice";
import { logInAs } from "./account";
import { expect, isMobileProject, openFigures, test } from "./fixtures";

// Today, and the advice for a seller: both answers side by side, and each of them in five parts.

const DECISIONS = "/demo-dashboard-max?view=capital_decision";
const content = (page: Page) => page.locator("#workspace-content");
/** The title of the seller consultation: both of its answers side by side. */
const bothAnswers = (page: Page) => content(page).getByRole("heading", { name: "Sell, rent out or renovate first?", exact: true });
/** The difference in dollars, as the answer states it. */
const difference = (page: Page) => content(page).getByText(/^About \$[\d,]+ ahead /).locator("visible=true").first();

/** Each decision: a figure that changes the answer, and one that waits under Advanced settings. */
const PAGES = [
  { id: "sell_vs_rent", figure: "Rent it would bring ($/mo)", value: "3100", advanced: "Rent lost to empty months", changed: "15" },
  { id: "renovate_vs_sell", figure: "Property value today ($)", value: "610000", advanced: "Selling cost", changed: "9" },
] as const;

interface KeptHome {
  id: string;
  name: string;
  figures?: Partial<PropertyAssumptions>;
}

/** Homes saved in this browser, the first of them open. */
async function keepHomes(page: Page, homes: readonly KeptHome[]) {
  const saved = homes.map(({ id, name, figures }) => ({ id, name, location: "", savedAt: "2026-12-01T12:00:00.000Z", assumptions: { ...DEFAULT_ASSUMPTIONS, ...figures } }));
  const entries: [string, string][] = [
    [LOCAL_PORTFOLIO_KEY, JSON.stringify(saved)],
    [ASSUMPTIONS_STORAGE_KEY, JSON.stringify(saved[0].assumptions)],
    ["evalative.workspace.openOwn.v1", saved[0].id],
  ];
  await page.addInitScript((list) => list.forEach(([key, value]) => { if (localStorage.getItem(key) === null) localStorage.setItem(key, value); }), entries);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1"));
});

test("Today shows what needs attention, the pipeline and the recent work of the sample agency", async ({ page, context }) => {
  // The clients belong to an account, so the page waits for the log-in to say whose they are.
  await logInAs(context, { name: null });
  await page.goto("/demo-dashboard-max?view=home", { waitUntil: "load" });
  for (const name of ["What needs attention", "Listing pipeline", "Recent clients", "Recent properties"]) await expect(content(page).getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(content(page).getByText("Sample data", { exact: true }).first()).toBeVisible();
  await expect(content(page).getByRole("button", { name: "Analyze a property" }).locator("visible=true")).toHaveCount(1);
  // Both figures behind a listing to review are said.
  await expect(content(page).getByRole("button", { name: /^Listing to review 42 Example Court/ })).toContainText(/On the market 36 days\. Local typical: \d+ days/);
  await content(page).getByRole("button", { name: /^Client next step Call about the list price/ }).click();
  await expect(page).toHaveURL(/view=clients$/);
});

for (const { id, figure, value, advanced, changed } of PAGES) {
  test(`${id}: the answer comes in five parts and follows the figures`, async ({ page }) => {
    await page.goto(`${DECISIONS}&decision=${id}`, { waitUntil: "load" });
    await expect(content(page).getByRole("heading", { name: CLIENT_DECISIONS[id].question, exact: true })).toBeVisible();
    for (const part of Object.values(ANSWER_LABELS)) {
      await expect(content(page).getByText(part, { exact: true }).locator("visible=true")).toHaveCount(1);
    }
    // In that order, with the point where the answer changes in a place of its own.
    const answer = content(page).locator('[data-guide="answer"]:visible');
    const words = await answer.innerText();
    const at = [ANSWER_LABELS.option, "About $", ANSWER_LABELS.reason, ANSWER_LABELS.influence, ANSWER_LABELS.next].map((part) => words.indexOf(part));
    expect(at.every((place) => place >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    await expect(answer.getByText(/^(Below|Above) about .+ would come out ahead\.$/)).toBeVisible();
    await expect(content(page).locator('[data-guide="break-even"]:visible').getByRole("button", { name: "Break-even" })).toBeVisible();
    const before = await difference(page).innerText();
    // The key figures can be read at once; the form behind them opens with one press, with few figures to begin with.
    const fields = content(page).getByRole("article", { name: CLIENT_DECISIONS[id].title }).getByRole("spinbutton").locator("visible=true");
    await expect(content(page).getByRole("heading", { name: /^Key figures/ }).locator("visible=true")).toHaveCount(1);
    await expect(fields).toHaveCount(0);
    await openFigures(page);
    await expect(fields.first()).toBeVisible();
    expect(await fields.count()).toBeLessThanOrEqual(6);
    const own = content(page).getByLabel(figure, { exact: true });
    await own.fill(value);
    await expect(difference(page)).not.toHaveText(before);
    const after = await difference(page).innerText();
    await content(page).locator("summary", { hasText: "Advanced settings" }).locator("visible=true").first().click();
    await content(page).getByLabel(new RegExp(`^${advanced}`)).locator("visible=true").first().fill(changed);
    await expect(difference(page)).not.toHaveText(after);
  });
}

test("a 0 on the way to another number does not take the field away", async ({ page }) => {
  await page.goto(`${DECISIONS}&decision=all`, { waitUntil: "load" });
  await content(page).getByRole("tab", { name: /^Renovate or sell as-is/ }).click();
  await openFigures(page);
  const cost = content(page).getByLabel("Renovation cost ($)", { exact: true }).locator("visible=true");
  await cost.fill("0");
  await expect(content(page).getByText(/^Not enough information to answer this yet\. Still needed:$/).locator("visible=true")).toBeVisible();
  await expect(cost).toBeFocused();
  await cost.fill("20000");
  await expect(difference(page)).toBeVisible();
  await expect(cost).toBeFocused();
});

test("a figure says that it is a sample until it is the reader's own", async ({ page }) => {
  await page.goto(`${DECISIONS}&decision=sell_vs_rent`, { waitUntil: "load" });
  await expect(difference(page)).toBeVisible();
  await openFigures(page);
  await expect(content(page).locator('[data-guide="figures"]').getByText("Sample data", { exact: true }).locator("visible=true")).toHaveCount(1);
  await expect(content(page).getByText("Your figure", { exact: true }).locator("visible=true")).toHaveCount(0);
  await content(page).getByLabel("Rent it would bring ($/mo)", { exact: true }).fill("2750");
  // Beside the field, and under the answer among the key figures.
  await expect(content(page).locator('[data-guide="figures"]').getByText("Your figure", { exact: true }).locator("visible=true")).toHaveCount(1);
  await expect(content(page).getByRole("region", { name: "Key figures" }).getByText("Your figure", { exact: true })).toHaveCount(1);
  // And it is kept.
  await page.reload({ waitUntil: "load" });
  await expect(content(page).getByLabel("Rent it would bring ($/mo)", { exact: true })).toHaveValue("2750");
});

test("figures typed for a seller are still there after a look at another view", async ({ page }, info) => {
  test.skip(isMobileProject(info), "the same code; the sidebar is the short way there");
  await page.goto(`${DECISIONS}&decision=sell_vs_rent`, { waitUntil: "load" });
  await openFigures(page);
  const rent = content(page).getByLabel("Rent it would bring ($/mo)", { exact: true });
  await rent.fill("2950");
  const answer = await difference(page).innerText();
  await page.getByRole("navigation", { name: "Workspace sections" }).getByRole("button", { name: /^Reports/ }).click();
  await expect(page).toHaveURL(/\?view=presentation$/);
  await page.goBack();
  await expect(rent).toHaveValue("2950");
  await expect(difference(page)).toHaveText(answer);
});

test("a saved link to an answer that is gone opens the advice for a seller", async ({ page }) => {
  for (const gone of ["rent_vs_buy", "refinance"]) {
    await page.goto(`${DECISIONS}&decision=${gone}`, { waitUntil: "load" });
    await expect(bothAnswers(page)).toBeVisible();
    await expect(content(page).getByRole("tab")).toHaveText([/^Sell or rent out/, /^Renovate or sell as-is/]);
  }
});

test("an answer on figures nobody entered says so, until they are", async ({ page }) => {
  await keepHomes(page, [{ id: "local-new", name: "56 New Road" }]);
  await page.goto(`${DECISIONS}&decision=sell_vs_rent`, { waitUntil: "load" });
  await expect(content(page).getByRole("heading", { name: "The figures", exact: true })).toBeVisible();
  const notice = content(page).getByText(STARTING_NOTICE_TITLE, { exact: true });
  await expect(notice).toBeVisible();
  await content(page).getByLabel("Property value today ($)", { exact: true }).fill("510000");
  await expect(content(page).getByText(/^It uses a starting rent of \$2,400 a month\./)).toBeVisible();
  await content(page).getByLabel("Rent it would bring ($/mo)", { exact: true }).fill("2600");
  await expect(notice).toHaveCount(0);
});

test("the answers and their figures work with the keyboard alone", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari's Tab key skips buttons by default");
  await page.goto(DECISIONS, { waitUntil: "load" });
  await content(page).getByRole("tab", { name: /^Sell or rent out/ }).focus();
  await page.keyboard.press("ArrowRight");
  const renovate = content(page).getByRole("tab", { name: /^Renovate or sell as-is/ });
  await expect(renovate).toBeFocused();
  await expect(renovate).toHaveAttribute("aria-selected", "true");
  // Next comes the way to the figures, and it opens them.
  const edit = content(page).locator("summary:visible", { hasText: /^Edit figures/ });
  for (let step = 0; step < 12 && !(await edit.evaluate((el) => el === document.activeElement)); step += 1) await page.keyboard.press("Tab");
  await expect(edit).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(content(page).getByLabel("Renovation cost ($)", { exact: true }).locator("visible=true")).toBeVisible();
  await page.keyboard.press("Tab");
  // Into the form that has just opened, where it can be seen.
  const focused = content(page).locator('[data-guide="figures"] :is(input, select, button):focus');
  await expect(focused).toHaveCount(1);
  await expect(focused).toBeInViewport();
});

test("where figures come from can be looked up beside them", async ({ page }) => {
  await page.goto(`${DECISIONS}&decision=sell_vs_rent`, { waitUntil: "load" });
  await content(page).getByText("What the labels beside the figures mean").click();
  for (const label of ["Sample data", "Your figure", "Estimate", "External data"]) {
    await expect(content(page).locator("dt, th, strong, span").filter({ hasText: new RegExp(`^${label}$`) }).locator("visible=true").first()).toBeVisible();
  }
  await content(page).getByText("Where to find figures you can rely on").click();
  await expect(content(page).getByText(/county/i).locator("visible=true").first()).toBeVisible();
});

test("a link to a part that is folded away opens it", async ({ page }) => {
  for (const [view, id] of [["metrics", "view-real-metrics"], ["scenario", "view-what-if"], ["dynamic_renovation", "view-cost-adjusted"], ["setbacks", "view-setbacks"], ["rent_trend", "view-rent-trend"], ["saved_scenarios", "view-scenario-comparison"]]) {
    await page.goto(`/demo-dashboard-max?view=${view}`, { waitUntil: "load" });
    await expect(page.locator(`#${id}`)).toHaveAttribute("open", "");
    await expect(page.locator(`#${id} > summary`)).toBeInViewport();
  }
});

test("what was typed in a form is still there after it was closed", async ({ page }) => {
  await page.goto(`${DECISIONS}&decision=sell_vs_rent`, { waitUntil: "load" });
  await openFigures(page);
  const rent = content(page).getByLabel("Rent it would bring ($/mo)", { exact: true });
  await rent.fill("2750");
  await openFigures(page);
  await expect(rent).toBeHidden();
  await openFigures(page);
  await expect(rent).toBeVisible();
  await expect(rent).toHaveValue("2750");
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

test("the cover opens the dashboard on the seller consultation", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await page.locator("#top").getByRole("link", { name: "Open the dashboard" }).click();
  await expect(page).toHaveURL(/\/demo-dashboard-max\?view=capital_decision$/);
  await expect(bothAnswers(page)).toBeVisible();
});

test("demonstration cases are marked as such, and agree with the dashboard they open", async ({ page }) => {
  test.fixme(true, "The homepage still offers an answer the dashboard no longer has. Its pages are rewritten in Stage 6.");
  await page.goto("/about", { waitUntil: "load" });
  const proof = page.locator(".about-proof");
  await expect(proof).toContainText("not customers");
  await expect(proof.getByText("Example", { exact: true })).toHaveCount(2);
  await expect(proof.getByText("Example report", { exact: true })).toHaveCount(1);
  await expect(proof.locator("blockquote")).toHaveCount(0);
  const stated = (await proof.locator(".about-proof__answer").first().innerText()).match(/About \$[\d,]+ ahead [^\n]+/)![0];
  await proof.getByRole("link", { name: /^Open this example/ }).first().click();
  await expect(difference(page)).toHaveText(stated.trim());
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  for (const [name, path] of [
    ["Today", "/demo-dashboard-max"],
    ["selling or renting out", `${DECISIONS}&decision=sell_vs_rent`],
    ["renovating", `${DECISIONS}&decision=renovate_vs_sell`],
    ["both seller answers", DECISIONS],
    ["the inputs of the model", "/demo-dashboard-max?view=financial"],
  ] as const) {
    test(`${name}: fits the screen, and axe finds nothing`, async ({ page, context }, info) => {
      await logInAs(context, { name: null });
      await page.goto(path, { waitUntil: "load" });
      await expect(content(page).getByRole("heading").first()).toBeVisible();
      await page.waitForTimeout(1200);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      const closed = content(page).locator("details:not([open]) > summary:visible");
      while ((await closed.count()) > 0) await closed.first().click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      if (isMobileProject(info)) return;
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([]);
    });
  }
});
