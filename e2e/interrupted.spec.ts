import type { Page } from "@playwright/test";
import { expect, isMobileProject, scrollThrough, scrollToY, test } from "./fixtures";

// People don't wait: they press while the page still glides or loads, scroll on, turn the tablet, resize the window.

const ready = (page: Page) => expect(page.locator(".cover-act[data-stays]")).toBeAttached();
/** How far a chapter's edge is from the top of the window. */
const offTop = (page: Page, id: string) => page.locator(`#${id}`).evaluate((el) => Math.abs(Math.round(el.getBoundingClientRect().top)));

test("a press while the wheel still glides takes one there", async ({ page }, info) => {
  test.skip(isMobileProject(info), "the glide is for the wheel");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await ready(page);
  await page.waitForLoadState("load");
  await page.waitForTimeout(500); // the smoothing is there
  await page.mouse.move(700, 450);
  // A turn of the wheel, and the press 250ms later, before the glide has run out.
  for (const [name, id] of [["How it works", "how-it-works"], ["Pricing", "pricing"]]) {
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(250);
    await page.locator(".header-nav").getByRole("link", { name, exact: true }).evaluate((el: HTMLElement) => el.click());
    await expect.poll(() => offTop(page, id), { timeout: 6000 }).toBeLessThan(3);
  }
});

test("while the wheel still glides, End goes to the end and a new page opens at its top", async ({ page }, info) => {
  test.skip(isMobileProject(info), "the glide is for the wheel");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/faq", { waitUntil: "load" });
  await page.waitForTimeout(800);
  await page.mouse.move(700, 450);
  const y = () => page.evaluate(() => Math.round(scrollY));
  const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(200);
  await page.keyboard.press("End");
  await expect.poll(async () => end - (await y())).toBeLessThan(5);

  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(200);
  await page.locator('footer a[href="/terms"]').evaluate((el: HTMLElement) => el.click());
  await expect(page).toHaveURL(/\/terms$/);
  await page.waitForTimeout(700);
  expect(await y()).toBe(0);

  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(200);
  await page.goBack();
  await expect(page).toHaveURL(/\/faq$/);
  await expect.poll(y).toBeGreaterThan(end - 700); // where the link was pressed
});

test("a press before the page has loaded still arrives at its chapter", async ({ page }) => {
  let release = () => undefined as void;
  const held = new Promise<void>((go) => (release = go));
  let holding = 0;
  await page.route(/\/_next\/image/, async (route) => {
    if (holding++ === 0) await held; // one photo holds the load event back
    await route.continue().catch(() => undefined);
  });
  await page.goto("/", { waitUntil: "commit" });
  await ready(page);
  await page.locator('#site-links a[href="/#how-it-works"]').evaluate((el: HTMLElement) => el.click());
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => document.readyState)).not.toBe("complete");
  release();
  await expect.poll(() => offTop(page, "how-it-works"), { timeout: 12_000 }).toBeLessThan(40);
});

test("after a resize the name on the cover moves as it does in a fresh window", async ({ page }, info) => {
  test.skip(isMobileProject(info), "it travels to the logo in wide windows");
  const word = async () => {
    await expect(async () => {
      await scrollToY(page, 520, 500);
      expect(await page.evaluate(() => scrollY)).toBe(520); // a page that still loads goes back to its top
    }).toPass();
    const box = await page.locator(".cover-word").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.left, r.top, r.width].map(Math.round);
    });
    await scrollToY(page, 0);
    return box;
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await ready(page);
  const fresh = await word();
  expect(fresh[2]).toBeLessThan(900); // on its way to the logo

  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto("/?narrow");
  await page.waitForLoadState("load");
  await ready(page);
  const narrow = await word();
  expect(narrow[2]).toBeGreaterThan(600); // here it only fades
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(async () => {
    (await word()).forEach((n, i) => expect(Math.abs(n - fresh[i])).toBeLessThan(6));
  }).toPass({ timeout: 8000 });
  await scrollToY(page, 260, 400); // halfway to the logo: nothing of it may stay
  await page.setViewportSize({ width: 800, height: 900 });
  await expect(async () => {
    (await word()).forEach((n, i) => expect(Math.abs(n - narrow[i])).toBeLessThan(6));
  }).toPass({ timeout: 8000 });
});

for (const path of ["/", "/about", "/pricing"]) {
  test(`scrolling through ${path} does not fetch the dashboards`, async ({ page }) => {
    const fetched: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/sample-dashboard")) fetched.push(request.url());
    });
    await page.goto(path, { waitUntil: "load" });
    await scrollThrough(page, 500, 60);
    await page.waitForTimeout(400);
    await expect(page.locator('a[href^="/sample-dashboard"]').first()).toBeAttached();
    expect(fetched).toEqual([]);
  });
}
