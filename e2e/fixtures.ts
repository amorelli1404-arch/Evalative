import { test as base, expect, type Page, type TestInfo } from "@playwright/test";

/**
 * Shared fixtures for the homepage e2e suite.
 *
 * - Every browser context aborts requests to Clerk hosts (any non-local host
 *   whose name contains "clerk"): local builds carry a dummy publishable key.
 * - Helpers for the chapter ids, scrolling and project checks.
 */

export const CHAPTER_IDS = ["independence", "pricing", "decisions", "dashboard", "flight", "how-it-works", "faq"] as const;

const CLERK_HOST = /^https?:\/\/(?!localhost[:/]|127\.0\.0\.1[:/])[^/]*clerk[^/]*\//i;

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(CLERK_HOST, (route) => route.abort());
    await use(context);
  },
});

export { expect };

/** On a decision's page the form waits behind one button, under the key figures. With both seller answers side by side, the ones they share have a button of their own. */
export async function openFigures(page: Page, label = "Edit figures"): Promise<void> {
  await page.locator("#workspace-content").locator("summary:visible", { hasText: label }).first().click();
  // The form takes the focus once it has been drawn, a frame after the press.
  await page.evaluate(() => new Promise<void>((drawn) => requestAnimationFrame(() => requestAnimationFrame(() => drawn()))));
}

export const isMobileProject = (info: TestInfo) => info.project.name.endsWith("-mobile");
export const isWebkit = (info: TestInfo) => info.project.name.startsWith("webkit");

/** Scroll the window to an absolute y and give scroll-linked code a moment. */
export async function scrollToY(page: Page, y: number, settle = 120) {
  await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" as ScrollBehavior }), y);
  await page.waitForTimeout(settle);
}

/** Scroll from the top to the bottom in `step` px increments (triggers every once-only reveal). */
export async function scrollThrough(page: Page, step = 400, settle = 80) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += step) await scrollToY(page, y, settle);
  await scrollToY(page, height, 600);
}

/** Absolute top (document y) of the first element matching `selector`. */
export async function docTop(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
}

/** Scroll so that the element's top sits `offset` px below the viewport top. */
export async function scrollElementToTop(page: Page, selector: string, offset = 0, settle = 400) {
  const top = await docTop(page, selector);
  await scrollToY(page, Math.max(0, top - offset), settle);
}

/** Scroll so that the middle line of the viewport falls `into` px inside the element. */
export async function scrollIntoChapter(page: Page, id: string, into = 200, settle = 500) {
  const top = await docTop(page, `#${id}`);
  const vh = await page.evaluate(() => window.innerHeight);
  await scrollToY(page, Math.max(0, top + into - vh / 2), settle);
}
