import { PLAN_PRICE } from "../lib/plan";
import { expect, isMobileProject, test } from "./fixtures";

// Small things that broke once: the skip link, where links stop, the phone menu, the tabs of the dashboard and print.

test("the skip link shows for the keyboard only, not after a click on a page link", async ({ page }, info) => {
  await page.goto("/pricing", { waitUntil: "load" });
  if (isMobileProject(info)) await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator(isMobileProject(info) ? "#mobile-menu" : "[data-site-header]").getByRole("link", { name: "About", exact: true }).click();
  await expect(page).toHaveURL(/\/about$/);
  const skip = page.getByRole("link", { name: "Skip to content" });
  const wide = () => skip.evaluate((el) => el.getBoundingClientRect().width);
  await expect(page.locator("h1").first()).toBeVisible();
  await expect.poll(wide).toBe(1);
  if (isMobileProject(info)) return;
  await page.reload({ waitUntil: "load" });
  await skip.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  if (await skip.evaluate((el) => el === document.activeElement)) await expect.poll(wide).toBeGreaterThan(80);
});

test("links to a chapter stop with its name below the header", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  for (const id of ["pricing", "how-it-works"]) {
    await page.locator(`[data-site-header] a[href="/#${id}"], footer a[href="/#${id}"]`).first().evaluate((el: HTMLElement) => el.click());
    await expect.poll(() => page.locator(`#${id}`).evaluate((el) => Math.abs(el.getBoundingClientRect().top)), { timeout: 15_000 }).toBeLessThan(3);
    const clear = await page.evaluate((id) => document.getElementById(`${id}-title`)!.getBoundingClientRect().top - document.querySelector(".header-pill")!.getBoundingClientRect().bottom, id);
    expect(clear, id).toBeGreaterThanOrEqual(0);
  }
});

test("the phone menu closes on a press elsewhere and when the keyboard leaves it", async ({ page }, info) => {
  test.skip(!isMobileProject(info), "phones only");
  await page.goto("/pricing", { waitUntil: "load" });
  const menu = page.locator("#mobile-menu");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(menu).toBeVisible();
  await page.locator("main").dispatchEvent("pointerdown", { bubbles: true });
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(menu).toBeVisible();
  await page.locator("main a[href]").first().focus();
  await expect(menu).toBeHidden();
  // The account window of Clerk hangs on the body, but belongs to the avatar in the menu.
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(menu).toBeVisible();
  await page.evaluate(() => {
    const layer = document.createElement("div");
    layer.setAttribute("data-floating-ui-portal", "");
    layer.innerHTML = '<button type="button" id="sign-out">Sign out</button>';
    document.body.append(layer);
  });
  await page.locator("#sign-out").dispatchEvent("pointerdown", { bubbles: true });
  await page.locator("#sign-out").focus();
  await page.waitForTimeout(400);
  await expect(menu).toBeVisible();
});

test("the dashboard's three tabs stand side by side on the smallest phones", async ({ page }, info) => {
  test.skip(!isMobileProject(info), "phones only");
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 660 });
    await page.goto("/", { waitUntil: "load" });
    const { tops, over } = await page.locator("#dashboard").evaluate((el) => {
      const sheet = el.querySelector(".board-sheet")!.getBoundingClientRect();
      const tabs = Array.from(el.querySelectorAll('[role="tab"]'), (tab) => tab.getBoundingClientRect());
      return { tops: tabs.map((r) => Math.round(r.top)), over: Math.max(...tabs.map((r) => r.right)) - sheet.right };
    });
    expect(tops).toHaveLength(3);
    expect(new Set(tops).size, `at ${width}px`).toBe(1);
    expect(over, `at ${width}px`).toBeLessThan(0);
  }
});

test("print shows the figures and the answers themselves", async ({ page }) => {
  await page.goto("/pricing", { waitUntil: "load" });
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("main .tier__price")).toContainText(PLAN_PRICE);
  await expect(page.locator("main .tier__price")).toBeVisible();
  await page.emulateMedia({ media: null });
  await page.goto("/faq", { waitUntil: "load" });
  await page.emulateMedia({ media: "print" });
  expect(await page.locator(".faq .qa__answer").evaluateAll((all) => all.filter((el) => getComputedStyle(el).opacity !== "1").length)).toBe(0);
});

test("a damaged link to the FAQ still opens the page", async ({ page }) => {
  await page.goto("/faq#100%", { waitUntil: "load" });
  await page.waitForTimeout(600);
  await expect(page.locator("h1")).toContainText("Common questions");
});
