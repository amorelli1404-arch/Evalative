import { expect, scrollToY, test } from "./fixtures";
import type { Page } from "@playwright/test";

// T9: the chapter photos show through behind the text (globals.css "Chapter photo backdrops").
// Every visible text in those chapters, and the progress rail over them, is measured against the
// pixels actually behind it: WCAG AA (4.5:1, large text 3:1) on the worst 5% of each text box.
test.use({ contextOptions: { reducedMotion: "reduce" } }); // final state: no reveal mid-flight

type Box = { text: string; x: number; y: number; w: number; h: number; lum: number; need: number };

async function measure(page: Page, roots = ".chapter--photo, .ink-glow, [data-progress-rail]", header = 76): Promise<string[]> {
  const boxes = await page.evaluate(({ roots, header }) => {
    const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const out: { text: string; x: number; y: number; w: number; h: number; lum: number; need: number }[] = [];
    for (const root of Array.from(document.querySelectorAll(roots))) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const el = n.parentElement;
        if (!el || !n.textContent?.trim() || el.closest("noscript, .sr-only, [aria-disabled=true]")) continue;
        // Of a drum (DrumNumber) only the face that is turned to the reader counts.
        const face = el.closest(".drums__face");
        if (face) {
          const v = (name: string) => Number(getComputedStyle(face).getPropertyValue(name));
          if (v("--at") % 10 !== v("--n")) continue;
        }
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden") continue;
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
          // A line box is taller than its figure: on a drum it would take in the dark slot around the ring.
          // The figures stand in the middle of the window, so that band is what counts.
          const slot = el.closest(".drums__frame")?.querySelector(".drums__window")?.getBoundingClientRect();
          const top = slot ? slot.top + slot.height * 0.2 : q.top;
          const tall = slot ? slot.height * 0.6 : q.height;
          // And a point is wider than the gap it stands in: its own box, not the rings beside it.
          const own = slot ? el.getBoundingClientRect() : q;
          const x = Math.max(q.left, own.left);
          const w = Math.min(q.right, own.right) - x;
          if (q.width < 3 || q.height < 3 || q.top < header || q.bottom > innerHeight || q.left < 0 || q.right > innerWidth) continue;
          out.push({
            text: n.textContent.trim().slice(0, 40),
            x, y: top, w, h: tall,
            lum: 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b),
            need: size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5,
          });
        }
      }
    }
    document.documentElement.classList.add("measure-bg");
    return out;
  }, { roots, header });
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

test("every text over a chapter photo keeps AA contrast", async ({ page }) => {
  test.slow();
  await page.goto("/", { waitUntil: "load" });
  await page.addStyleTag({
    content:
      ".measure-bg :is(.chapter--photo, .ink-glow, [data-progress-rail]) *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;text-shadow:none!important}" +
      // Always off: WebKit otherwise still reports the hidden text's transparent colour on the next reading.
      ":is(.chapter--photo, .ink-glow, [data-progress-rail]) *{transition:none!important}" +
      // The way back to the top floats over the page while one scrolls up. It is not what the text stands on.
      ".to-top{display:none!important}",
  });
  const chapters = page.locator(".chapter--photo");
  expect(await chapters.count()).toBe(6);
  const bad: string[] = [];
  for (let i = 0; i < 6; i++) {
    const { id, top, height, vh } = await chapters.nth(i).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { id: el.id, top: r.top + scrollY, height: r.height, vh: innerHeight };
    });
    // Let the lazy photo arrive before measuring on it.
    await scrollToY(page, top, 100);
    await expect.poll(() => chapters.nth(i).locator(".chapter-backdrop img").evaluateAll((els) => els.every((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth > 0)), { timeout: 40_000 }).toBe(true); // a fresh build encodes it on first request
    for (let y = -vh * 0.4; y < height; y += vh * 0.55) {
      await scrollToY(page, top + y, 380); // the rail samples its tone every 120 ms, then renders
      for (const b of await weakText(page)) bad.push(`${id}: ${b}`);
    }
  }
  // 01's ink end card, with its gold light and grain.
  const end = await page.locator("#tours-end").evaluate((el) => ({ top: el.getBoundingClientRect().top + scrollY, height: el.getBoundingClientRect().height, vh: innerHeight }));
  for (let y = -end.vh * 0.2; y < end.height; y += end.vh * 0.55) {
    await scrollToY(page, end.top + y, 380);
    for (const b of await weakText(page)) bad.push(`tours-end: ${b}`);
  }
  // 02's other two photos.
  for (const [row, photo] of [["sell", "farmhouse"], ["buy", "living"]]) {
    await page.locator(`[data-decision-row="${row}"] a`).focus();
    await expect(page.locator("#decisions [data-chapter-backdrop]")).toHaveAttribute("data-chapter-backdrop", photo);
    const top = await page.locator("#decisions").evaluate((el) => el.getBoundingClientRect().top + scrollY);
    await scrollToY(page, top, 600);
    for (const b of await weakText(page)) bad.push(`decisions/${photo}: ${b}`);
  }
  expect(Array.from(new Set(bad))).toEqual([]);
});

// The cover's small text stands straight on the photo, with no veil: corners, headline, link and the glass card.
for (const [width, height] of [[1440, 900], [1920, 1080], [1280, 720], [1024, 768], [820, 1180], [390, 844], [375, 667], [360, 640], [320, 568], [844, 390]] as const) {
  test(`every text on the cover keeps AA contrast at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/", { waitUntil: "load" });
    await page.addStyleTag({ content: ".measure-bg .cover *{color:transparent!important;text-decoration-color:transparent!important}.cover *{transition:none!important}" });
    await expect.poll(() => page.locator("#top [data-hero-photo] img, #top img").first().evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0)).toBe(true);
    expect(await measure(page, ".cover", 0)).toEqual([]);
  });
}
