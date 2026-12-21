import type { Page, Response } from "@playwright/test";
import { expect, isMobileProject, scrollThrough, test } from "./fixtures";

// T13: priority only on the hero, lazy elsewhere, AVIF byte budgets, sharp chapter photos.
async function checkImages(page: Page, dpr: number) {
  const avif: { w: number; bytes: number; url: string }[] = [];
  const pending: Promise<void>[] = [];
  page.on("response", (res: Response) => {
    const url = res.url();
    if (!url.includes("/_next/image")) return;
    if (!(res.headers()["content-type"] ?? "").includes("image/avif")) return;
    const w = Number(new URL(url).searchParams.get("w"));
    pending.push(
      res
        .body()
        .then((b) => void avif.push({ w, bytes: b.length, url }))
        .catch(() => undefined),
    );
  });
  await page.goto("/", { waitUntil: "load" });

  expect(await page.locator('img[fetchpriority="high"]').count()).toBe(1);
  expect(await page.locator('img[fetchpriority="high"]').evaluate((img) => Boolean(img.closest("#top")))).toBe(true);
  const notLazy = await page.locator("main img").evaluateAll((imgs) =>
    imgs.filter((img) => img.getAttribute("fetchpriority") !== "high" && img.getAttribute("loading") !== "lazy").map((img) => img.outerHTML.slice(0, 120)),
  );
  expect(notLazy).toEqual([]);

  await scrollThrough(page, 300, 150);
  await page.waitForTimeout(1500);
  await Promise.all(pending);
  for (const a of avif) {
    const budget = a.w <= 828 ? 80_000 : a.w <= 1920 ? 160_000 : 240_000;
    expect(a.bytes, `${a.url} is ${a.bytes} bytes`).toBeLessThanOrEqual(budget);
  }

  // Sharpness: the chosen srcset width covers the drawn width at this DPR,
  // capped at the master's own width (next/image never enlarges; e.g. the
  // 06 portrait master is 1200 px wide by spec, so a 3x phone cannot get more).
  const soft = await page.evaluate(async (ratio) => {
    const masterWidth = async (src: string) => {
      const probe = new Image();
      probe.src = `/_next/image?url=${encodeURIComponent(src)}&w=3840&q=60`;
      await probe.decode().catch(() => undefined);
      return probe.naturalWidth || Infinity;
    };
    const out: string[] = [];
    for (const img of Array.from(document.querySelectorAll<HTMLImageElement>("[data-photo] img"))) {
      if (!img.currentSrc || !img.naturalWidth) continue;
      const box = img.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) continue;
      const m = /[?&]w=(\d+)/.exec(img.currentSrc);
      if (!m) continue;
      const w = Number(m[1]);
      const src = decodeURIComponent(/[?&]url=([^&]+)/.exec(img.currentSrc)?.[1] ?? "");
      // The served file is never wider than the master; the largest srcset entry is 3840.
      const natural = img.naturalWidth / img.naturalHeight;
      const drawn = Math.max(box.width, box.height * natural);
      // 02's mobile rows request ≈2× their drawn width on purpose (sizes 128vw, §5.3 byte budget
      // on 3× phones), so their sharpness target is the sizes cap, not the full cover-crop width.
      const row = img.closest('[data-photo-variant="row"]') !== null && window.innerWidth < 1024;
      const target = row ? Math.min(drawn, 1.28 * window.innerWidth) : drawn;
      const need = Math.min(0.9 * target * ratio, 3840);
      if (w < need && w < (await masterWidth(src))) out.push(`${src} w=${w} needs ${Math.round(need)}`);
    }
    return out;
  }, dpr);
  expect(soft).toEqual([]);
}

test("images: priority, lazy, byte budgets, sharpness", async ({ page, browser, browserName }, info) => {
  test.skip(browserName === "webkit", "AVIF budgets and currentSrc are measured in Chromium");
  if (isMobileProject(info)) {
    await checkImages(page, 3);
    return;
  }
  // Desktop at DPR 2.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.route(/^https?:\/\/(?!localhost[:/])[^/]*clerk[^/]*\//i, (r) => r.abort());
  const p = await ctx.newPage();
  await checkImages(p, 2);
  await ctx.close();
});
