import { CHAPTER_IDS, expect, isMobileProject, scrollToY, test } from "./fixtures";
import type { Page } from "@playwright/test";

// T9: the text of the whole site stands on photographs. Every visible text, and the progress rail
// beside it, is measured against the pixels actually behind it: WCAG AA (4.5:1, large text 3:1) on
// the worst 5% of each text box. Final state, no reveal mid-flight, unless a test says otherwise.
const still = { contextOptions: { reducedMotion: "reduce" } } as const;

const ROOTS = "main, [data-progress-rail]";
/** Texts measured since the page was opened: a walk that finds none has not measured anything. */
let measured = 0;
test.beforeEach(() => {
  measured = 0;
});
/** Hides the text for the picture of what is behind it. */
const HIDE_TEXT =
  ".measure-bg :is(main, [data-progress-rail]) *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;text-shadow:none!important}" +
  // Always off: WebKit otherwise still reports the hidden text's transparent colour on the next reading.
  ":is(main, [data-progress-rail]) *{transition:none!important}" +
  // The way back to the top and the invitation to the tour float over the page, and the dev server has a badge of its own.
  ".to-top, .invite, nextjs-portal{display:none!important}";

type Box = { text: string; x: number; y: number; w: number; h: number; lum: number; need: number };

async function measure(page: Page, roots = ROOTS, header = 76): Promise<string[]> {
  const boxes = await page.evaluate(({ roots, header }) => {
    const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const out: { text: string; x: number; y: number; w: number; h: number; lum: number; need: number }[] = [];
    for (const root of Array.from(document.querySelectorAll(roots))) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const el = n.parentElement;
        if (!el || !n.textContent?.trim() || el.closest("noscript, .sr-only, [inert], [aria-disabled=true]:not([aria-expanded]), details:not([open]) > :not(summary)")) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.clipPath === "inset(50%)") continue; // clipped away: words for screen readers beside a drawn mark
        let shown = 1;
        for (let p: Element | null = el; p; p = p.parentElement) shown *= Number(getComputedStyle(p).opacity);
        if (shown < 0.9) continue;
        if (cs.color === "rgba(0, 0, 0, 0)") throw new Error(`transparent text colour read for "${n.textContent.trim().slice(0, 40)}"`);
        const [r, g, b] = (/rgba?\(([^)]+)\)/.exec(cs.color)?.[1] ?? "0,0,0").split(/[ ,/]+/).filter(Boolean).map(Number);
        const size = parseFloat(cs.fontSize);
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const q of Array.from(range.getClientRects())) {
          // Clipped (a closed FAQ answer) or covered text is not on screen.
          const hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
          if (!hit || !(hit.contains(el) || el.contains(hit))) continue;
          if (q.width < 3 || q.height < 3 || q.top < header || q.bottom > innerHeight || q.left < 0 || q.right > innerWidth) continue;
          out.push({
            text: n.textContent.trim().slice(0, 40),
            x: q.left, y: q.top, w: q.width, h: q.height,
            lum: 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b),
            need: size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5,
          });
        }
      }
    }
    document.documentElement.classList.add("measure-bg");
    return out;
  }, { roots, header });
  measured += boxes.length;
  const png = (await page.screenshot({ scale: "css" })).toString("base64");
  return page.evaluate(async ({ boxes, png }: { boxes: Box[]; png: string }) => {
    document.documentElement.classList.remove("measure-bg");
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0);
    const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const bad: string[] = [];
    for (const b of boxes) {
      const d = ctx.getImageData(Math.round(b.x), Math.round(b.y), Math.max(1, Math.round(b.w)), Math.max(1, Math.round(b.h))).data;
      const lum: number[] = [];
      for (let k = 0; k < d.length; k += 4) lum.push(0.2126 * lin(d[k]) + 0.7152 * lin(d[k + 1]) + 0.0722 * lin(d[k + 2]));
      lum.sort((p, q) => p - q);
      const ratio = (bg: number) => (Math.max(bg, b.lum) + 0.05) / (Math.min(bg, b.lum) + 0.05);
      const worst = Math.min(ratio(lum[Math.floor(lum.length * 0.05)]), ratio(lum[Math.floor(lum.length * 0.95)]));
      if (worst < b.need) bad.push(`"${b.text}" ${worst.toFixed(2)}:1 (needs ${b.need}) at y ${Math.round(b.y)}`);
    }
    return bad;
  }, { boxes, png });
}

