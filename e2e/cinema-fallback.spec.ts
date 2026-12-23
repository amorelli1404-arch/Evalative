import { docTop, expect, scrollToY, test } from "./fixtures";

// T7: Save-Data -> static, failed video -> stills, no JS -> static 3-up.
test("Save-Data gives the static 3-up and no video request", async ({ page }) => {
  const mp4: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/media/tour/")) mp4.push(r.url());
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { configurable: true, get: () => ({ saveData: true, effectiveType: "4g" }) });
  });
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cinema-track")).toHaveAttribute("data-mode", "static");
  await page.locator("#tours").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await expect(page.locator(".cinema-static figure")).toHaveCount(3);
  expect(mp4.filter((u) => u.endsWith(".mp4"))).toEqual([]);
});

test("a failed video falls back to the stills crossfade with the beats", async ({ page }) => {
  await page.route(/\/media\/tour\/.*\.mp4/, (route) => route.abort());
  await page.goto("/", { waitUntil: "load" });
  const track = page.locator(".cinema-track");
  // The page finds its lengths once it is awake: read places after that.
  await expect(track).not.toHaveAttribute("data-mode", "pending");
  await page.waitForTimeout(300);
  const filmTop = await docTop(page, ".cinema-film");
  await scrollToY(page, filmTop, 300);
  await expect(track).toHaveAttribute("data-mode", "stills", { timeout: 20_000 });

  const { filmH, vh } = await page.locator(".cinema-film").evaluate((el) => ({ filmH: el.getBoundingClientRect().height, vh: window.innerHeight }));
  const active = new Set<number>();
  let beatSeen = false;
  for (let i = 1; i <= 9; i++) {
    await scrollToY(page, filmTop + (i / 10) * (filmH - vh), 1200);
    const idx = await page.locator(".cinema-still").evaluateAll((els) => els.findIndex((el) => el.getAttribute("data-active") === "true"));
    active.add(idx);
    const visibleBeat = await page.locator("[data-beat-panel]").evaluateAll((els) =>
      els.some((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < window.innerHeight && getComputedStyle(el).visibility !== "hidden" && Number(getComputedStyle(el).opacity) > 0.5;
      }),
    );
    beatSeen ||= visibleBeat;
  }
  expect(active.size).toBeGreaterThanOrEqual(3);
  expect(beatSeen).toBe(true);
});

test.describe("without JS", () => {
  test.use({ javaScriptEnabled: false });
  test("static 3-up, CTA and credit", async ({ page }) => {
    await page.goto("/");
    const figures = page.locator(".cinema-static figure");
    await expect(figures).toHaveCount(3);
    for (let i = 0; i < 3; i++) await expect(figures.nth(i)).toBeVisible();
    await expect(page.locator("#tours-end").getByRole("link", { name: "Walk through it yourself" })).toBeVisible();
    await expect(page.locator('#tours a[href^="https://creativecommons.org/licenses/by/4.0"]')).toBeVisible();
  });
});
