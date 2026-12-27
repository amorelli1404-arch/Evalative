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

test("links to a place in the page stop below the header", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  const clear = (id: string) =>
    page.evaluate((id) => {
      const header = document.querySelector(".header-pill")!.getBoundingClientRect().bottom;
      return Math.round(document.getElementById(id)!.getBoundingClientRect().top - header);
    }, id);
  if (!isMobileProject(info)) {
    await page.evaluate(() => window.scrollTo({ top: innerHeight * 1.6, behavior: "instant" }));
    await page.locator('footer a[href="/#demo"]').evaluate((el: HTMLElement) => el.click());
    await expect.poll(() => clear("demo"), { timeout: 15_000 }).toBeLessThan(80);
    await page.waitForTimeout(500);
    expect(await clear("demo")).toBeGreaterThanOrEqual(0);
  }
  // The status line stands under the first screen, until the first chapter slides over it.
  // The ride to the sample may still be ending: a visitor's own scroll stops it, this one has to be asked for again.
  await expect.poll(() => page.evaluate(async () => {
    const top = document.querySelector<HTMLElement>(".cover")!.offsetHeight - innerHeight + innerHeight * 0.1;
    window.scrollTo({ top, behavior: "instant" });
    await new Promise((done) => setTimeout(done, 300));
    return Math.abs(window.scrollY - top);
  })).toBeLessThan(2);
  await page.locator('.cover-status a[href="#works-today"]').click();
  await expect.poll(() => clear("works-today"), { timeout: 15_000 }).toBeLessThan(120);
  await page.waitForTimeout(500);
  expect(await clear("works-today")).toBeGreaterThanOrEqual(0);
});

test("the menu's sheet travels to the item one presses next, and Escape gives the focus back", async ({ page, isMobile }) => {
  test.skip(isMobile, "the wide header only");
  await page.goto("/about", { waitUntil: "load" });
  const nav = page.locator(".header-nav");
  const item = (id: string) => nav.locator(`[aria-controls="nav-${id}"]`);
  const box = async (id: string) => (await page.locator(`#nav-${id}`).boundingBox())!;

  await item("pricing").click();
  await expect(page.locator("#nav-pricing")).toBeVisible();
  const first = await box("pricing");
  await item("how").click();
  // It never closed in between: the next one takes over from the left.
  await expect(nav).toHaveAttribute("data-side", "left");
  await expect(item("how")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#nav-pricing")).toBeHidden();
  const second = await box("how");
  expect(second.x).toBeLessThan(first.x - 40);
  expect(second.x).toBeGreaterThanOrEqual(0);
  expect(first.x + first.width).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.keyboard.press("Escape");
  await expect(page.locator("#nav-how")).toBeHidden();
  await expect(item("how")).toBeFocused();

  // Leaving with the keyboard still closes it.
  await page.keyboard.press("Enter");
  await expect(page.locator("#nav-how")).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#nav-how")).toBeHidden();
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
    await page.goto("/about", { waitUntil: "load" });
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
  for (const price of ["$0", "$9.99", "$19.99"]) await expect(page.locator("main").getByText(price, { exact: true }).first()).toBeVisible();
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
