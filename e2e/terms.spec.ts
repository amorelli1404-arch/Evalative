import type { Page } from "@playwright/test";
import type { AssumptionKey } from "../lib/assumptionStorage";
import { DECISION_FIGURES } from "../lib/decisionFigures";
import { FIELD_TERMS } from "../lib/fieldTerms";
import { glossaryEntry } from "../lib/glossary";
import { expect, isMobileProject, openFigures, test } from "./fixtures";

// The question mark beside an input: it explains the word, and leaves the input alone.

const RENTING_OUT = "/demo-dashboard-max?view=capital_decision&decision=sell_vs_rent";
const INVESTMENT = "/demo-dashboard-max?view=financial";
const MIN_TOUCH_PX = 44;

const content = (page: Page) => page.locator("#workspace-content");
const openFolds = async (page: Page) => {
  const folds = content(page).locator("summary:visible", { hasText: "Advanced settings" });
  await expect(folds.first()).toBeVisible();
  for (const fold of await folds.all()) await fold.click();
};
const mark = (page: Page, question: string) => content(page).getByRole("button", { name: question, exact: true }).locator("visible=true").first();
const tooltip = (page: Page) => page.getByRole("tooltip").locator("visible=true");
const { holdingYears, vacancyPercent, annualAppreciationPercent } = FIELD_TERMS as Required<typeof FIELD_TERMS>;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1"));
});

test("a press on the mark explains the word with an example, and a second press puts it away", async ({ page }) => {
  await page.goto(RENTING_OUT, { waitUntil: "load" });
  await openFigures(page);
  await openFolds(page);
  for (const { term, question } of [holdingYears, vacancyPercent]) {
    await mark(page, question).click();
    await expect(tooltip(page)).toHaveCount(1);
    await expect(tooltip(page)).toContainText(glossaryEntry(term).definition);
    await expect(tooltip(page)).toContainText("Example:");
    await mark(page, question).click();
    await expect(tooltip(page)).toHaveCount(0);
  }
});

test("a click keeps open what pointing at the mark had opened", async ({ page }, info) => {
  test.skip(info.project.name.endsWith("-mobile"), "a mouse");
  await page.goto(RENTING_OUT, { waitUntil: "load" });
  await openFigures(page);
  const help = mark(page, holdingYears.question);
  await help.hover();
  await expect(tooltip(page)).toHaveCount(1);
  await help.click();
  await page.waitForTimeout(300);
  await expect(tooltip(page)).toHaveCount(1);
  await help.click();
  await expect(tooltip(page)).toHaveCount(0);
});

test("the name of the input still belongs to the input", async ({ page }) => {
  await page.goto(RENTING_OUT, { waitUntil: "load" });
  await openFigures(page);
  const input = content(page).getByRole("spinbutton", { name: "Home price growth (%/yr)", exact: true });
  await content(page).getByText("Home price growth (%/yr)", { exact: true }).click();
  await expect(input).toBeFocused();
  await expect(tooltip(page)).toHaveCount(0);
});

test("the keyboard opens it, and Escape closes it and nothing else", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari's Tab key skips buttons by default");
  await page.goto(RENTING_OUT, { waitUntil: "load" });
  await openFigures(page);
  await page.evaluate(() => {
    (window as unknown as { escapes: number }).escapes = 0;
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") (window as unknown as { escapes: number }).escapes += 1; });
  });
  const escapes = () => page.evaluate(() => (window as unknown as { escapes: number }).escapes);
  // From the input before it: the mark comes first, then the box it stands beside.
  await content(page).getByLabel("Rent it would bring ($/mo)", { exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(mark(page, holdingYears.question)).toBeFocused();
  await expect(tooltip(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(tooltip(page)).toHaveCount(0);
  await expect(mark(page, holdingYears.question)).toBeFocused();
  expect(await escapes()).toBe(0);
  await page.keyboard.press("Escape");
  expect(await escapes()).toBe(1);
  await page.keyboard.press("Tab");
  await expect(content(page).getByLabel("Years your client would keep it", { exact: true })).toBeFocused();
});

test("every form explains the same words", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a phone shows one group of the inputs at a time");
  await page.goto(INVESTMENT, { waitUntil: "load" });
  await openFolds(page);
  for (const { question } of Object.values(FIELD_TERMS)) await expect(mark(page, question)).toBeVisible();
  await page.goto("/demo-dashboard-max?view=capital_decision&decision=all", { waitUntil: "load" });
  await openFigures(page, "Edit the figures both answers share");
  await openFolds(page);
  const { essential, advanced } = DECISION_FIGURES.sell_vs_rent;
  const asked = Object.entries(FIELD_TERMS).filter(([key]) => [...essential, ...advanced].includes(key as AssumptionKey));
  expect(asked.length).toBeGreaterThan(0);
  for (const [, { question }] of asked) await expect(mark(page, question)).toBeVisible();
});

test.describe("on a small phone", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("every explanation stays on the screen", async ({ page }) => {
    await page.goto(RENTING_OUT, { waitUntil: "load" });
    await openFigures(page);
    await openFolds(page);
    for (const { question } of [holdingYears, annualAppreciationPercent, vacancyPercent]) {
      await mark(page, question).scrollIntoViewIfNeeded();
      await mark(page, question).click();
      const box = (await tooltip(page).boundingBox())!;
      expect(box.x, question).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, question).toBeLessThanOrEqual(320);
      expect(box.y, question).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, question).toBeLessThanOrEqual(640);
      await mark(page, question).click();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("a finger finds the mark, and still the name and the box beside it", async ({ page }) => {
    await page.goto(RENTING_OUT, { waitUntil: "load" });
    await openFigures(page);
    const target = mark(page, holdingYears.question);
    await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const reach = await target.evaluate((el) => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      const [x, y] = [(left + right) / 2, (top + bottom) / 2];
      const hits = (dx: number, dy: number) => el.contains(document.elementFromPoint(x + dx, y + dy));
      const span = (stepX: number, stepY: number) => {
        let far = 0;
        while (far < 60 && hits(stepX * (far + 1), stepY * (far + 1))) far += 1;
        return far;
      };
      return { width: span(-1, 0) + span(1, 0) + 1, height: span(0, -1) + span(0, 1) + 1 };
    });
    expect(reach.width).toBeGreaterThanOrEqual(MIN_TOUCH_PX);
    expect(reach.height).toBeGreaterThanOrEqual(MIN_TOUCH_PX);
    const input = content(page).getByLabel("Years your client would keep it", { exact: true });
    await input.click({ position: { x: 150, y: 4 } });
    await expect(input).toBeFocused();
    await expect(tooltip(page)).toHaveCount(0);
  });
});
