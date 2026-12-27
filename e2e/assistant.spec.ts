import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { CHAPTER_IDS, expect, isMobileProject, scrollToY, test } from "./fixtures";

// The assistant: ready answers to the questions people ask, and a walk through the homepage.
// Nothing that is typed may leave the browser, and its button may not lie over anything to press.

const panel = (page: Page) => page.getByRole("dialog", { name: "Ask a question" });
const field = (page: Page) => page.getByRole("textbox", { name: "Your question" });
const corner = (page: Page) => page.locator(".ask-button");

/** Opens it with whatever the page offers: the link on the cover, the corner's button or the dashboard's top bar. */
async function openIt(page: Page) {
  const way = page.getByRole("button", { name: "Ask a question" }).first();
  await expect(way).toBeVisible();
  await expect(async () => {
    // A click that has to be tried again scrolls the page first, and the cover's link would be gone.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    if (!(await panel(page).isVisible())) await way.click({ timeout: 2000 });
    await expect(panel(page)).toBeVisible({ timeout: 2500 });
  }).toPass();
}
async function ask(page: Page, text: string) {
  await field(page).fill(text);
  await field(page).press("Enter");
}
const last = (page: Page) => page.locator(".ask-turn").last();

test("a typed question gets its answer, a link and the next questions, and nothing is sent", async ({ page }) => {
  await page.goto("/");
  await openIt(page);
  const sent: string[] = [];
  page.on("request", (request) => sent.push(`${request.method()} ${request.url()} ${request.postData() ?? ""}`));
  await ask(page, "how much dose it cots");
  await expect(last(page)).toContainText("Nothing today.");
  await expect(last(page)).toContainText("What does it cost?");
  await expect(last(page).getByRole("link", { name: "See the plans" })).toHaveAttribute("href", "/pricing");
  await panel(page).getByRole("button", { name: "What do Free, Pro and Max include?" }).click();
  await expect(page.locator(".ask-turn")).toHaveCount(2);
  await page.waitForTimeout(500);
  expect(sent.filter((line) => /cots|include/i.test(line))).toEqual([]);
});

test("it says so when it has no answer, and helps on", async ({ page }) => {
  await page.goto("/faq");
  await openIt(page);
  await ask(page, "who won the game last night");
  await expect(last(page)).toContainText("I don't have an answer to that.");
  await ask(page, "bu site kaç para");
  await expect(last(page)).toContainText("I can only answer in English.");
  await last(page).getByRole("button", { name: "See all questions" }).click();
  await panel(page).locator("summary", { hasText: "Plans and money" }).click();
  await panel(page).getByRole("button", { name: "Can I get just one report?" }).click();
  await expect(last(page).getByRole("link", { name: "Ask for a report" })).toBeVisible();
});

test("the conversation goes along to the next page, and can be cleared", async ({ page }) => {
  await page.goto("/about");
  await openIt(page);
  await ask(page, "is it free?");
  await last(page).getByRole("link", { name: "See the plans" }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  await openIt(page);
  await expect(last(page)).toContainText("is it free?");
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.locator(".ask-turn")).toHaveCount(0);
  await page.reload();
  await openIt(page);
  await expect(page.locator(".ask-turn")).toHaveCount(0);
});

test("the keyboard opens it, Escape closes it and comes back to where it was", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a keyboard");
  await page.goto("/pricing");
  await expect(corner(page)).toHaveAttribute("data-shown", "true");
  await corner(page).focus();
  await page.keyboard.press("Enter");
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(corner(page)).toBeFocused();
});

