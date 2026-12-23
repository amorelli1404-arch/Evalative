import type { Page } from "@playwright/test";
import { docTop, expect, isMobileProject, isWebkit, scrollElementToTop, scrollThrough, scrollToY, test } from "./fixtures";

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

  await turnAndPress("#cover a, .cover a", "Get a sample verdict");
  await expect.poll(() => cardTop(page), { timeout: 6000 }).toBe(88);

  await scrollElementToTop(page, "#founding-list", 300);
  await turnAndPress("#pricing a, #pricing button", "Compare the plans");
  await expect.poll(async () => Math.abs((await docTop(page, "#pricing")) - (await page.evaluate(() => scrollY))), { timeout: 6000 }).toBeLessThan(95);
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
  await page.getByRole("link", { name: "Get a sample verdict" }).evaluate((el: HTMLElement) => el.click());
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => document.readyState)).not.toBe("complete");
  release();
  await expect.poll(() => cardTop(page), { timeout: 12_000 }).toBeLessThan(120);
  expect(await cardTop(page)).toBeGreaterThan(40);
});

test("after the last answer the verdict takes the focus, unless the visitor has moved on", async ({ page }) => {
  const card = page.locator("[data-demo-card]");
  const answer = card.getByRole("button", { name: "I own it and live in it" });
  await page.goto("/?decision=sell_vs_rent#demo");
  await ready(page);
  await answer.click();
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent ?? "")).toMatch(/Sample verdict/);

  await page.goto("/?decision=sell_vs_rent&again#demo");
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
  expect(await page.evaluate(() => document.activeElement?.textContent ?? "")).not.toMatch(/^Sample verdict/);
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

test("another photo pressed while the row still moves: the photos stay side by side", async ({ page }, info) => {
  if (!isMobileProject(info)) await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await ready(page);
  await scrollElementToTop(page, ".choices__row", 90, 1600);
  for (const [first, second] of [[1, 2], [0, 1]]) {
    const { rest, off, moves, pace } = await page.evaluate(
      async ([a, b]) => {
        const photos = Array.from(document.querySelectorAll<HTMLElement>(".choice"));
        const buttons = document.querySelectorAll<HTMLElement>(".choice__open");
        /** What is seen of a photo: its place, less its window. */
        const seen = (el: HTMLElement) => {
          const style = getComputedStyle(el);
          const at = new DOMMatrixReadOnly(style.transform);
          const size = [el.offsetHeight, el.offsetWidth];
          const cut = (style.clipPath.match(/inset\(([^r)]*)/)?.[1] ?? "0px").trim().split(/\s+/);
          const side = (i: number) => {
            const value = cut[i] ?? cut[i - 2] ?? cut[0];
            return value.endsWith("%") ? (parseFloat(value) / 100) * size[i % 2] : parseFloat(value);
          };
          const [left, top] = [el.offsetLeft + at.e, el.offsetTop + at.f];
          return { left: left + side(3), right: left + size[1] - side(1), top: top + side(0), bottom: top + size[0] - side(2) };
        };
        // Side by side on a wide window, one under the other on a phone: there the other distance is an overlap.
        const gaps = () => photos.map(seen).flatMap((box, i, all) => (i ? [Math.max(box.left - all[i - 1].right, box.top - all[i - 1].bottom)] : []));
        const rest = gaps();
        const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
        buttons[a].click();
        await wait(250);
        buttons[b].click();
        await wait(0);
        const moves = photos.flatMap((el) => el.getAnimations()).filter((move) => /^(clip-path|transform)$/.test((move as CSSTransition).transitionProperty));
        await Promise.all(moves.map((move) => move.ready));
        const pace = new Set(moves.map((move) => `${move.startTime} ${move.effect!.getTiming().duration}`));
        // Held at fixed moments of the way: read in passing, a busy computer would tell the photos from different moments.
        let off = 0;
        for (const at of [0, 80, 160, 240, 320, 400, 500, 640]) {
          moves.forEach((move) => {
            move.startTime = null;
            move.currentTime = at;
          });
          photos.forEach((el) => el.style.setProperty("--asked", String(at)));
          gaps().forEach((gap, i) => (off = Math.max(off, Math.abs(gap - rest[i]))));
        }
        moves.forEach((move) => move.finish());
        photos.forEach((el) => el.style.removeProperty("--asked"));
        await wait(100);
        return { rest, off, moves: moves.length, pace: Array.from(pace) };
      },
      [first, second],
    );
    rest.forEach((gap) => expect(gap).toBeGreaterThan(5));
    expect(moves).toBeGreaterThanOrEqual(4);
    expect(pace, "all set out together, for the same time").toHaveLength(1);
    expect(off, `photo ${first + 1}, then ${second + 1}: px off`).toBeLessThan(2); // it was up to 183
  }
});

