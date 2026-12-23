import type { Page } from "@playwright/test";
import { expect, scrollToY, test } from "./fixtures";
import { filmTrack, openFilm, openWalkThrough } from "./tour";

/** No film: the three rooms stand in for it, and they still move. */
const saveData = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { configurable: true, get: () => ({ saveData: true, effectiveType: "4g" }) });
  });

// T7: Save-Data -> static, failed video -> stills, no JS -> static 3-up. With JS all of them open on the visitor's press.
test("Save-Data gives the static 3-up and no video request", async ({ page }) => {
  const mp4: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/media/tour/")) mp4.push(r.url());
  });
  await saveData(page);
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cinema-track")).toHaveAttribute("data-mode", "static");
  await expect(page.locator(".rooms")).toBeHidden();
  await openWalkThrough(page);
  await page.waitForTimeout(2500);
  const figures = page.locator(".cinema-static figure");
  await expect(figures).toHaveCount(3);
  for (let i = 0; i < 3; i++) await expect(figures.nth(i)).toBeVisible();
  await expect(page.locator(".cinema-film")).toHaveCount(0);
  expect(mp4.filter((u) => u.endsWith(".mp4"))).toEqual([]);
});

test("a failed video falls back to the stills crossfade with the beats", async ({ page }) => {
  await page.route(/\/media\/tour\/.*\.mp4/, (route) => route.abort());
  await page.goto("/", { waitUntil: "load" });
  const track = page.locator(".cinema-track");
  await openFilm(page);
  await expect(track).toHaveAttribute("data-mode", "stills", { timeout: 20_000 });

  const { filmTop, filmH, vh } = await filmTrack(page);
  // A browser that translates the page puts elements of its own in the place of the letters: the total counts on.
  await page.locator("[data-cinema-total]").evaluate((el) => {
    const font = document.createElement("font");
    font.textContent = el.textContent;
    el.replaceChildren(font);
  });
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
  await expect(page.locator("[data-cinema-total]")).toHaveText("$65,900");
});

test("the rooms stay side by side at once when the window changes its width", async ({ page }) => {
  await saveData(page);
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.goto("/", { waitUntil: "load" });
  const rooms = page.locator(".rooms");
  await openWalkThrough(page);
  await expect(rooms).toHaveAttribute("data-ready", "");
  const between = () =>
    page.locator(".rooms__slide").evaluateAll((els) => {
      const at = els.map((el) => el.getBoundingClientRect());
      return at.slice(1).map((r, i) => r.left - at[i].right);
    });
  const sideBySide = async () => {
    for (const gap of await between()) {
      expect(gap).toBeGreaterThan(9);
      expect(gap).toBeLessThan(23);
    }
  };
  await sideBySide();
  await page.setViewportSize({ width: 1280, height: 900 });
  await sideBySide();
  // The same once the script has moved them.
  await rooms.scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /previous room/i }).click();
  await expect.poll(() => page.locator(".rooms__slide").evaluateAll((els) => els.reduce((n, el) => n + el.getAnimations().length, 0))).toBe(0);
  await page.setViewportSize({ width: 1000, height: 900 });
  await sideBySide();
});

test("on paper the three rooms stand side by side, also after one has turned", async ({ page }) => {
  await saveData(page);
  await page.goto("/", { waitUntil: "load" });
  await openWalkThrough(page);
  await expect(page.locator(".rooms")).toHaveAttribute("data-ready", "");
  await page.locator(".rooms").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /next room/i }).click();
  await page.waitForTimeout(1200);
  await page.emulateMedia({ media: "print" });
  const rooms = await page.locator(".rooms__slide").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      const photo = el.querySelector(".rooms__photo")!;
      const frame = el.querySelector(".rooms__frame")!.getBoundingClientRect();
      return { left: r.left, right: r.right, top: Math.round(r.top), off: Math.abs(photo.getBoundingClientRect().left - frame.left), light: getComputedStyle(photo).opacity };
    }),
  );
  expect(rooms).toHaveLength(3);
  for (let i = 1; i < 3; i++) expect(rooms[i].left).toBeGreaterThanOrEqual(rooms[i - 1].right);
  for (const room of rooms) {
    expect(room.top).toBe(rooms[0].top);
    expect(room.off).toBeLessThan(1);
    expect(room.light).toBe("1");
  }
});

test.describe("without JS", () => {
  test.use({ javaScriptEnabled: false });
  test("static 3-up, CTA and credit", async ({ page }) => {
    await page.goto("/");
    const figures = page.locator(".cinema-static figure");
    await expect(figures).toHaveCount(3);
    for (let i = 0; i < 3; i++) await expect(figures.nth(i)).toBeVisible();
    // No button that could do nothing.
    await expect(page.getByRole("button", { name: /3D walk-through/ })).toHaveCount(0);
    await expect(page.locator("#tours-end").getByRole("link", { name: "Walk through it yourself" })).toBeVisible();
    await expect(page.locator('#tours a[href^="https://creativecommons.org/licenses/by/4.0"]')).toBeVisible();
  });
});
