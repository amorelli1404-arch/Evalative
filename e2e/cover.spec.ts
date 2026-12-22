import { SAMPLES, SAMPLE_ORDER } from "../lib/marketingSamples";
import { expect, isMobileProject, scrollToY, test } from "./fixtures";

// The cover: one photo, the name behind the skyline, one button, one glass card.
test("one filled button, and the header's own appears only after it is gone", async ({ page }, info) => {
  await page.goto("/");
  const cover = page.locator("#top");
  await expect(cover.locator(".mk-btn")).toHaveCount(1);
  await expect(cover.locator(".cover-word svg")).toBeVisible();
  const header = page.locator("[data-site-header]");
  await expect(header).toHaveAttribute("data-pill", "");
  if (!isMobileProject(info)) await expect(header.locator(".header-cta")).toBeHidden();
  await scrollToY(page, 200, 700);
  await expect(header).not.toHaveAttribute("data-pill", "");
  if (!isMobileProject(info)) await expect(header.locator(".header-cta")).toBeVisible();
});

test("the card shows the engine's own figures for every decision", async ({ page }) => {
  await page.goto("/");
  const card = page.locator(".cover-card");
  await expect(card).toContainText(`${SAMPLE_ORDER.length} of 4 decisions in the demo`);
  for (const id of [...SAMPLE_ORDER].reverse()) {
    await card.locator(`label[for="cover-decision-${id}"]`).click();
    await expect(card.locator(".cover-card__verdict")).toHaveText(SAMPLES[id].verdict);
    // The figure is in the DOM as text, with or without the rolling digits.
    await expect(card.locator(".cover-card__figure dd")).toContainText(SAMPLES[id].number);
    await expect(card).toContainText(`${SAMPLES[id].confidence}%`);
  }
});

test("switching decisions does not move the card", async ({ page }) => {
  await page.goto("/");
  const card = page.locator(".cover-card");
  await expect(card.locator("number-flow-react").first()).toBeAttached();
  await page.waitForTimeout(1200); // the entrance
  const box = async () => {
    // In page coordinates: a click may scroll the card into view.
    return card.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return [b.x, b.y + scrollY, b.width, b.height].map(Math.round);
    });
  };
  const before = await box();
  for (const id of SAMPLE_ORDER) {
    await card.locator(`label[for="cover-decision-${id}"]`).click();
    expect(await box()).toEqual(before);
  }
});

test("small phones: three headline lines, and the tabs stay in their track", async ({ page }, info) => {
  test.skip(!isMobileProject(info), "phones");
  for (const width of [320, 360, 375, 390]) {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/");
    const m = await page.evaluate(() => {
      const h1 = document.querySelector("#hero-title")!;
      const track = document.querySelector(".cover-card__tabs")!.getBoundingClientRect();
      const labels = Array.from(document.querySelectorAll(".cover-card__tabs label > span")).map((el) => el.getBoundingClientRect());
      return {
        lines: Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)),
        spill: Math.max(...labels.map((r) => r.right)) - track.right,
      };
    });
    expect(m.lines, `${width}px`).toBe(3);
    expect(m.spill, `${width}px`).toBeLessThanOrEqual(0);
  }
});

test("the sunset stage takes over from the photo, and the page scrolls clear of errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const webgl = await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl")));
  test.skip(!webgl, "no WebGL in this browser build");
  await expect(page.locator(".cover-stage")).toHaveAttribute("data-sunset-stage", "ready", { timeout: 20_000 });
  for (const y of [150, 450, 700, 0]) await scrollToY(page, y, 300);
  expect(errors.filter((m) => !/clerk/i.test(m))).toEqual([]);
});

