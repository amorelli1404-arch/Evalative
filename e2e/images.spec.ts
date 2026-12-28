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

  // The cover's photo comes first. Below it, every picture waits. Read from what the server sends: in the page,
  // the dashboard's other pictures stop waiting once its first one is there (dashboard/DashboardSample.tsx).
  const first = await page.locator('img[fetchpriority="high"]').evaluateAll((imgs) => imgs.map((img) => Boolean(img.closest("#top"))));
  expect(first).toEqual([true]);
  const sent = await (await page.request.get("/")).text();
  const notLazy = await page.evaluate((html) => {
    const images = new DOMParser().parseFromString(html, "text/html").querySelectorAll("main img, .last img");
    return Array.from(images).filter((img) => !img.closest("#top") && img.getAttribute("loading") !== "lazy").map((img) => img.outerHTML.slice(0, 120));
  }, sent);
  expect(notLazy).toEqual([]);

  await scrollThrough(page, 300, 150);
  await page.waitForTimeout(1500);
  await Promise.all(pending);
  for (const a of avif) {
    const budget = a.w <= 828 ? 80_000 : a.w <= 1920 ? 160_000 : 240_000;
    expect(a.bytes, `${a.url} is ${a.bytes} bytes`).toBeLessThanOrEqual(budget);
  }

  // Sharpness: the chosen srcset width covers the drawn width at this DPR,
  // capped at the master's own width (next/image never enlarges).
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
      const need = Math.min(0.9 * drawn * ratio, 3840);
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
