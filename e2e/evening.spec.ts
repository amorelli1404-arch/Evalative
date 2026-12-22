import type { Page } from "@playwright/test";
import { expect, isMobileProject, scrollElementToTop, scrollToY, test } from "./fixtures";

// The evening: drums, gauge, tape, the sheet that turns, the houses of cubes and the way back up.

const figure = (page: Page) => page.locator("#verdict-panel .drums > .sr-only").first();

/** Without WebGL2 the storm does not start: these tests are about the page, not about a software renderer. */
const noWebgl = (page: Page) =>
  page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === "webgl2" ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof get;
  });

test("each verdict stands on the drums, and the tape beside it ends on the same figure", async ({ page }) => {
  await noWebgl(page);
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#verdict-panel", 140);
  for (const id of ["renovation_evaluation", "sell_vs_rent", "rent_vs_buy"]) {
    await page.locator(`#verdict-tab-${id}`).click();
    await expect(page.locator("#verdict-panel")).toHaveAttribute("aria-labelledby", `verdict-tab-${id}`);
    await expect
      .poll(async () => {
        const card = (await figure(page).textContent())!.replace("+", "");
        const tape = await page.locator("#verdict .tape li:last-child .tape__figure").evaluate((el) => el.lastChild!.textContent);
        return card === tape;
      })
      .toBe(true);
  }
  await page.locator("#verdict-tab-thin_data").click();
  await expect(page.locator("#verdict .tape li")).toHaveCount(0);
  await expect(page.locator("#verdict-panel .seal")).toHaveCount(0);
  await expect(page.locator("#verdict-panel .dial")).toHaveCount(0);
});

// Where no depth is drawn (print, this suite's WebKit) the faces of a drum are painted in their z-order:
// the digit must be on top, or a price reads as another price.
for (const path of ["/", "/pricing"]) {
  test(`every drum on ${path} has its own digit on top`, async ({ page }) => {
    await noWebgl(page);
    await page.goto(path, { waitUntil: "load" });
    const wrong = await page.locator(".drums").evaluateAll((all) =>
      all.flatMap((el) => {
        const onTop = Array.from(el.querySelectorAll(".drums__drum")).map((drum) => {
          const faces = Array.from(drum.children).map((f, i) => ({ text: f.textContent ?? "", z: Number(getComputedStyle(f).zIndex) || 0, i }));
          return faces.sort((p, q) => q.z - p.z || q.i - p.i)[0].text;
        });
        const written = Array.from(el.querySelectorAll<HTMLElement>(".drums__drum")).map((d) => String(Number(d.style.getPropertyValue("--at")) % 10));
        return onTop.join("") === written.join("") ? [] : [`${onTop.join("")} instead of ${written.join("")}`];
      }),
    );
    expect(await page.locator(".drums__drum").count()).toBeGreaterThan(3);
    expect(wrong).toEqual([]);
  });
}

test("the sheet always comes back face up, also when one changes one's mind halfway", async ({ page }) => {
  await noWebgl(page);
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#verdict-panel", 140);
  const wide = () => page.locator("#verdict-panel").evaluate((el) => el.getBoundingClientRect().width);
  const before = await wide();
  for (const id of ["sell_vs_rent", "thin_data", "rent_vs_buy", "renovation_evaluation", "sell_vs_rent"]) {
    await page.locator(`#verdict-tab-${id}`).dispatchEvent("click");
    await page.waitForTimeout(70);
  }
  await expect.poll(wide, { timeout: 5000 }).toBeGreaterThan(before * 0.98);
  await expect(figure(page)).toHaveText("+$82,986");
  await expect.poll(() => page.locator("#verdict-panel").evaluate((el) => el.closest<HTMLElement>("[style*=preserve-3d]")!.getAnimations().length)).toBe(0);
});

test("no WebGL: the still pictures of the houses stand in their places", async ({ page }) => {
  await noWebgl(page);
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("html")).toHaveClass(/voxels-off/, { timeout: 15_000 });
  // Stop at every house, as a person does: the pictures are lazy, and Safari skips those one races past.
  const slots = page.locator(".house-slot");
  const count = await slots.count();
  expect(count).toBeGreaterThan(10);
  for (let i = 0; i < count; i++) {
    const slot = slots.nth(i);
    if (!(await slot.evaluate((el) => el.getClientRects().length > 0))) continue;
    await slot.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight / 3, behavior: "instant" }));
    const picture = () =>
      slot.locator("img").evaluate((img: HTMLImageElement) => (img.complete && img.naturalWidth > 0 && getComputedStyle(img).display !== "none" ? "shown" : `missing ${img.getAttribute("src")}`));
    await expect.poll(picture, { timeout: 15_000 }).toBe("shown");
  }
});

test("the canvas of the storm is never in the way", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const storm = page.locator(".storm");
  await expect(storm).toHaveCount(1);
  await expect(storm).toHaveAttribute("aria-hidden", "true");
  expect(await storm.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
});

test("back to top: appears after the cover, goes up and hands focus to the headline", async ({ page }) => {
  await noWebgl(page);
  await page.goto("/", { waitUntil: "load" });
  const button = page.locator(".to-top");
  await expect(button).toHaveAttribute("data-shown", "false");
  await scrollElementToTop(page, "#pricing", 0);
  // Below 1400px it comes when one turns back, so that it never lies over what one reads.
  if (await page.evaluate(() => innerWidth < 1400)) await expect(button).toHaveAttribute("data-shown", "false");
  await page.evaluate(() => scrollBy({ top: -120, behavior: "instant" as ScrollBehavior }));
  await expect(button).toHaveAttribute("data-shown", "true");
  await page.getByRole("button", { name: "Back to top" }).click();
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 8000 }).toBeLessThan(2);
  await expect(page.locator("#hero-title")).toBeFocused();
});

test("nothing makes the page wider than the window", async ({ page }, info) => {
  await noWebgl(page);
  for (const width of isMobileProject(info) ? [320, 390, 430] : [820, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/", { waitUntil: "load" });
    await scrollToY(page, 2000);
    const over = await page.evaluate(() => {
      window.scrollTo({ left: 400, top: scrollY, behavior: "instant" as ScrollBehavior });
      return { x: scrollX, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect({ width, ...over }).toEqual({ width, x: 0, wide: 0 });
  }
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("figures, gauge and tape are final at once, and the sheet changes without turning", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await scrollElementToTop(page, "#verdict-panel", 140, 60);
    await expect(figure(page)).toHaveText("108%", { timeout: 1000 });
    await expect(page.locator("#verdict-panel .seal")).toBeVisible();
    expect(await page.locator("#verdict .tape__strip").evaluate((el) => getComputedStyle(el).transform)).toBe("none");
    await page.locator("#verdict-tab-rent_vs_buy").click();
    await expect(figure(page)).toHaveText("+$48,171", { timeout: 1000 });
    expect(await page.evaluate(() => document.querySelector(".storm canvas")!.checkVisibility({ checkVisibilityCSS: true } as CheckVisibilityOptions))).toBe(false);
  });
});