/** The rail re-samples its tone in a timer. A reading during a switch compares the old text with the new backing, so it is taken again. */
async function weakText(page: Page): Promise<string[]> {
  const railState = () =>
    page.evaluate(() => {
      const rail = document.querySelector("[data-progress-rail]");
      const backing = rail?.querySelector("[data-rail-backing]");
      return rail && backing ? `${rail.getAttribute("data-tone")} ${getComputedStyle(backing).backgroundColor} ${getComputedStyle(rail).opacity}` : "";
    });
  for (let attempt = 0; ; attempt++) {
    const before = await railState();
    const bad = await measure(page);
    if (before === (await railState()) || attempt === 4) return bad;
    await page.waitForTimeout(250);
  }
}

/** Every text from `top` to `top + height`, a good half screen at a time. */
async function walk(page: Page, selector: string): Promise<string[]> {
  const box = () => page.locator(selector).first().evaluate((el) => ({ top: el.getBoundingClientRect().top + scrollY, height: el.getBoundingClientRect().height, vh: innerHeight }));
  await scrollToY(page, (await box()).top, 100);
  // Let the lazy photos arrive before measuring on them. A fresh build encodes them on the first request.
  await expect
    .poll(() => page.locator(`${selector} picture img`).evaluateAll((all) => all.filter((e) => e.getClientRects().length > 0 && e.getBoundingClientRect().top < innerHeight * 1.5).every((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth > 0)), { timeout: 40_000 })
    .toBe(true);
  const bad: string[] = [];
  const { top, height, vh } = await box();
  for (let y = -vh * 0.4; y < height; y += vh * 0.55) {
    await scrollToY(page, top + y, 380); // the rail samples its tone every 120 ms, then renders
    bad.push(...(await weakText(page)));
  }
  expect(measured).toBeGreaterThan(5);
  return Array.from(new Set(bad));
}

test.describe("in its final state", () => {
  test.use(still);

  for (const id of CHAPTER_IDS) {
    test(`every text in "${id}" keeps AA contrast`, async ({ page }) => {
      await page.goto("/", { waitUntil: "load" });
      await page.addStyleTag({ content: HIDE_TEXT });
      expect(await walk(page, `#${id}`)).toEqual([]);
    });
  }

  for (const [row, photo] of [["renovate", "kitchen"], ["sell", "farmhouse"], ["buy", "facade"]] as const) {
    test(`every text on "${row}" keeps AA contrast, opened and started`, async ({ page }) => {
      await page.goto("/", { waitUntil: "load" });
      await page.addStyleTag({ content: HIDE_TEXT });
      const choice = page.locator(`[data-decision-row="${row}"]`);
      const top = await page.locator("#decisions").evaluate((el) => el.getBoundingClientRect().top + scrollY);
      await scrollToY(page, top, 400);
      if ((await choice.getAttribute("data-open")) === null) await choice.getByRole("button").click();
      await page.waitForTimeout(700);
      expect(await weakText(page)).toEqual([]);
      await choice.getByRole("link").click();
      await expect(page.locator("#decisions [data-chapter-backdrop]")).toHaveAttribute("data-chapter-backdrop", photo);
      await page.waitForTimeout(900);
      expect(await weakText(page)).toEqual([]);
    });
  }

  for (const path of ["/pricing", "/about", "/faq", "/privacy", "/terms", "/contact-sales", "/property-report", "/sign-in", "/no-such-page"]) {
    test(`every text on ${path} keeps AA contrast`, async ({ page }) => {
      await page.goto(path, { waitUntil: "load" });
      await page.addStyleTag({ content: HIDE_TEXT });
      // The long explanations of /pricing are in folds.
      await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>("main .fold--large").forEach((fold) => (fold.open = true)));
      expect(await walk(page, "main")).toEqual([]);
    });
  }
});

