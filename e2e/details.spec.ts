import { expect, isMobileProject, scrollElementToTop, test } from "./fixtures";

// Small things that broke once: the skip link, where links stop, the phone menu, the report and print.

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
    await page.locator("[data-site-header] .header-cta").click();
    await expect.poll(() => clear("demo"), { timeout: 15_000 }).toBeLessThan(80);
    await page.waitForTimeout(500);
    expect(await clear("demo")).toBeGreaterThanOrEqual(0);
  }
  // The status line stands under the first screen, until the first chapter slides over it.
  await page.evaluate(() => window.scrollTo({ top: document.querySelector<HTMLElement>(".cover")!.offsetHeight - innerHeight + innerHeight * 0.1, behavior: "instant" }));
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

  await item("tours").click();
  await expect(page.locator("#nav-tours")).toBeVisible();
  const first = await box("tours");
  await item("pricing").click();
  // It never closed in between: the next one takes over from the right.
  await expect(nav).toHaveAttribute("data-side", "right");
  await expect(item("pricing")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#nav-tours")).toBeHidden();
  const second = await box("pricing");
  expect(second.x).toBeGreaterThan(first.x + 40);
  expect(second.x + second.width).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.keyboard.press("Escape");
  await expect(page.locator("#nav-pricing")).toBeHidden();
  await expect(item("pricing")).toBeFocused();

  // Leaving with the keyboard still closes it.
  await page.keyboard.press("Enter");
  await expect(page.locator("#nav-pricing")).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#nav-pricing")).toBeHidden();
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

test("the help line of the 3D demo never lies under the listing card", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a mouse and a keyboard");
  await page.goto("/tours", { waitUntil: "domcontentloaded" });
  for (const width of [1024, 1100, 1280, 1366, 1440, 1519, 1520, 1600, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const free = await page.evaluate(() => {
      document.body.classList.add("manual");
      document.getElementById("intro")?.classList.add("off");
      const help = document.getElementById("help")!.getBoundingClientRect();
      const at = (id: string) => document.getElementById(id)!.getBoundingClientRect();
      const over = (r: DOMRect) => help.left < r.right + 8 && r.left < help.right + 8 && help.top < r.bottom + 8 && r.top < help.bottom + 8;
      return help.width > 200 && help.left >= 0 && help.right <= innerWidth && ["card", "total", "top", "credit"].every((id) => !over(at(id)));
    });
    expect(free, `at ${width}px`).toBe(true);
  }
});

test("the sample report: whole tabs in a short window, and the page behind it stands still", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cover-act")).toHaveAttribute("data-stays", ""); // the scripts run
  const button = page.getByRole("button", { name: "Open the full sample report" });
  await button.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200); // the sheet rises into place: jumping there, one would press while it moves
  await button.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  if (!isMobileProject(info)) {
    const y = await page.evaluate(() => scrollY);
    await page.mouse.move(20, 400);
    for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => scrollY)).toBe(y);
  }
  for (const [width, height] of [[360, 640], [390, 664]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.locator(".report-tabs").evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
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
  await expect(page.locator("h1")).toContainText("Frequently");
});