test("the walk goes through all chapters and hands over to the dashboard's guide", async ({ page }) => {
  await page.goto("/about");
  await openIt(page);
  await page.getByRole("link", { name: "Show me around" }).click();
  const card = page.getByRole("region", { name: "Guided walk" });
  await expect(card).toContainText(`Step 1 of ${CHAPTER_IDS.length}`, { timeout: 15_000 });
  await expect(page).toHaveURL(/\/$/);
  for (let step = 2; step <= CHAPTER_IDS.length; step++) {
    await card.getByRole("button", { name: "Next" }).click();
    await expect(card).toContainText(`Step ${step} of ${CHAPTER_IDS.length}`);
  }
  await expect(page.locator("#pricing-title")).toBeInViewport({ timeout: 15_000 });
  await card.getByRole("button", { name: "Back" }).click();
  await expect(card).toContainText(`Step ${CHAPTER_IDS.length - 1} of ${CHAPTER_IDS.length}`);
  await card.getByRole("button", { name: "Next" }).click();
  await card.getByRole("link", { name: "Open the dashboard" }).click();
  await expect(page).toHaveURL(/\/demo-dashboard-max/);
  await expect(page.getByRole("dialog", { name: "Find your way" })).toBeVisible({ timeout: 20_000 });
});

test("in the dashboard an answer opens the page it names, in the dashboard that is open", async ({ page }) => {
  await page.goto("/demo-dashboard-pro");
  await openIt(page);
  await ask(page, "how do i enter my own numbers");
  await last(page).getByRole("link", { name: "Enter my numbers" }).click();
  await expect(page).toHaveURL(/\/demo-dashboard-pro\?view=financial$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/investment/i);
  // Pro has no page for this one: the Max sample does.
  await openIt(page);
  await ask(page, "what happens if interest rates go up");
  await expect(last(page).getByRole("link", { name: "Open Mortgage rate changes" })).toHaveAttribute("href", "/demo-dashboard-max?view=micro_market");
});

test("the button in the corner never lies over anything to press", async ({ page }) => {
  for (const path of ["/", "/pricing", "/faq"]) {
    await page.goto(path);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    // Up the page, where it shows itself.
    for (let y = height; y >= 0; y -= 450) {
      await scrollToY(page, y, 520);
      const under = () => corner(page).evaluate((el) => {
        if (getComputedStyle(el).visibility === "hidden") return null;
        const box = el.getBoundingClientRect();
        const found = document.elementsFromPoint(box.x + box.width / 2, box.y + box.height / 2).find((other) => !other.closest(".ask"));
        return found?.closest("a[href], button, input, select, textarea, summary, .cover-card")?.outerHTML.slice(0, 120) ?? null;
      });
      // At rest: a slow computer may take a moment to notice.
      await expect.poll(under, { message: `${path} at ${y}`, timeout: 4000 }).toBeNull();
    }
  }
});

for (const path of ["/", "/demo-dashboard-max"]) {
  test(`it can be used by everyone on ${path}`, async ({ page }) => {
    await page.goto(path);
    await openIt(page);
    await ask(page, "where do i find my numbers");
    await page.waitForTimeout(400);
    const open = await new AxeBuilder({ page }).include(".ask-panel").analyze();
    expect(open.violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "nothing wider than the screen").toBeLessThanOrEqual(0);
    const small = await page.locator(".ask-panel :is(a, button, input, summary)").evaluateAll((all) => all.filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.outerHTML.slice(0, 90)));
    expect(small, "large enough for a finger").toEqual([]);
    await page.getByRole("button", { name: "All questions" }).click();
    const list = await new AxeBuilder({ page }).include(".ask-panel").analyze();
    expect(list.violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
  });
}

test("on a small and on a low screen the whole window can be reached", async ({ page }) => {
  for (const [width, height] of [[320, 568], [844, 390], [1024, 768]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/pricing");
    await openIt(page);
    await page.waitForTimeout(400); // it rises into its place
    const box = (await panel(page).boundingBox())!;
    expect(box.x, `${width}`).toBeGreaterThanOrEqual(0);
    expect(box.y, `${width}`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(Math.round(box.y + box.height)).toBeLessThanOrEqual(height);
    await expect(field(page)).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByRole("button", { name: "Close", exact: true })).toBeInViewport({ ratio: 0.99 });
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the link under the questions leads to the FAQ, and there is no dead button", async ({ page }) => {
    await page.goto("/");
    await expect(corner(page)).toHaveCount(0);
    await expect(page.locator("#faq").getByRole("link", { name: "Ask a question" })).toHaveAttribute("href", "/faq");
  });
});