test("the three steps on /about keep AA contrast while the scene holds still", async ({ page }, info) => {
  test.skip(isMobileProject(info), "the scene holds still from 1024px");
  await page.goto("/about", { waitUntil: "load" });
  await page.addStyleTag({ content: HIDE_TEXT });
  const { top, vh } = await page.locator("#how-it-works").evaluate((el) => ({ top: el.getBoundingClientRect().top + scrollY, vh: innerHeight }));
  await scrollToY(page, top - vh * 0.5, 900); // the title's entrance
  for (const [at, step] of [[0.12, "Tell us about the home."], [0.5, "We do the math."], [0.88, "You get a clear answer."]] as const) {
    await scrollToY(page, top + vh * at, 1100);
    await expect(page.locator(".method-steps [aria-current=step]")).toContainText(step);
    expect(await weakText(page)).toEqual([]);
  }
});

test("the words on the flight's button keep AA contrast while the photo moves in", async ({ page }, info) => {
  test.skip(isMobileProject(info), "a mouse");
  await page.goto("/", { waitUntil: "load" });
  await page.addStyleTag({ content: HIDE_TEXT });
  for (const [width, height] of [[1440, 900], [1920, 1080], [1024, 768], [820, 1180], [844, 390]] as const) {
    await page.setViewportSize({ width, height });
    await scrollToY(page, await page.locator(".flight-button").evaluate((el) => el.getBoundingClientRect().bottom + scrollY - innerHeight), 900);
    await expect.poll(() => page.locator(".flight-button img").evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { timeout: 40_000 }).toBe(true);
    await page.mouse.move(2, 80);
    await page.locator(".flight-button").hover({ position: { x: width / 2, y: 60 } });
    for (const wait of [150, 500, 2300]) {
      await page.waitForTimeout(wait);
      expect(await measure(page, "#flight"), `${width}x${height}`).toEqual([]);
    }
  }
  expect(measured).toBeGreaterThan(14);
});

// The cover's small text stands straight on the photo, with no veil: corners, headline, link and the glass card.
test.describe("the cover", () => {
  test.use(still);
  for (const [width, height] of [[1440, 900], [1920, 1080], [1280, 720], [1024, 768], [820, 1180], [390, 844], [375, 667], [360, 640], [320, 568], [844, 390], [480, 270], [320, 256]] as const) {
    test(`every text on the cover keeps AA contrast at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/", { waitUntil: "load" });
      await page.addStyleTag({ content: ".measure-bg .cover *{color:transparent!important;text-decoration-color:transparent!important}.cover *{transition:none!important}" +
          // The corner's lines come with motion only; here they are measured too, without the menu on them.
          "[data-site-header]{display:none!important}.cover-corners{display:block!important}" });
      await expect.poll(() => page.locator("#top .cover-box img").evaluateAll((all) => all.length === 1 && all.every((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0))).toBe(true);
      expect(await measure(page, ".cover", 0)).toEqual([]);
      expect(measured).toBeGreaterThan(1); // the button and the link at the very least
    });
  }
});

// The last page: links, facts and small print straight on the night sky and the water.
test.describe("the last page", () => {
  test.use(still);
  for (const [width, height] of [[1440, 900], [1920, 1080], [1280, 600], [1024, 768], [820, 1180], [390, 844], [320, 568], [844, 390]] as const) {
    test(`every text on the last page keeps AA contrast at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/", { waitUntil: "load" });
      await page.addStyleTag({ content: HIDE_TEXT + ".measure-bg .last *{color:transparent!important;text-decoration-color:transparent!important}.last *{transition:none!important}" });
      const { top, end } = await page.locator(".last").evaluate((el) => ({ top: el.getBoundingClientRect().top + scrollY, end: document.documentElement.scrollHeight - innerHeight }));
      await scrollToY(page, top, 200);
      await expect.poll(() => page.locator(".house img").evaluateAll((all) => all.length === 2 && all.every((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0)), { timeout: 40_000 }).toBe(true);
      const bad: string[] = [];
      for (let y = top - height * 0.5; ; y += height * 0.5) {
        await scrollToY(page, Math.min(y, end), 250);
        bad.push(...(await measure(page, ".last")));
        if (y >= end) break;
      }
      expect(Array.from(new Set(bad))).toEqual([]);
      expect(measured).toBeGreaterThan(30);
    });
  }
});
