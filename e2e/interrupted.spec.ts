import type { Page } from "@playwright/test";
import { expect, isMobileProject, isWebkit, scrollElementToTop, scrollToY, test } from "./fixtures";

// People don't wait: they press while the page still glides or loads, scroll on, turn the tablet, resize the window.

const ready = (page: Page) => expect(page.locator(".cover-act[data-stays]")).toBeAttached();
const cardTop = (page: Page) => page.locator("[data-demo-card]").evaluate((el) => Math.round(el.getBoundingClientRect().top));

test("a press while the wheel still glides takes one there", async ({ page }, info) => {
  test.skip(isMobileProject(info), "the glide is for the wheel");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await ready(page);
  await page.waitForLoadState("load");
  await page.waitForTimeout(500); // the smoothing is there
  await page.mouse.move(700, 450);
  /** A turn of the wheel, and the press 250ms later, before the glide has run out. */
  const turnAndPress = async (selector: string, text: string) => {
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(250);
    await page.locator(selector).filter({ hasText: text }).first().evaluate((el: HTMLElement) => el.click());
  };

  await turnAndPress("#top a", "See a sample answer");
  await expect.poll(() => cardTop(page), { timeout: 6000 }).toBe(88);

  await scrollElementToTop(page, ".board-sheet__foot", 300);
  await turnAndPress("#dashboard button", "See a sample answer");
  await expect.poll(() => cardTop(page), { timeout: 6000 }).toBe(88);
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

test("a press before the page has loaded still arrives at the sample", async ({ page }) => {
  let release = () => undefined as void;
  const held = new Promise<void>((go) => (release = go));
  let holding = 0;
  await page.route(/\/_next\/image/, async (route) => {
    if (holding++ === 0) await held; // one photo holds the load event back
    await route.continue().catch(() => undefined);
  });
  await page.goto("/", { waitUntil: "commit" });
  await ready(page);
  // Not click(): it scrolls the page itself while the button still comes in, and the first chapter then covers the cover.
  await page.locator("#top").getByRole("link", { name: "See a sample answer" }).evaluate((el: HTMLElement) => el.click());
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => document.readyState)).not.toBe("complete");
  release();
  await expect.poll(() => cardTop(page), { timeout: 12_000 }).toBeLessThan(120);
  expect(await cardTop(page)).toBeGreaterThan(40);
});

test("after the kitchen's question the answer takes the focus, unless the visitor has moved on", async ({ page }) => {
  const card = page.locator("[data-demo-card]");
  const answer = card.getByRole("button", { name: "Updated 5-15 years ago" });
  await page.goto("/?decision=renovation_evaluation#demo");
  await ready(page);
  await answer.click();
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent ?? "")).toMatch(/Sample answer/);

  await page.goto("/?decision=renovation_evaluation&again#demo");
  await ready(page);
  await answer.click();
  const there = await page.evaluate(() => {
    window.dispatchEvent(new Event("touchmove", { bubbles: true }));
    document.querySelector("#independence")!.scrollIntoView({ behavior: "instant" as ScrollBehavior });
    return scrollY;
  });
  await expect(card).toHaveAttribute("data-demo-step", "result");
  await page.waitForTimeout(900);
  // the result may be higher or lower than the question: what counts is that the visitor is still in the chapter
  expect(Math.abs(await page.locator("#independence").evaluate((el) => el.getBoundingClientRect().top))).toBeLessThan(700);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(there - 700);
  expect(await page.evaluate(() => document.activeElement?.textContent ?? "")).not.toMatch(/^Sample answer/);
});

test("a turned tablet gets the film cut for its new shape", async ({ page }, info) => {
  test.skip(isWebkit(info), "Playwright's WebKit does not play this film");
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/");
  const film = page.locator(".cinema-track");
  await expect(film).toHaveAttribute("data-mode", "film");
  await expect(film).toHaveAttribute("data-cut", "portrait");
  await scrollElementToTop(page, ".cinema-track", -600);
  await expect(film.locator("video")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  await page.setViewportSize({ width: 1180, height: 820 });
  await expect(film).toHaveAttribute("data-cut", "landscape");
  await expect(film.locator("video")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  expect(await film.locator("video").evaluate((v: HTMLVideoElement) => v.videoWidth > v.videoHeight)).toBe(true);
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

test("a photo that opens a sample is filled from the first frame", async ({ page }, info) => {
  if (!isMobileProject(info)) await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await ready(page);
  // Twice: the second photo must not set out from where the first one ended.
  for (const [id, back] of [["renovate", "Back"], ["buy", "Start over"]]) {
    const row = page.locator(`[data-decision-row="${id}"]`);
    await scrollElementToTop(page, `[data-decision-row="${id}"]`, 240, 700);
    if ((await row.getAttribute("data-open")) === null) {
      await row.locator(".choice__open").click();
      await page.waitForTimeout(1000);
    }
    await page.evaluate(() => {
      const seen: number[] = [];
      Object.assign(window, { __empty: seen });
      const look = () => {
        const frame = document.querySelector<HTMLElement>(".ground__frame")!;
        if (getComputedStyle(frame).visibility === "visible") {
          const box = frame.getBoundingClientRect();
          const inset = getComputedStyle(frame).clipPath.match(/inset\(([^r)]*)/)?.[1] ?? "0px";
          const sides = inset.trim().split(/\s+/).map(parseFloat);
          const t = sides[0];
          const r = sides[1] ?? t;
          const b = sides[2] ?? t;
          const l = sides[3] ?? r;
          // From the computed transform: WebKit's rectangles lag behind a transform that runs on the compositor.
          const at = new DOMMatrixReadOnly(getComputedStyle(frame.querySelector(".ground__picture")!).transform);
          const pic = { left: box.left + at.e, top: box.top + at.f, right: box.left + at.e + box.width * at.a, bottom: box.top + at.f + box.height * at.d };
          seen.push(Math.max(pic.left - (box.left + l), box.right - r - pic.right, pic.top - (box.top + t), box.bottom - b - pic.bottom));
        }
        if (seen.length < 40) requestAnimationFrame(look);
      };
      look();
    });
    await row.getByRole("link", { name: /See the answer/ }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __empty: number[] }).__empty.length)).toBeGreaterThan(20);
    const empty = await page.evaluate(() => Math.max(...(window as unknown as { __empty: number[] }).__empty));
    // A wide window shows less of the photo's height than its place in the row: a few pixels of ground above and below.
    expect(empty, `${id}: px of the frame without a picture`).toBeLessThan(40);
    await page.getByRole("button", { name: back, exact: true }).click();
    await page.waitForTimeout(1200);
  }
});