test("a double click opens a photo, and does not start its sample", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a finger that taps twice zooms");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await ready(page);
  await scrollElementToTop(page, ".choices__row", 90, 1600);
  const photo = page.locator(".choice").nth(1);
  const words = (await photo.locator(".choice__question span").first().boundingBox())!;
  await page.mouse.dblclick(words.x + 8, words.y + words.height / 2, { delay: 40 });
  await expect(photo).toHaveAttribute("data-open");
  await page.waitForTimeout(900);
  await expect(page.locator(".choices")).not.toHaveAttribute("data-away");
  // Seen, it can be pressed like before.
  await photo.getByRole("link", { name: /See the sample verdict/ }).click();
  await expect(page.locator(".choices")).toHaveAttribute("data-away");
});

test("on the way back there is always a photo: the large one, or the one in the row", async ({ page }, info) => {
  if (!isMobileProject(info)) await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await ready(page);
  await scrollElementToTop(page, ".choices__row", 90, 1600);
  await page.locator(".choice[data-open]").getByRole("link", { name: /See the sample verdict/ }).click();
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { __photos: seen });
    const look = () => {
      const large = getComputedStyle(document.querySelector(".ground__frame")!).visibility === "visible";
      const small = Number(getComputedStyle(document.querySelector(".choice[data-open] img")!).opacity) > 0;
      seen.push(large ? "large" : small ? "small" : "none");
      if (seen.length < 400) requestAnimationFrame(look);
    };
    look();
  });
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __photos: string[] }).__photos.at(-1)), { timeout: 5000 }).toBe("small");
  const seen = await page.evaluate(() => (window as unknown as { __photos: string[] }).__photos);
  expect(seen[0]).toBe("large");
  expect(seen).not.toContain("none");
});

test("a photo that opens a sample is filled from the first frame", async ({ page }, info) => {
  if (!isMobileProject(info)) await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await ready(page);
  // Twice: the second photo must not set out from where the first one ended.
  for (const id of ["renovate", "buy"]) {
    const row = page.locator(`[data-decision-row="${id}"]`);
    await scrollElementToTop(page, `[data-decision-row="${id}"]`, 240, 700);
    if ((await row.getAttribute("data-open")) === null) {
      await row.locator(".choice__open").click();
      await page.waitForTimeout(1000);
    }
    const empty = await row.getByRole("link", { name: /See the sample verdict/ }).evaluate(async (link: HTMLElement) => {
      const frame = document.querySelector<HTMLElement>(".ground__frame")!;
      const picture = frame.querySelector<HTMLElement>(".ground__picture")!;
      const parts = [frame, picture];
      const moves = () => parts.flatMap((el) => el.getAnimations()).filter((a) => /^(clip-path|transform)$/.test((a as CSSTransition).transitionProperty));
      /** px of the window without a picture. */
      const missing = () => {
        parts.forEach((el) => el.style.setProperty("--asked", String(Math.random()))); // Safari tells a clip-path as it last worked it out
        const [w, h] = [frame.offsetWidth, frame.offsetHeight];
        const inset = getComputedStyle(frame).clipPath.match(/inset\(([^r)]*)/)?.[1] ?? "0px";
        const sides = inset.trim().split(/\s+/).map(parseFloat);
        const [t, r = t, b = t, l = r] = sides;
        const at = new DOMMatrixReadOnly(getComputedStyle(picture).transform);
        return Math.max(at.e - l, w - r - (at.e + w * at.a), at.f - t, h - b - (at.f + h * at.d));
      };
      link.click();
      // Not once a frame: on a busy computer one frame can last longer than the whole movement.
      for (const start = performance.now(); moves().length < 2 && performance.now() - start < 4000; ) await new Promise((done) => setTimeout(done));
      const both = moves();
      const seen = [both.length === 2 ? missing() : Infinity]; // before they set out
      await Promise.all(both.map((a) => a.ready));
      if (new Set(both.map((a) => `${a.startTime} ${a.effect!.getTiming().duration}`)).size > 1) seen.push(Infinity);
      // Held at fixed moments: read in passing, a busy computer would tell the two from different moments.
      for (const at of [0, 60, 120, 200, 300, 400, 520, 700]) {
        both.forEach((a) => {
          a.startTime = null;
          a.currentTime = at;
        });
        seen.push(missing());
      }
      both.forEach((a) => a.play());
      parts.forEach((el) => el.style.removeProperty("--asked"));
      return Math.max(...seen);
    });
    // A wide window shows less of the photo's height than its place in the row: a few pixels of ground above and below.
    expect(empty, `${id}: px of the frame without a picture`).toBeLessThan(40);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.waitForTimeout(1200);
  }
});

