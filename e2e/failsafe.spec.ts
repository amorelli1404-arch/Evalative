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
      Array.from(document.querySelectorAll<HTMLElement>("[data-line-reveal], [data-rise]"))
        .filter((el) => {
          const cs = getComputedStyle(el);
          return cs.visibility === "hidden" || cs.opacity !== "1" || (cs.transform !== "none" && cs.transform !== "") || (cs.clipPath !== "none" && cs.clipPath !== "");
        })
        .map((el) => el.outerHTML.slice(0, 80)),
    );

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  const vh = await page.evaluate(() => window.innerHeight);
  await page.evaluate(() => window.dispatchEvent(new Event("touchmove"))); // a real visitor's scroll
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
  await page.unrouteAll({ behavior: "ignoreErrors" }); // a late lazy chunk may still be in flight
});

// A deep link makes the browser jump down before GSAP is in. That is not the visitor scrolling past it:
// motion may only be given up after the 2.5 s allowance (a slow device), never because of the jump.
test("a #link does not switch the motion off", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { motionLostAt: number | null };
    w.motionLostAt = null;
    let had = false;
    new MutationObserver(() => {
      const on = document.documentElement?.classList.contains("motion-ok");
      if (on) had = true;
      else if (had) w.motionLostAt ??= performance.now();
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["class"] });
  });
  for (const url of ["/#pricing", "/?decision=rent_vs_buy#demo"]) {
    await page.goto("about:blank");
    await page.goto(url, { waitUntil: "load" });
    await expect.poll(() => page.evaluate(() => window.scrollY / window.innerHeight)).toBeGreaterThan(1);
    await page.waitForTimeout(1500);
    const lostAt = await page.evaluate(() => (window as unknown as { motionLostAt: number | null }).motionLostAt);
    if (lostAt !== null) expect(lostAt).toBeGreaterThan(2400);
    else await expect(page.locator(".cinema-track")).toHaveAttribute("data-mode", /film|stills/);
  }
});

test("from a dashboard the logo leads to a cover that can be read to its end", async ({ page }) => {
  // On a slow line GSAP, which only the homepage's own files bring, comes after the failsafe has switched the motion off.
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route(/\/_next\/static\/chunks\/.*\.js$/, async (route) => {
    const res = await route.fetch();
    const body = await res.text();
    if (body.includes("ScrollTrigger")) await held;
    await route.fulfill({ response: res, body }).catch(() => {});
  });
  await page.goto("/demo-dashboard-max?view=overview", { waitUntil: "domcontentloaded" });
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("motion-ok")), { timeout: 12_000 }).toBe(false);
  release();
  await page.locator('a[href="/"]:visible').first().click();
  await expect(page.locator(".cover")).toBeVisible();
  await expect(page.locator("html")).not.toHaveClass(/cover-stays/);
  const low = page.locator(".cover-card");
  await low.scrollIntoViewIfNeeded();
  const foot = await page.locator(".cover").evaluate((el) => {
    window.scrollTo({ top: el.getBoundingClientRect().bottom + scrollY - innerHeight, behavior: "instant" });
    return Math.round(el.getBoundingClientRect().bottom - innerHeight);
  });
  expect(Math.abs(foot)).toBeLessThan(3); // its last line stands at the window's lower edge
  await expect(page.locator(".cover")).toHaveCSS("position", "relative");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});
