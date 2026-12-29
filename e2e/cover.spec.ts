import { SAMPLE_PRICES, SAMPLE_VALUATION } from "../lib/marketingValuation";
import { BOOK_DEMO, SEE_SAMPLE } from "../lib/plan";
import { expect, isMobileProject, scrollToY, test } from "./fixtures";

// The cover: one photo, the name standing flat in its sky, one main button, one glass card.
test("one main button, and the header's own is filled only once the cover's is covered", async ({ page }, info) => {
  await page.goto("/");
  const cover = page.locator("#top");
  await expect(cover.locator(".mk-btn--main")).toHaveCount(1);
  await expect(cover.locator(".cover-word svg")).toBeVisible();
  const header = page.locator("[data-site-header]");
  await expect(header).toHaveAttribute("data-top", "");
  if (isMobileProject(info)) return;
  // Navy while the bar stands on the light sky, ivory once it stands on the evening.
  const filled = () => header.locator(".header-cta").evaluate((el) => ["rgb(21, 36, 102)", "rgb(255, 250, 240)"].includes(getComputedStyle(el).backgroundColor));
  expect(await filled()).toBe(false);
  await page.evaluate(() => window.scrollTo({ top: innerHeight * 1.1, behavior: "instant" }));
  await expect.poll(filled).toBe(true);
});

test("the first screen says what Evalative is and who it is for", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Real Estate Software for Agencies/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Advanced real estate software for agencies\.\s*$/);
  await expect(page.getByText("For real estate agencies only")).toBeInViewport();
});

test("the cover stays while the first chapter slides over it, and the name becomes the logo", async ({ page }, info) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-name", "cover");
  // (Reached with the keyboard, the link shows itself: nav.css.)
  const logo = page.locator(".header-logo svg:visible").first();
  await expect(logo).toHaveCSS("opacity", "0");
  const at = (share: number) =>
    page.evaluate((share) => {
      const act = document.querySelector(".cover-act")!;
      const next = act.nextElementSibling!.getBoundingClientRect().top + scrollY;
      window.scrollTo({ top: next * share, behavior: "instant" });
      return new Promise<{ coverFoot: number; chapter: number; h: number }>((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() =>
            done({ coverFoot: document.querySelector("#top")!.getBoundingClientRect().bottom, chapter: act.nextElementSibling!.getBoundingClientRect().top, h: innerHeight }),
          ),
        ),
      );
    }, share);
  for (const share of [0.55, 0.75, 0.95]) {
    const m = await at(share);
    expect(Math.abs(m.coverFoot - m.h), `cover at ${share}`).toBeLessThanOrEqual(2);
    expect(m.chapter, `chapter at ${share}`).toBeLessThan(m.h);
  }
  await expect(html).toHaveAttribute("data-name", "menu");
  await expect(logo).toHaveCSS("opacity", "1");
  // Until it is small enough the travelling name keeps clear of the menu's links.
  if (isMobileProject(info)) return;
  const hits: string[] = [];
  for (let share = 0; share <= 0.6; share += 0.04) {
    await at(share);
    const hit = await page.evaluate(() => {
      const word = document.querySelector<HTMLElement>(".cover-word")!;
      if (getComputedStyle(word).opacity === "0") return "";
      const w = word.getBoundingClientRect();
      return Array.from(document.querySelectorAll<HTMLElement>("[data-site-header] nav a, [data-site-header] nav button"))
        .filter((el) => el.checkVisibility({ visibilityProperty: true }))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.left < w.right && r.right > w.left && r.bottom > w.top + 4;
        })
        .map((el) => el.textContent)
        .join(", ");
    });
    if (hit) hits.push(`${share.toFixed(2)}: ${hit}`);
  }
  expect(hits).toEqual([]);
});

test("the first screen always carries the large name, whatever the window", async ({ page }) => {
  // In a low window it begins close under the menu, and once had already faded there.
  for (const [width, height] of [[1440, 900], [1024, 640], [1000, 700], [960, 540], [932, 430], [844, 390], [667, 375], [800, 600], [768, 1024], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/", { waitUntil: "load" });
    await expect(page.locator(".cover-act")).toHaveAttribute("data-stays", "");
    await expect.poll(() => page.locator(".cover-word").evaluate((el) => Number(getComputedStyle(el).opacity)), { message: `${width}x${height}` }).toBe(1);
  }
});

test("with the keyboard on the logo, nothing else stands in its place", async ({ page }, info) => {
  test.skip(info.project.name.startsWith("webkit"), "Tab skips links in WebKit");
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cover-for")).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator(".header-logo")).toBeFocused();
  await expect(page.locator(".cover-for")).toBeHidden();
});

test("a press on a button the chapter half covers stays where it is, and counts", async ({ page }, info) => {
  test.skip(isMobileProject(info), "on a small phone the button is behind the menu before the chapter reaches it");
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cover-act")).toHaveAttribute("data-stays", "");
  await page.waitForTimeout(1200); // the button has come in
  const button = page.locator("#top .cover-button");
  // Until the chapter's edge lies over the lower third of the button.
  await expect(async () => {
    const by = await button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return document.querySelector(".cover-act")!.nextElementSibling!.getBoundingClientRect().top - (r.bottom - r.height / 3);
    });
    if (Math.abs(by) > 2) await scrollToY(page, (await page.evaluate(() => scrollY)) + by, 300);
    expect(Math.abs(by)).toBeLessThanOrEqual(2);
  }).toPass();
  const y = await page.evaluate(() => scrollY);
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
  await page.mouse.down();
  await page.waitForTimeout(120);
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(3);
  await page.mouse.up();
  await expect(page).toHaveURL(new RegExp(`${BOOK_DEMO.href}$`));
});

