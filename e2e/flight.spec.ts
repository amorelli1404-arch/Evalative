import type { Page } from "@playwright/test";
import { expect, isMobileProject, scrollToY, test } from "./fixtures";

// Chapter 3, "The 3D flight": a house whose front door opens while the page scrolls, all of it one link. Behind it, /flight.

const stage = (page: Page) => page.getByRole("link", { name: /^Start the flight/ });
/** Scrolls to a part of the way through the stage, 0 to 1. */
async function walk(page: Page, part: number) {
  const y = await page.locator(".flight-track").evaluate((el, k) => el.getBoundingClientRect().top + scrollY + (el.getBoundingClientRect().height - innerHeight) * k, part);
  await scrollToY(page, Math.ceil(y), 500);
}
const seen = (page: Page) =>
  page.evaluate(() => {
    const of = (name: string) => getComputedStyle(document.querySelector(`[data-stage="${name}"]`)!);
    return { house: of("house").visibility, porch: of("porch").visibility, room: of("room").visibility, lines: of("lines").visibility, door: Math.round((Math.acos(Math.min(1, new DOMMatrixReadOnly(of("door").transform).m11)) * 180) / Math.PI) };
  });

test("the house fills the window, one walks up to the door, it opens, and the pieces inside get their prices", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await walk(page, 0);
  await expect.poll(() => seen(page)).toMatchObject({ house: "visible", porch: "hidden", room: "hidden", lines: "hidden", door: 0 });
  const box = (await stage(page).boundingBox())!;
  const view = await page.evaluate(() => [document.documentElement.clientWidth, innerHeight]);
  expect(box.x).toBeLessThanOrEqual(0.5);
  expect(box.width).toBeGreaterThanOrEqual(view[0] - 1);
  expect(box.height).toBeGreaterThanOrEqual(view[1] - 1);
  await walk(page, 0.6);
  await expect.poll(async () => (await seen(page)).door).toBeGreaterThan(20);
  expect(await seen(page)).toMatchObject({ house: "hidden", porch: "visible", room: "visible" });
  await walk(page, 1);
  await expect.poll(() => seen(page)).toMatchObject({ porch: "hidden", room: "visible", lines: "visible" });
  // The coffee table's price can be seen at every width. (Safari reports nothing inside an SVG as in the viewport.)
  const price = (await page.locator(".flight-stage__lines text").nth(1).boundingBox())!;
  expect(price.x).toBeGreaterThan(0);
  expect(price.x + price.width).toBeLessThan(view[0]);
  expect(price.y + price.height).toBeLessThan(view[1]);
  await expect(stage(page)).toContainText("Sample home, sample prices");
  // And back out again.
  await walk(page, 0);
  await expect.poll(() => seen(page)).toMatchObject({ house: "visible", porch: "hidden", room: "hidden", door: 0 });
});

