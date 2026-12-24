import { expect, test, type Page } from "@playwright/test";

/**
 * A link that glides away between press and release still gets its press
 * (components/PressKeeper.tsx). The slip is made by hand here, so that it
 * happens every time.
 */

/** Presses the link, moves something, releases, and says how often the link was clicked. */
async function pressWhile(page: Page, between: (page: Page, at: { x: number; y: number }) => Promise<void>) {
  await page.goto("/about", { waitUntil: "load" });
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = "#pressed";
    link.id = "slipping";
    link.textContent = "A link that slips";
    link.style.cssText = "position:fixed;left:40px;top:300px;width:200px;height:48px;z-index:2147483647;background:#fff;color:#000";
    const seen = window as unknown as { clicks: number };
    seen.clicks = 0;
    link.addEventListener("click", () => { seen.clicks += 1; });
    document.body.append(link);
  });
  const at = { x: 140, y: 324 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await between(page, at);
  await page.mouse.up();
  await page.waitForTimeout(150);
  return page.evaluate(() => (window as unknown as { clicks: number }).clicks);
}

const slip = (page: Page) => page.evaluate(() => { document.getElementById("slipping")!.style.translate = "0 -70px"; });

test("a link that glides away under the press is still followed, once", async ({ page }) => {
  expect(await pressWhile(page, slip)).toBe(1);
  await expect(page).toHaveURL(/#pressed$/);
});

test("one that moves but stays under the pointer is followed once", async ({ page }) => {
  expect(await pressWhile(page, (p) => p.evaluate(() => { document.getElementById("slipping")!.style.translate = "0 -10px"; }))).toBe(1);
});

test("a visitor who moves away before letting go has not pressed", async ({ page }) => {
  expect(await pressWhile(page, (p, { x, y }) => p.mouse.move(x, y + 90))).toBe(0);
  await expect(page).not.toHaveURL(/#pressed$/);
});
