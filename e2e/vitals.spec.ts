import { expect, scrollThrough, test } from "./fixtures";

// T11: CLS over a full scroll and the LCP element (Chromium only: the APIs are Chromium's).
test("CLS <= 0.05 from load to footer, LCP is the hero image or h1", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "layout-shift / LCP entries are Chromium-only");
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number; __shifts: unknown[]; __lcp: { tag: string; inHero: boolean; time: number } | null };
    w.__cls = 0;
    w.__shifts = [];
    w.__lcp = null;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] }[]) {
        if (e.hadRecentInput) continue;
        w.__cls += e.value;
        w.__shifts.push({ value: e.value, nodes: (e.sources ?? []).map((s) => (s.node instanceof Element ? s.node.outerHTML.slice(0, 120) : String(s.node))) });
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      const entries = list.getEntries() as unknown as { element?: Element; startTime: number }[];
      const last = entries[entries.length - 1];
      if (last?.element) w.__lcp = { tag: last.element.closest("h1") ? "H1" : last.element.tagName, inHero: Boolean(last.element.closest("#top") || last.element.closest("main > *:first-child")), time: last.startTime };
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto("/", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const lcp = await page.evaluate(() => (window as unknown as { __lcp: unknown }).__lcp);
  await scrollThrough(page, 400, 100);
  const { cls, shifts } = await page.evaluate(() => {
    const w = window as unknown as { __cls: number; __shifts: unknown[] };
    return { cls: w.__cls, shifts: w.__shifts };
  });
  console.log("LCP", JSON.stringify(lcp), "CLS", cls.toFixed(4));
  expect(cls, JSON.stringify(shifts).slice(0, 2000)).toBeLessThanOrEqual(0.05);
  const l = lcp as { tag: string; inHero: boolean } | null;
  expect(l).not.toBeNull();
  expect(l!.inHero).toBe(true);
  expect(["IMG", "H1"]).toContain(l!.tag);
});
