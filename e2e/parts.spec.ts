import type { Page } from "@playwright/test";
import { expect, isMobileProject, scrollElementToTop, scrollToY, test } from "./fixtures";
import { dashboardHref } from "../components/marketing/dashboard/links";
import { DASHBOARD_VIEWS } from "../components/marketing/dashboard/views";
import { SEE_SAMPLE } from "../lib/plan";

// The parts one can press: the steps of "How it works", the pages of the dashboard and the questions.

test("dashboard: each tab shows its own page of the dashboard, also after quick presses, and opens that page", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#board-panel", 200, 1200);
  const tabs = page.locator("#dashboard").getByRole("tab");
  await expect(tabs).toHaveCount(DASHBOARD_VIEWS.length);
  for (const i of [2, 1, 0, 1]) await tabs.nth(i).click();
  const open = page.locator("#board-panel .board-page:visible");
  for (const [i, view] of DASHBOARD_VIEWS.entries()) {
    await tabs.nth(i).click();
    await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
    await expect(open).toHaveCount(1);
    await expect(open.locator("h3")).toHaveText(view.title);
    await expect(open).toContainText(view.text);
    const picture = open.locator("img");
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0 && el.currentSrc)).toContain(`/pictures/${view.id}-`);
    await expect(open.locator("a")).toHaveAttribute("href", dashboardHref(view.id));
    await expect(page.locator("#dashboard").getByRole("link", { name: SEE_SAMPLE.label })).toHaveAttribute("href", dashboardHref(view.id));
  }
  await page.locator("#dashboard").getByRole("link", { name: SEE_SAMPLE.label }).click();
  await expect(page).toHaveURL(/\/sample-dashboard\?view=presentation/);
});

test("how it works: the scene holds still, turns with the scroll and with a press", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  if (isMobileProject(info)) {
    await expect(page.locator(".method-steps button")).toHaveCount(0);
    await scrollElementToTop(page, "#how-it-works", 0, 600);
    const steps = page.locator(".method-steps > li");
    await expect(steps).toHaveCount(3);
    // The numbers of the first two steps are a press away, the value range is there at once.
    for (const i of [0, 1]) {
      const sheet = steps.nth(i).locator(".method-sheet").locator("visible=true");
      await expect(steps.nth(i).locator(".method-step__text")).toBeVisible();
      await expect(sheet).toHaveCount(0);
      await steps.nth(i).getByText("See the sample numbers").click();
      await expect(sheet).toHaveCount(1);
      await expect(sheet).toContainText("Sample data");
    }
    await expect(steps.nth(2).locator(".method-sheet")).toBeVisible();
    await expect(steps.nth(2).locator("summary")).toHaveCount(0);
    return;
  }
  const { top, vh } = await page.locator("#how-it-works").evaluate((el) => ({ top: el.getBoundingClientRect().top + scrollY, vh: innerHeight }));
  const now = page.locator(".method-steps [aria-current=step]");
  for (const [at, step] of [[0.12, "Enter the sales nearby."], [0.5, "Adjust for the differences."], [0.88, "Set the price with your client."]] as const) {
    await scrollToY(page, top + vh * at, 700);
    await expect(now).toContainText(step);
  }
  await page.locator(".method-steps button").first().click();
  await expect(now).toContainText("Enter the sales nearby.");
});

test("questions: one opens, turns round while it moves, and closes for good", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const question = page.locator("#faq details").nth(2);
  await question.scrollIntoViewIfNeeded();
  const summary = question.locator("summary");
  await summary.click();
  await expect(question).toHaveAttribute("open", "");
  await page.waitForTimeout(90);
  await summary.click(); // still opening
  await expect(question).not.toHaveAttribute("open", "", { timeout: 3000 });
  await expect(question).not.toHaveAttribute("data-closing", /.*/);
});

test("the footer carries the logo, on the homepage's photo and on an ordinary page", async ({ page }) => {
  for (const path of ["/", "/about"]) {
    await page.goto(path, { waitUntil: "load" });
    await expect(page.locator("[data-footer-logo]")).toBeVisible();
  }
});

/** Every height the chapters have had, from the first frame until the scripts have settled. */
async function heightsWhileLoading(page: Page) {
  // A press during that time would otherwise land beside its button.
  await page.addInitScript(() => {
    const seen: string[] = ((window as unknown as { __heights: string[] }).__heights = []);
    const look = () => {
      const now = Array.from(document.querySelectorAll<HTMLElement>("main section[id], .cover-act"))
        .map((el) => `${el.id || el.classList[0]} ${Math.round(el.offsetHeight / 4)}`)
        .join(", ");
      if (now && seen[seen.length - 1] !== now) seen.push(now);
      requestAnimationFrame(look);
    };
    // A typeface that is ready is put on the page a frame or two later.
    const afterFrames = (count: number) => { if (count === 0) look(); else requestAnimationFrame(() => afterFrames(count - 1)); };
    document.addEventListener("DOMContentLoaded", () => document.fonts.ready.then(() => afterFrames(3)));
  });
  await page.goto("/", { waitUntil: "load" });
  // React has taken the page over, then everything that comes late.
  await page.waitForFunction(() => Object.keys(document.querySelector("#top .cover-button") ?? {}).some((key) => key.startsWith("__reactProps")));
  // On a busy computer the first look can come late.
  await page.waitForFunction(() => (window as unknown as { __heights: string[] }).__heights.length > 0);
  await page.waitForTimeout(800);
  const heights = await page.evaluate(() => (window as unknown as { __heights: string[] }).__heights);
  return heights;
}

test("nothing on the page changes its height while the scripts arrive", async ({ page }) => {
  expect(await heightsWhileLoading(page)).toHaveLength(1);
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("nothing changes its height while the scripts arrive", async ({ page }) => {
    expect(await heightsWhileLoading(page)).toHaveLength(1);
  });
});
