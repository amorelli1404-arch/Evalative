import type { Page } from "@playwright/test";
import { CHAPTER_IDS, expect, isMobileProject, scrollIntoChapter, test } from "./fixtures";

// T4: header chapter label, its list of chapters, the menu and the segmented bar below 1280px.
test.beforeEach(({}, info) => {
  test.skip(!isMobileProject(info), "mobile only");
});

const label = (page: Page) => page.locator("[data-chapter-label]");
const list = (page: Page) => page.locator("#chapter-list");

test("the chapter label opens the six chapters, with the current one marked", async ({ page }) => {
  await page.goto("/");
  await scrollIntoChapter(page, "dashboard", 300);
  await expect(label(page)).toHaveText(/02\/06\s*·\s*The dashboard/);
  await expect(label(page)).toHaveAttribute("aria-expanded", "false");
  expect((await label(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await label(page).click();
  await expect(list(page)).toBeVisible();
  await expect(label(page)).toHaveAttribute("aria-expanded", "true");
  // The short list, not the whole menu.
  await expect(page.locator("#mobile-menu")).toHaveCount(0);
  const rows = list(page).locator("ol a");
  await expect(rows).toHaveCount(CHAPTER_IDS.length);
  expect(await rows.evaluateAll((els) => els.map((el) => el.getAttribute("href")))).toEqual(CHAPTER_IDS.map((id) => `#${id}`));
  await expect(list(page).locator("[aria-current]")).toHaveCount(1);
  await expect(list(page).locator('[aria-current="location"]')).toHaveAttribute("href", "#dashboard");
  await expect(list(page).locator('[aria-current="location"]')).toBeFocused();
  for (const height of await list(page).locator("a").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))) expect(height).toBeGreaterThan(43.9); // 44, less what the slide rounds off
  await expect(page.locator("[data-chapter-bar] [data-bar-segment]")).toHaveCount(CHAPTER_IDS.length);

  await rows.first().click();
  await expect(list(page)).toHaveCount(0);
  await expect(page).toHaveURL(/#our-purpose$/);
  await expect.poll(() => page.evaluate(() => document.activeElement?.id), { timeout: 8000 }).toBe("our-purpose-title");
});

test("Previous and Next move one chapter at a time, and each end of the page has only the other one", async ({ page }) => {
  await page.goto("/");
  await scrollIntoChapter(page, "dashboard", 300);
  const step = (way: "previous" | "next") => list(page).locator(`[data-chapter-step="${way}"]`);
  await label(page).click();
  await expect(step("previous")).toHaveAccessibleName(/^Previous\s*: Our purpose$/);
  await expect(step("next")).toHaveAccessibleName(/^Next\s*: The 3D flight$/);
  await step("next").click();
  await expect(list(page)).toHaveCount(0);
  await expect(label(page)).toHaveText(/03\/06/, { timeout: 8000 });
  await expect.poll(() => page.evaluate(() => document.activeElement?.id), { timeout: 8000 }).toBe("flight-title");

  await scrollIntoChapter(page, "our-purpose", 300);
  await label(page).click();
  await expect(step("previous")).toHaveCount(0);
  await expect(step("next")).toBeVisible();
  await page.keyboard.press("Escape");
  await scrollIntoChapter(page, "faq", 300);
  await label(page).click();
  await expect(step("previous")).toBeVisible();
  await expect(step("next")).toHaveCount(0);
});

test("the chapter list closes on Escape, on a press outside, and when the menu opens", async ({ page }) => {
  await page.goto("/");
  await scrollIntoChapter(page, "dashboard", 300);
  await label(page).click();
  await expect(list(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(label(page)).toBeFocused();

  await label(page).click();
  await expect(list(page)).toBeVisible();
  const { width, height } = page.viewportSize()!;
  const y = await page.evaluate(() => scrollY);
  await page.locator("#dashboard").evaluate((el) => el.addEventListener("click", (e) => e.preventDefault(), { capture: true }));
  await page.mouse.click(width - 4, height - 6);
  await expect(list(page)).toHaveCount(0);
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(4);

  await label(page).click();
  await expect(list(page)).toBeVisible();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.locator("#mobile-menu")).toBeVisible();
  await expect(list(page)).toHaveCount(0);
  await expect(page.locator("#mobile-menu .menu-row")).toHaveText(["Our purpose", "Dashboard", "3D flight", "Pricing", "Questions", "About"]);
  await label(page).click();
  await expect(list(page)).toBeVisible();
  await expect(page.locator("#mobile-menu")).toHaveCount(0);
});

for (const width of [320, 360]) {
  test(`the chapter label and its list fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/");
    await scrollIntoChapter(page, "agency", 300); // the longest name
    await label(page).click();
    await expect(list(page)).toBeVisible();
    const cut = await page.locator(".header-label__name").evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(cut).toBe(false);
    const { left, right } = await list(page).evaluate((el) => el.getBoundingClientRect().toJSON());
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const width of [1200, 900]) {
  test(`menu-button header and no rail at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
    await expect(page.locator("[data-progress-rail]")).toBeHidden();
  });
}

// The menu is light over the morning sky and dark over the evening: its main button is filled the other way round.
test("Book a demo stands out from the open menu, by day and by night", async ({ page }, info) => {
  test.skip(!isMobileProject(info), "phones");
  await page.goto("/", { waitUntil: "load" });
  for (const place of ["cover", "pricing"] as const) {
    if (place === "pricing") await scrollIntoChapter(page, "pricing", 300);
    await page.getByRole("button", { name: "Open menu" }).click();
    const button = page.locator("#mobile-menu .menu-button--filled");
    await expect(button).toHaveText("Book a demo");
    const contrast = await button.evaluate((el) => {
      const light = (color: string) => {
        const [r, g, b] = color.match(/[\d.]+/g)!.map((c) => (Number(c) / 255 <= 0.03928 ? Number(c) / 255 / 12.92 : ((Number(c) / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const between = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
      const own = getComputedStyle(el);
      let sheet = el.parentElement!;
      while (getComputedStyle(sheet).backgroundColor === "rgba(0, 0, 0, 0)") sheet = sheet.parentElement!;
      return { ground: between(own.backgroundColor, getComputedStyle(sheet).backgroundColor), text: between(own.color, own.backgroundColor) };
    });
    expect(contrast.ground, place).toBeGreaterThan(3);
    expect(contrast.text, place).toBeGreaterThan(4.5);
    await page.keyboard.press("Escape");
  }
});