test("the room fills everything one sees through the door, at every width", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  for (const [width, height] of [[320, 640], [820, 1180], [1280, 720], [1920, 900]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}px`).toBe(0);
    for (const part of [0.5, 0.58, 0.66, 0.74]) {
      await walk(page, part);
      const bare = await page.evaluate(() => {
        const of = (name: string) => document.querySelector(`[data-stage="${name}"]`)!;
        if (getComputedStyle(of("room")).visibility === "hidden") return 0; // the house still covers it
        const room = of("room").getBoundingClientRect();
        const porch = of("porch").getBoundingClientRect();
        const window = of("room").closest("a")!.getBoundingClientRect();
        const x = (k: number) => porch.left + (porch.width * k) / 1920;
        const y = (k: number) => porch.top + (porch.height * k) / 1280;
        return Math.max(
          room.left - Math.max(window.left, x(806)),
          Math.min(window.right, x(1046)) - room.right,
          room.top - Math.max(window.top, y(278)),
          Math.min(window.bottom, y(830)) - room.bottom,
        );
      });
      expect(bare, `${width}x${height} at ${part}`).toBeLessThanOrEqual(1.5);
    }
    const words = await page.locator(".flight-stage__label").evaluate((el) => document.documentElement.clientWidth - (el as HTMLElement).offsetWidth);
    expect(words, `${width}px`).toBeGreaterThan(24);
  }
});

test("on a connection that loses the door's picture the house stays, and the way in works", async ({ page }) => {
  await page.route("**/flight/stage/porch.webp", (route) => route.abort());
  await page.goto("/", { waitUntil: "load" });
  await walk(page, 1);
  await expect.poll(() => seen(page)).toMatchObject({ house: "visible", porch: "hidden", room: "hidden", lines: "hidden" });
  await expect(stage(page)).toHaveAttribute("href", "/flight#start");
});

test("without motion it is the house and the words, one window high", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "load" });
  await stage(page).scrollIntoViewIfNeeded();
  const [track, view] = await page.evaluate(() => [document.querySelector(".flight-track")!.getBoundingClientRect().height, innerHeight]);
  expect(track).toBeLessThanOrEqual(view + 1);
  for (const name of ["room", "porch", "lines"]) await expect(page.locator(`[data-stage="${name}"]`)).toBeHidden();
  await expect(page.locator('[data-stage="house"] img')).toBeVisible();
});

test("on paper it is its words, dark, without the pictures", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".flight-stage__pictures")).toBeHidden();
  await expect(page.locator(".flight-stage__label")).toBeVisible();
  await expect(page.locator(".flight-stage__label")).toHaveCSS("color", "rgb(26, 26, 26)");
});

test("an old /#tours link lands on the flight, and old addresses lead to it", async ({ page, request }) => {
  await page.goto("/#tours", { waitUntil: "load" });
  await expect(page.locator("#flight-title")).toBeInViewport({ timeout: 8000 });
  for (const path of ["/tours", "/tours?home=penthouse", "/tours/engine"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(307);
    expect(res.headers().location, path).toMatch(/^\/flight(\?|$)/);
  }
});

// The whole home page was 19,500px long on a desktop and 23,000px on a phone. It may not grow back.
test("the home page stays short", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  for (const [width, height, limit] of [[1440, 900, 12_500], [820, 1180, 15_500], [390, 844, 15_000]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => document.documentElement.scrollHeight), `${width} by ${height}`).toBeLessThan(limit);
  }
});

/** What went wrong on the page: errors, and files that are not there. */
function watch(page: Page): string[] {
  const wrong: string[] = [];
  page.on("pageerror", (error) => wrong.push(error.message));
  page.on("response", (r) => r.status() >= 400 && new URL(r.url()).origin === new URL(page.url()).origin && wrong.push(`${r.status()} ${r.url()}`));
  return wrong;
}
const flying = (page: Page) => expect(page.locator("body")).toHaveClass(/\bflying\b/, { timeout: 30_000 });
const clock = (page: Page) => page.evaluate(() => (window as unknown as { evalativeTime: () => number }).evalativeTime());

test.describe("the film", () => {
  // Playwright's Safari for Linux now and then crashes in its own video decoder (a segfault in GStreamer's mpeg4vparse), whatever page
  // opens the film. Such a run is repeated; a fault of the page fails every time.
  test.describe.configure({ retries: 2 });

  test("a press on the house starts the flight, without another start screen", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await walk(page, 0);
    await stage(page).click();
    await expect(page).toHaveURL(/\/flight#start$/);
    await flying(page);
    await expect(page.locator("#counter")).toBeVisible();
  });

  test("the flight: pieces get prices, it can be paused, and each room is one press away", async ({ page }) => {
    const wrong = watch(page);
    await page.goto("/flight");
    await expect(page.locator("body")).toHaveClass(/\bready\b/, { timeout: 30_000 });
    await page.getByRole("button", { name: "Start the flight" }).click({ force: true }); // something goes round it all the time
    await flying(page);
    await expect(page.locator("#tag-name")).toHaveText("Round wood coffee table", { timeout: 15_000 });
    await expect(page.locator("#tag-size")).toHaveText("about 3 ft 1 in across");
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByRole("button", { name: "Fly on" })).toBeVisible();
    await page.waitForTimeout(400); // the film stops a few pictures after the press
    const still = await clock(page);
    await page.waitForTimeout(600);
    expect(await clock(page)).toBeCloseTo(still, 1);
    await page.getByRole("button", { name: "Fly on" }).click();
    await expect.poll(() => clock(page)).toBeGreaterThan(still + 0.2);

    const rooms = page.locator("#rooms button");
    await expect(rooms).toHaveText(["Family room", "Dining", "Kitchen", "Living room", "Bedroom"]);
    await rooms.nth(3).click();
    await expect.poll(() => clock(page), { timeout: 10_000 }).toBeGreaterThan(25);
    // The film really is there, in the picture on screen, and flies on.
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLVideoElement>("#film video.on")].some((v) => v.readyState > 1 && v.currentTime > 25.2)), { timeout: 10_000 }).toBe(true);
    await expect(rooms.nth(3)).toHaveAttribute("aria-current", "true");
    await expect(page.locator("#count")).not.toHaveText(/^[01]$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.locator("body").innerText()).not.toMatch(/king county|home value|estimated value|upgrade/i);
    expect(wrong).toEqual([]);
  });

  test("the list shows every piece in its place, says what the flight is, and leads on", async ({ page }) => {
    await page.goto("/flight#start");
    await flying(page);
    await page.getByRole("button", { name: /See the list/ }).click();
    const list = page.getByRole("region", { name: "What is in this home" });
    await expect(list).toBeVisible();
    await expect(list.locator("#list-rows button")).toHaveCount(12);
    await expect(list).toContainText("12 pieces, $11,140 in sample prices");
    await expect(list).toContainText("not part of the dashboard");
    await expect(list).toContainText("CC BY 4.0");
    await expect(list.getByRole("link", { name: "Book a demo" })).toHaveAttribute("href", "/book-a-demo");
    await expect(list.getByRole("link", { name: "See the sample dashboard" })).toHaveAttribute("href", "/sample-dashboard");
    const piece = list.getByRole("button", { name: /Queen bed/ });
    await piece.click();
    await expect(piece).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#tag")).toHaveClass(/\bon\b/, { timeout: 15_000 });
    await expect(page.locator("#tag-name")).toHaveText("Queen bed with headboard and bedding");
    // The piece's price stands in the part of the picture that the list leaves free.
    const [pin, sheet] = [(await page.locator("#tag").boundingBox())!, (await page.locator("#list").boundingBox())!];
    expect(pin.x + pin.width <= sheet.x + 1 || pin.y + pin.height <= sheet.y + 1).toBe(true);
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await expect(page.locator("#counter")).toBeFocused();
  });

  test("the ways back to the homepage are there, large enough and clear of everything else", async ({ page }, info) => {
    await page.goto("/flight", { waitUntil: "load" });
    const back = page.locator(".cover-back");
    for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);
      const box = (await back.boundingBox())!;
      const name = (await page.locator(".cover-word").boundingBox())!;
      expect(box.height, `${width}x${height}`).toBeGreaterThan(43.9);
      expect(box.x, `${width}x${height}`).toBeGreaterThanOrEqual(12);
      expect(box.x + box.width, `${width}x${height}`).toBeLessThan(width);
      expect(box.y + box.height, `${width}x${height}`).toBeLessThanOrEqual(name.y);
    }
    await expect(page.locator("#home a.b")).toHaveAttribute("href", "/");
    if (!isMobileProject(info)) await expect(page.locator("#ride .out")).toHaveAttribute("href", "/");
    await back.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/$/);
  });

  test("with reduced motion nothing flies by itself", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/flight#start");
    await expect(page.locator("body")).toHaveClass(/\bready\b/, { timeout: 30_000 });
    await page.waitForTimeout(500);
    await expect(page.locator("body")).not.toHaveClass(/\bflying\b/);
    await expect(page.getByRole("button", { name: "Start the flight" })).toBeVisible();
  });
});