test("a browser that writes dates another way keeps the page", async ({ page }) => {
  // The corner's sunset once took the whole page down where en-CA dates read 12/21/2026 (ICU 72).
  await page.addInitScript(() => {
    const real = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, "format")!;
    Object.defineProperty(Intl.DateTimeFormat.prototype, "format", { ...real, get: () => () => "12/21/2026" });
    Intl.DateTimeFormat.prototype.formatToParts = () => {
      throw new RangeError("no time zone data");
    };
  });
  await page.goto("/");
  await page.waitForTimeout(800);
  await expect(page.locator("#hero-title")).toBeVisible();
  await expect(page.locator(".cover-corners p").last()).toBeHidden();
});

test("turning the screen never shows the old photo in the new shape", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/");
  const webgl = await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl")));
  test.skip(!webgl, "no WebGL in this browser build");
  const stage = page.locator(".cover-stage");
  const photo = page.locator(".cover-box img");
  await expect(stage).toHaveAttribute("data-sunset-stage", "ready", { timeout: 20_000 });
  await page.route(/_next\/image/, async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue().catch(() => undefined);
  });
  // The page writes it down itself: on a busy computer the moment can be over before the test looks.
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>(".cover-stage")!;
    const seen: string[] = [];
    Object.assign(window, { turned: seen });
    new MutationObserver(() => {
      const state = el.dataset.sunsetStage;
      seen.push(state || `photo at ${getComputedStyle(document.querySelector(".cover-box img")!).opacity}`);
    }).observe(el, { attributes: true, attributeFilter: ["data-sunset-stage"] });
  });
  await page.setViewportSize({ width: 1024, height: 768 });
  const seen = () => page.evaluate(() => (window as unknown as { turned: string[] }).turned.join(", "));
  // While the canvas is away the photo is hidden too, and the blurred placeholder shows. Without a GPU
  // the stage may already have given way to the still photo ("leaving").
  await expect.poll(seen, { timeout: 30_000 }).toMatch(/^(leaving|photo at 0, (ready|leaving)(, leaving)?)$/);
  await expect(photo).toHaveCSS("opacity", "1");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the cover is a still photo with the name behind the skyline", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(2500);
    await expect(page.locator(".cover-stage")).not.toHaveAttribute("data-sunset-stage", "ready");
    expect(await page.locator(".cover-word").evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    await expect(page.locator(".cover-word svg")).toBeVisible();
  });
});

test("the last letter is never hidden by a tower", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium-desktop", "geometry: once is enough");
  // The tallest tower covers 0.8105-0.865 of the photo's width at the height of the letters (sunset-mask.png).
  for (const [width, height] of [[2560, 1080], [2000, 960], [1920, 1080], [1600, 1200], [1440, 900], [1280, 720], [1280, 1024], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const seen = await page.evaluate(() => {
      const word = document.querySelector(".cover-word")!.getBoundingClientRect();
      const box = document.querySelector<HTMLElement>(".cover-box")!;
      const left = box.offsetLeft;
      const e = [word.left + word.width * 0.875, word.right];
      const tower = [left + box.offsetWidth * 0.8105, left + box.offsetWidth * 0.865];
      const hidden = Math.max(0, Math.min(e[1], tower[1]) - Math.max(e[0], tower[0]));
      return 1 - hidden / (e[1] - e[0]);
    });
    expect(seen, `${width}x${height}`).toBeGreaterThan(0.5);
  }
});

test("every header control takes the pointer over its whole width, on the cover and after it", async ({ page }) => {
  await page.goto("/");
  const header = page.locator("[data-site-header]");
  const covered = () =>
    header.locator("a, button").evaluateAll((els) =>
      els
        .filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getBoundingClientRect().width > 0)
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return [0.15, 0.5, 0.85].some((part) => !el.contains(document.elementFromPoint(box.x + box.width * part, box.y + box.height / 2)));
        })
        .map((el) => (el.textContent ?? "").trim() || el.getAttribute("aria-label")),
    );
  await expect(header).toHaveAttribute("data-pill", "");
  await expect.poll(covered).toEqual([]);
  await page.evaluate(() => window.scrollTo({ top: innerHeight * 1.6, behavior: "instant" }));
  await expect(header).not.toHaveAttribute("data-pill", "");
  await expect.poll(covered).toEqual([]);
});
