import { expect, scrollThrough, scrollToY, test } from "./fixtures";

// T15: GSAP arrives late. The failsafe shows everything on the first scroll
// and nothing re-hides once the chunk lands (chromium-mobile).
test("late GSAP never hides readable content", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium-mobile", "chromium-mobile only");
  let delayed = 0;
  await page.route(/\/_next\/static\/chunks\/.*\.js$/, async (route) => {
    const res = await route.fetch();
    const body = await res.text();
    if (body.includes("ScrollTrigger")) {
      delayed++;
      await new Promise((r) => setTimeout(r, 10_000));
    }
    await route.fulfill({ response: res, body });
  });

  const hiddenNow = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("[data-line-reveal], [data-rise], [data-photo-reveal]"))
        .filter((el) => {
          const cs = getComputedStyle(el);
          return cs.visibility === "hidden" || cs.opacity !== "1" || (cs.transform !== "none" && cs.transform !== "") || (cs.clipPath !== "none" && cs.clipPath !== "");
        })
        .map((el) => el.outerHTML.slice(0, 80)),
    );

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  const vh = await page.evaluate(() => window.innerHeight);
  await scrollToY(page, vh, 400);
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("motion-ok"))).toBe(false);
  expect(await hiddenNow()).toEqual([]);

  // Let the chunk arrive, then check every element again.
  await page.waitForTimeout(11_000);
  expect(delayed).toBeGreaterThan(0);
  await page.waitForLoadState("load");
  await scrollThrough(page, 600, 60);
  expect(await page.evaluate(() => document.documentElement.classList.contains("motion-ready"))).toBe(false);
  expect(await hiddenNow()).toEqual([]);
});
