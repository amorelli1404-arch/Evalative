import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { BOOK_DEMO, PLAN_LINE, SEE_SAMPLE } from "../lib/plan";
import { logInAs } from "./account";
import { CHAPTER_IDS, expect, isMobileProject, scrollToY, test } from "./fixtures";

// The assistant: ready answers to the questions people ask, and a walk through the homepage.
// Nothing that is typed may leave the browser, and its button may not lie over anything to press.

const panel = (page: Page) => page.getByRole("dialog", { name: "Ask a question" });
const field = (page: Page) => page.getByRole("textbox", { name: "Your question" });
const corner = (page: Page) => page.locator(".ask-button");

/** Opens it with whatever the page offers: the link on the cover or the corner's button. */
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
  await expect(last(page)).toContainText(PLAN_LINE);
  await expect(last(page)).toContainText("What does it cost?");
  await expect(last(page).getByRole("link", { name: "See the plan" })).toHaveAttribute("href", "/pricing");
  await panel(page).getByRole("button", { name: "What does the plan include?" }).click();
  await expect(page.locator(".ask-turn")).toHaveCount(2);
  await page.waitForTimeout(500);
  expect(sent.filter((line) => /cots|include/i.test(line))).toEqual([]);
});

test("pressed twice while the window is still on its way, it opens and stays, and closes with the next press", async ({ page }) => {
  let isSlow = false;
  await page.route("**/_next/static/**", async (route) => {
    if (isSlow) await new Promise((done) => setTimeout(done, 700));
    await route.continue();
  });
  await page.goto("/", { waitUntil: "load" });
  const way = corner(page);
  await expect(way).toBeAttached();
  isSlow = true;
  await way.dispatchEvent("click");
  await page.waitForTimeout(150);
  await way.dispatchEvent("click");
  await expect(panel(page)).toBeVisible();
  await field(page).fill("pric");
  await page.waitForTimeout(900);
  await expect(field(page)).toHaveValue("pric");
  await way.dispatchEvent("click");
  await expect(panel(page)).toHaveCount(0);
});

test("it says so when it has no answer, and helps on", async ({ page }) => {
  await page.goto("/faq");
  await openIt(page);
  await ask(page, "who won the game last night");
  await expect(last(page)).toContainText("I don't have an answer to that.");
  await ask(page, "bu site kaç para");
  await expect(last(page)).toContainText("I can only answer in English.");
  await last(page).getByRole("button", { name: "See all questions" }).click();
  await panel(page).locator("summary", { hasText: "Plan and demo" }).click();
  await panel(page).getByRole("button", { name: "How do we start?" }).click();
  await expect(last(page).getByRole("link", { name: BOOK_DEMO.label })).toHaveAttribute("href", BOOK_DEMO.href);
});

test("the conversation goes along to the next page, and can be cleared", async ({ page }) => {
  await page.goto("/about");
  await openIt(page);
  await ask(page, "is it free?");
  await last(page).getByRole("link", { name: "See the plan" }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  await openIt(page);
  await expect(last(page)).toContainText("is it free?");
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.locator(".ask-turn")).toHaveCount(0);
  await page.reload();
  await openIt(page);
  await expect(page.locator(".ask-turn")).toHaveCount(0);
});

test("the keyboard opens it, Escape closes it and comes back to where it was, and it stays off the dashboard", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a keyboard");
  await page.goto("/pricing");
  await expect(corner(page)).toHaveAttribute("data-shown", "true");
  await corner(page).focus();
  await page.keyboard.press("Enter");
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(corner(page)).toBeFocused();
  // And so does its close button.
  await page.keyboard.press("Enter");
  await panel(page).getByRole("button", { name: "Close", exact: true }).click();
  await expect(corner(page)).toBeFocused();
  // Left open, it does not come along to lie over the dashboard.
  await page.goto("/faq");
  await openIt(page);
  await page.locator("main").getByRole("link", { name: SEE_SAMPLE.label }).last().press("Enter");
  await expect(page).toHaveURL(/\/sample-dashboard/);
  await expect(page.locator("#workspace-content")).toBeVisible({ timeout: 20_000 });
  await expect(panel(page)).toHaveCount(0);
});

test("the walk goes through every chapter and hands over to the sample dashboard", async ({ page, context }) => {
  // The dashboard's first page waits to hear whether somebody is logged in.
  await logInAs(context, { name: null });
  const steps = CHAPTER_IDS.length;
  await page.goto("/about");
  await openIt(page);
  await page.getByRole("link", { name: "Show me around" }).click();
  const card = page.getByRole("region", { name: "Guided walk" });
  await expect(card).toContainText(`Step 1 of ${steps}`, { timeout: 15_000 });
  await expect(page).toHaveURL(/\/$/);
  for (let step = 2; step <= steps; step++) {
    await card.getByRole("button", { name: "Next" }).click();
    await expect(card).toContainText(`Step ${step} of ${steps}`);
  }
  await expect(page.locator("#faq")).toBeInViewport({ timeout: 15_000 });
  await card.getByRole("button", { name: "Back" }).click();
  await expect(card).toContainText(`Step ${steps - 1} of ${steps}`);
  await card.getByRole("button", { name: "Next" }).click();
  await card.getByRole("link", { name: SEE_SAMPLE.label }).click();
  await expect(page).toHaveURL(/\/sample-dashboard/);
  await expect(page.locator("#workspace-content").locator("h1, h2").locator("visible=true").first()).toBeVisible({ timeout: 20_000 });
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

for (const path of ["/", "/pricing"]) {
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
  test("the link on the cover leads to the FAQ, and there is no dead button", async ({ page }) => {
    await page.goto("/");
    await expect(corner(page)).toHaveCount(0);
    await expect(page.locator(".cover-ask")).toHaveAttribute("href", "/faq");
  });
});
