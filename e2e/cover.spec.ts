import { SAMPLES, SAMPLE_ORDER } from "../lib/marketingSamples";
import { expect, isMobileProject, scrollToY, test } from "./fixtures";

// The cover: one photo, the name standing flat behind the skyline, one button, one glass card.
test("one filled button, and the header's own is filled only once the cover's is covered", async ({ page }, info) => {
  await page.goto("/");
  const cover = page.locator("#top");
  await expect(cover.locator(".mk-btn")).toHaveCount(1);
  await expect(cover.locator(".cover-word svg")).toBeVisible();
  const header = page.locator("[data-site-header]");
  await expect(header).toHaveAttribute("data-top", "");
  if (isMobileProject(info)) return;
  const filled = () => header.locator(".header-cta").evaluate((el) => getComputedStyle(el).backgroundColor === "rgb(212, 175, 55)");
  expect(await filled()).toBe(false);
  await page.evaluate(() => window.scrollTo({ top: innerHeight * 1.1, behavior: "instant" }));
  await expect.poll(filled).toBe(true);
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
  await expect(page.locator("[data-demo-card]")).toHaveAttribute("data-demo-goal", "rent_vs_buy");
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

test("the cover is flat layers, nothing is drawn on a canvas", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/", { waitUntil: "load" });
  for (const y of [150, 450, 700, 1200, 0]) await scrollToY(page, y, 200);
  await expect(page.locator("canvas")).toHaveCount(0);
  const layers = await page.locator(".cover-box").evaluate((box) => Array.from(box.children).map((el) => el.classList[0]));
  expect(layers).toEqual(["cover-sky", "cover-sun", "cover-word", "cover-city"]);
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

// The city is a cut-out: its own alpha says where a tower stands.
test("the towers stand beside the letters, not in front of them", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium-desktop", "geometry: once is enough");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[2560, 1080], [1920, 1080], [1600, 1200], [1440, 900], [1366, 640], [1280, 720], [1280, 600], [1024, 768], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/", { waitUntil: "load" });
    const hidden = await page.evaluate(async () => {
      const img = document.querySelector<HTMLImageElement>(".cover-city img")!;
      await img.decode();
      const box = img.getBoundingClientRect();
      const svg = document.querySelector<SVGSVGElement>(".cover-word svg")!;
      const word = svg.getBoundingClientRect();
      const w = Math.round(word.width), h = Math.round(word.height);
      const layer = () => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        return c.getContext("2d")!;
      };
      const city = layer();
      city.drawImage(img, box.x - word.x, box.y - word.y, box.width, box.height);
      const towers = city.getImageData(0, 0, w, h).data;
      const view = svg.viewBox.baseVal;
      return Array.from(svg.querySelectorAll("path")).map((path) => {
        const one = layer();
        one.scale(w / view.width, h / view.height);
        one.translate(-view.x, -view.y);
        one.fill(new Path2D(path.getAttribute("d")!));
        const ink = one.getImageData(0, 0, w, h).data;
        let all = 0, gone = 0;
        for (let i = 3; i < ink.length; i += 4) {
          if (ink[i] < 128) continue;
          all++;
          if (towers[i] > 128) gone++;
        }
        return Math.round((gone / all) * 100);
      });
    });
    expect(Math.max(...hidden), `${width}x${height}: ${hidden.join(" ")}`).toBeLessThanOrEqual(18);
  }
});

test("the glass card and the sun keep clear of the name and the headline", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium-desktop", "geometry: once is enough");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[2560, 1080], [1920, 1080], [1440, 900], [1366, 640], [1280, 720], [1280, 600], [1024, 768], [1024, 640]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const m = await page.evaluate(() => {
      const rect = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const word = rect(".cover-word svg"), card = rect(".cover-card"), sun = rect(".cover-sun"), h1 = rect("#hero-title span");
      const photo = document.querySelector<HTMLElement>(".cover-box")!.offsetWidth;
      const r = photo * 0.056, x = sun.x + sun.width / 2, y = sun.y + sun.height / 2;
      // The words themselves: the lines are blocks as wide as the column.
      const right = Math.max(
        ...Array.from(document.querySelectorAll("#hero-title span")).map((line) => {
          const words = document.createRange();
          words.selectNodeContents(line.firstChild!);
          return words.getBoundingClientRect().right;
        }),
      );
      const besideOrAbove = x - r >= right - 2 || y + r <= h1.top + 6;
      return { card: Math.round(card.top - word.bottom), besideOrAbove };
    });
    expect(m.card, `card under the name at ${width}x${height}`).toBeGreaterThanOrEqual(0);
    expect(m.besideOrAbove, `sun and headline at ${width}x${height}`).toBe(true);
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
  const link = page.locator('.cover-status a[href="#works-today"]');
  await page.getByRole("link", { name: "How the verdict is made" }).focus();
  for (let i = 0; i < 6 && !(await link.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport({ ratio: 1 });
});