test.describe("the sample report", () => {
  const open = async (page: Page) => {
    const button = page.getByRole("button", { name: "Open the full sample report" });
    await button.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200); // the sheet rises into place: jumping there, one would press while it moves
    await button.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(500);
  };

  test("marking text and letting go beside the sheet leaves it open; a press beside it closes it", async ({ page }, info) => {
    test.skip(isMobileProject(info), "a mouse is needed");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await ready(page);
    await open(page);
    const sheet = (await page.getByRole("dialog").boundingBox())!;
    await page.mouse.move(sheet.x + 80, sheet.y + sheet.height / 2);
    await page.mouse.down();
    await page.mouse.move(sheet.x - 60, sheet.y + sheet.height / 2, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.mouse.click(sheet.x - 60, sheet.y + sheet.height / 2);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("going back closes it", async ({ page }) => {
    await page.goto("/");
    await ready(page);
    await page.evaluate(() => (location.hash = "verdict"));
    await open(page);
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
  });
});

for (const path of ["/", "/about", "/pricing"]) {
  test(`scrolling through ${path} does not fetch the dashboards`, async ({ page }) => {
    const fetched: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/demo-dashboard")) fetched.push(request.url());
    });
    await page.goto(path, { waitUntil: "load" });
    await scrollThrough(page, 500, 60);
    await page.waitForTimeout(400);
    await expect(page.locator('a[href^="/demo-dashboard"]').first()).toBeAttached();
    expect(fetched).toEqual([]);
  });
}

test("a closed answer moves the film below it, also for somebody who scrolls straight on", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await ready(page);
  await scrollElementToTop(page, "#tours", 1000, 400);
  await expect(page.locator(".cinema-track")).toHaveAttribute("data-mode", /film|stills/, { timeout: 15_000 });
  const answer = page.locator("#faq details").first();
  await scrollElementToTop(page, "#faq details", 200, 600);
  await answer.locator("summary").click();
  await expect(answer).toHaveAttribute("open", "");
  await page.waitForTimeout(1500); // opened, measured, at rest
  const flown = await page.evaluate(async () => {
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
    const film = document.querySelector<HTMLElement>(".cinema-film")!;
    const item = document.querySelector<HTMLDetailsElement>("#faq details")!;
    const tall = item.offsetHeight;
    item.querySelector<HTMLElement>("summary")!.click();
    // Never at rest: a finger that keeps flicking.
    const roll = async (ms: number, to: () => number) => {
      for (const start = performance.now(), n = { i: 0 }; performance.now() - start < ms; n.i++) {
        window.scrollTo({ top: to() + (n.i % 2) * 3, behavior: "instant" });
        await wait(40);
      }
    };
    const here = window.scrollY;
    await roll(1100, () => here);
    const middle = () => {
      const r = film.getBoundingClientRect();
      return r.top + window.scrollY + (r.height - window.innerHeight) * 0.5;
    };
    await roll(1400, middle);
    const way = () => new DOMMatrixReadOnly(getComputedStyle(document.querySelector(".cinema-line > span")!).transform).a;
    const underway = way();
    await wait(1500); // at rest: everything has been measured again
    return { closedBy: tall - item.offsetHeight, underway, rested: way() };
  });
  expect(flown.closedBy).toBeGreaterThan(200); // the film really stands elsewhere
  expect(flown.rested).toBeGreaterThan(0.2);
  expect(Math.abs(flown.underway - flown.rested), JSON.stringify(flown)).toBeLessThan(0.03);
});
