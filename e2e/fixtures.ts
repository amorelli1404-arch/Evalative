import { test as base, expect, type Page, type TestInfo } from "@playwright/test";

/**
 * Shared fixtures for the browser tests.
 *
 * - Every browser context aborts requests to Clerk hosts (any non-local host
 *   whose name contains "clerk"): local builds carry a dummy publishable key.
 * - Helpers for scrolling and project checks.
 */

const CLERK_HOST = /^https?:\/\/(?!localhost[:/]|127\.0\.0\.1[:/])[^/]*clerk[^/]*\//i;

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(CLERK_HOST, (route) => route.abort());
    await use(context);
  },
});

export { expect };

export const isMobileProject = (info: TestInfo) => info.project.name.endsWith("-mobile");
export const isWebkit = (info: TestInfo) => info.project.name.startsWith("webkit");

/** Scroll the window to an absolute y and give scroll-linked code a moment. */
export async function scrollToY(page: Page, y: number, settle = 120) {
  await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" as ScrollBehavior }), y);
  await page.waitForTimeout(settle);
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
