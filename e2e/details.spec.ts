import { expect, isMobileProject, scrollElementToTop, test } from "./fixtures";

// Small things that broke once: the skip link, where links stop, the phone menu, the report, paper and print.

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
  await page.locator('.cover-status a[href="#works-today"]').click();
  await expect.poll(() => clear("works-today"), { timeout: 15_000 }).toBeLessThan(120);
  await page.waitForTimeout(500);
  expect(await clear("works-today")).toBeGreaterThanOrEqual(0);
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
  await page.getByRole("button", { name: "Open the full sample report" }).click();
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

test("the plan cards keep their paper on /pricing and after it", async ({ page }) => {
  const papers = () => page.locator(".deed").evaluateAll((all) => all.map((el) => getComputedStyle(el).backgroundImage.includes("gradient")));
  await page.goto("/pricing", { waitUntil: "load" });
  expect(await papers()).toEqual([true, true, true]);
  await page.locator('[data-site-header] a[href="/"]').first().click();
  await expect(page.locator("#top")).toBeVisible();
  expect(await papers()).toEqual([true, true, true]);
});

test("print shows the figures and the answers themselves", async ({ page }) => {
  await page.goto("/pricing", { waitUntil: "load" });
  await page.emulateMedia({ media: "print" });
  const printed = await page.locator(".deed .drums").evaluateAll((all) =>
    all.map((el) => [getComputedStyle(el.querySelector(".drums__frame")!).display, getComputedStyle(el, "::after").content]),
  );
  expect(printed.map(([frame]) => frame)).toEqual(["none", "none", "none"]);
  expect(printed.map(([, figure]) => figure.replace(/"/g, "")).join(" ")).toBe("$0 $9.99 $19.99");
  await page.emulateMedia({ media: null });
  await page.goto("/faq", { waitUntil: "load" });
  await page.emulateMedia({ media: "print" });
  expect(await page.locator(".faq .drawer__answer").evaluateAll((all) => all.filter((el) => getComputedStyle(el).opacity !== "1").length)).toBe(0);
});

test("a damaged link to the FAQ still opens the page", async ({ page }) => {
  await page.goto("/faq#100%", { waitUntil: "load" });
  await page.waitForTimeout(600);
  await expect(page.locator("h1")).toContainText("Frequently");
});

test("the dash of thin data stays inside its frame", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#verdict-panel", 140);
  await page.locator("#verdict-tab-thin_data").dispatchEvent("click");
  const dash = page.locator("#verdict-panel .drums__none");
  await expect(dash).toHaveCount(1);
  const out = () =>
    dash.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const ink = range.getBoundingClientRect(), frame = el.closest(".drums__frame")!.getBoundingClientRect();
      return ink.width > 0 && ink.left >= frame.left && ink.right <= frame.right;
    });
  await expect.poll(out).toBe(true);
});

test("a graphics driver that refuses the shaders gets the still pictures", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "needs WebGL2 in the test browser");
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype, ask = proto.getProgramParameter;
    proto.getProgramParameter = function (program, what) {
      return what === this.LINK_STATUS ? false : ask.call(this, program, what);
    };
  });
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("html")).toHaveClass(/voxels-off/, { timeout: 15_000 });
});

/** Every picture of the storm takes a fifth of a second. */
const slowPictures = () => {
  const proto = WebGL2RenderingContext.prototype;
  const clear = proto.clear;
  proto.clear = function (mask) {
    const until = performance.now() + 200;
    while (performance.now() < until);
    clear.call(this, mask);
  };
};

test("a tab in the background is not taken for a slow computer", async ({ page, browserName }, info) => {
  test.skip(browserName !== "chromium" || isMobileProject(info), "needs WebGL2 in the test browser");
  await page.addInitScript(slowPictures); // Firefox goes on drawing a hidden tab, ever more slowly
  await page.addInitScript(() => Object.defineProperty(Document.prototype, "hidden", { get: () => true }));
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("html")).toHaveClass(/voxels-on/, { timeout: 15_000 });
  await page.waitForTimeout(6000);
  await expect(page.locator("html")).toHaveClass(/voxels-on/);
});

test("a slow computer gets the still pictures within seconds, and keeps them on the next page", async ({ page, browserName }, info) => {
  test.skip(browserName !== "chromium" || isMobileProject(info), "needs WebGL2 in the test browser");
  await page.addInitScript(slowPictures);
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("html")).toHaveClass(/voxels-on/, { timeout: 15_000 });
  await expect(page.locator("html")).toHaveClass(/voxels-off/, { timeout: 12_000 });
  await page.locator('[data-site-header] a[href="/about"]').first().click();
  await expect(page).toHaveURL(/\/about$/);
  await page.waitForTimeout(1500);
  await expect(page.locator("html")).toHaveClass(/voxels-off/);
  await expect(page.locator("html")).not.toHaveClass(/voxels-on/);
});

test("a decision card that is pulled out covers no words, above it or beside it", async ({ page }, info) => {
  test.skip(isMobileProject(info), "needs a mouse");
  await page.goto("/", { waitUntil: "load" });
  for (const width of [1024, 1100, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await scrollElementToTop(page, ".deck__table", 90, 700);
    const cards = page.locator(".deck a.dcard");
    for (let i = 0; i < (await cards.count()); i++) {
      const box = (await cards.nth(i).boundingBox())!;
      await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.7, { steps: 3 });
      await page.waitForTimeout(600);
      const covered = await page.evaluate((i) => {
        // The sheet does not take the pointer (only the place it lies on does): for this look it does.
        const style = document.createElement("style");
        style.textContent = ".dcard, .dcard * { pointer-events: auto !important }";
        document.head.append(style);
        const face = document.querySelectorAll(".deck__table > li")[i].querySelector(".dcard__face")!;
        const bad: string[] = [];
        const walk = document.createTreeWalker(document.getElementById("decisions")!, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (!n.textContent?.trim() || face.contains(n) || n.parentElement!.closest(".sr-only, noscript")) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const r of Array.from(range.getClientRects())) {
            for (let x = r.left + 1; x < r.right; x += 8) {
              if (face.contains(document.elementFromPoint(x, r.top + r.height / 2))) {
                bad.push(n.textContent.trim().slice(0, 40));
                break;
              }
            }
          }
        }
        style.remove();
        return bad;
      }, i);
      expect(covered, `card ${i + 1} at ${width}px`).toEqual([]);
    }
  }
});