test("a control that gets the focus under the chapter comes back into view", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".cover-act")).toHaveAttribute("data-stays", "");
  await page.evaluate(() => window.scrollTo({ top: innerHeight * 1.2, behavior: "instant" }));
  await page.waitForTimeout(200);
  await page.locator("#top .cover-button").evaluate((el: HTMLElement) => el.focus({ preventScroll: true }));
  await expect
    .poll(() =>
      page.locator("#top .cover-button").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }),
    )
    .toBe(true);
});

test("the three price tabs change the price and its sentence, with the sample valuation's own figures", async ({ page }) => {
  await page.goto("/");
  const card = page.locator(".cover-card");
  await expect(card).toContainText(SAMPLE_VALUATION.range);
  await expect(card.locator(".cover-card__tabs label")).toHaveText(SAMPLE_PRICES.map(({ label }) => label));
  for (const { key, label, price, place } of [...SAMPLE_PRICES].reverse()) {
    await card.locator(`label[for="cover-price-${key}"]`).click();
    // The figure is in the DOM as text, with or without the rolling digits.
    await expect(card.locator(".cover-card__price .sr-only")).toHaveText(`${label}: ${price}`);
    await expect(card.locator(".cover-card__place")).toHaveText(place);
  }
});

test("switching prices does not move the card", async ({ page }, info) => {
  await page.goto("/");
  const card = page.locator(".cover-card");
  // The rolling digits are fetched when a mouse comes near, or with the first change.
  if (isMobileProject(info)) await card.locator(`label[for="cover-price-${SAMPLE_PRICES[0].key}"]`).tap();
  else await card.hover();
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
  for (const { key } of SAMPLE_PRICES) {
    await card.locator(`label[for="cover-price-${key}"]`).click();
    expect(await box()).toEqual(before);
  }
});

test("small phones: two headline lines, and the tabs stay in their track", async ({ page }, info) => {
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
    expect(m.lines, `${width}px`).toBe(2);
    expect(m.spill, `${width}px`).toBeLessThanOrEqual(0);
  }
});

test("the cover is flat layers, nothing is drawn on a canvas", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/", { waitUntil: "load" });
  for (const y of [150, 450, 700, 1200, 0]) await scrollToY(page, y, 200);
  await expect(page.locator("canvas")).toHaveCount(0);
  const layers = await page.locator(".cover-box").evaluate((box) => Array.from(box.children).map((el) => el.classList[0]));
  expect(layers).toEqual(["cover-city", "cover-word"]);
  expect(errors.filter((m) => !/clerk/i.test(m))).toEqual([]);
});

test("a browser that writes dates another way keeps the page", async ({ page }) => {
  // The sunrise under the cover once took the whole page down where en-CA dates read 12/21/2026 (ICU 72).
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
  await expect(page.locator(".cover-sunrise")).toBeHidden();
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the cover is an ordinary first screen: nothing moves, nothing stays, the logo is there", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(600);
    await expect(page.locator(".cover-act")).not.toHaveAttribute("data-stays", "");
    await expect(page.locator(".header-logo")).toBeVisible();
    expect(await page.locator(".cover-word path").first().evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    await expect(page.locator(".cover-word svg")).toBeVisible();
  });
});

test("the name stands in the open sky: over the towers, clear of the headline and the glass card", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium-desktop", "geometry: once is enough");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[2560, 1080], [1920, 1080], [1600, 1200], [1440, 900], [1366, 640], [1280, 720], [1280, 600], [1024, 768], [1024, 640], [820, 1180], [390, 844], [360, 640]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const m = await page.evaluate(() => {
      const rect = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const photo = rect(".cover-city img"), word = rect(".cover-word svg"), h1 = rect("#hero-title"), card = rect(".cover-card");
      const tallest = Number(getComputedStyle(document.querySelector(".cover")!).getPropertyValue("--towers"));
      const meets = (r: DOMRect) => r.top < word.bottom && r.bottom > word.top && r.left < word.right && r.right > word.left;
      return { over: Math.round(photo.top + photo.height * tallest - word.bottom), headline: meets(h1), card: meets(card), menu: Math.round(word.top - rect("[data-site-header] .header-row").bottom) };
    });
    const at = `${width}x${height}`;
    expect(m.over, `letters over the tallest tower at ${at}`).toBeGreaterThanOrEqual(-4);
    expect(m.headline, `headline at ${at}`).toBe(false);
    expect(m.card, `card at ${at}`).toBe(false);
    expect(m.menu, `menu at ${at}`).toBeGreaterThanOrEqual(0);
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
  await expect(header).toHaveAttribute("data-top", "");
  await expect.poll(covered).toEqual([]);
  await page.evaluate(() => window.scrollTo({ top: innerHeight * 1.6, behavior: "instant" }));
  await expect(header).not.toHaveAttribute("data-top", "");
  await expect.poll(covered).toEqual([]);
});

test("the status line under the first screen comes into view for the keyboard", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a keyboard");
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cover-act[data-stays]")).toBeAttached();
  const link = page.locator('.cover-status a[href="#faq"]');
  await page.locator("#top").getByRole("link", { name: SEE_SAMPLE.label }).focus();
  for (let i = 0; i < 6 && !(await link.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport({ ratio: 1 });
});
