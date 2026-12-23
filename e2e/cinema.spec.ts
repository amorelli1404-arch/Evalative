import { docTop, expect, scrollToY, test } from "./fixtures";

/**
 * Can this browser decode the file CinematicTour would pick (HEVC when
 * canPlayType says so, else H.264), loaded from a blob as the tour does?
 * Playwright's Linux WebKit build reports HEVC as playable but has no HEVC
 * decoder (MEDIA_ERR_DECODE) and rejects H.264 blobs (MEDIA_ERR_SRC_NOT_SUPPORTED);
 * real Safari on macOS/iOS decodes both in hardware.
 */
async function canDecodeTourFile(page: import("@playwright/test").Page, portrait: boolean) {
  // Mirrors CinematicTour's own sequence (blob -> loadeddata -> play/pause -> two seeks); any
  // media error on the way, or within a short grace period after, means "cannot decode".
  return page.evaluate(async (cut) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    const hevc = v.canPlayType('video/mp4; codecs="hvc1.1.6.L93.B0"');
    const src = `/media/tour/tour-${cut}-v1.${hevc ? "hevc" : "h264"}.mp4`;
    const blob = await (await fetch(src)).blob();
    v.src = URL.createObjectURL(blob);
    const once = (type: string, ms: number) =>
      new Promise<boolean>((resolve) => {
        const t = setTimeout(() => resolve(false), ms);
        v.addEventListener(type, () => (clearTimeout(t), resolve(true)), { once: true });
        v.addEventListener("error", () => (clearTimeout(t), resolve(false)), { once: true });
      });
    let ok = false;
    try {
      const loaded = once("loadeddata", 8000);
      v.load();
      if (await loaded) {
        await v.play().catch(() => undefined);
        v.pause();
        let seeked = once("seeked", 3000);
        v.currentTime = 0.001;
        if (await seeked) {
          seeked = once("seeked", 3000);
          v.currentTime = 2;
          ok = await seeked;
          await new Promise((r) => setTimeout(r, 500));
          ok = ok && !v.error;
        }
      }
    } catch {
      ok = false;
    }
    URL.revokeObjectURL(v.src);
    return ok;
  }, portrait ? "mobile" : "desktop");
}

// T6: the tours' film scrubs, rooms advance, totals match the file that played.
test("film scrubs monotonically with the right rooms and totals", async ({ page, browserName }) => {
  if (browserName === "webkit") {
    // Probe on another page so the homepage's single tour request stays countable.
    const probe = await page.context().newPage();
    await probe.goto("/privacy");
    const portrait = await probe.evaluate(() => matchMedia("(max-aspect-ratio: 4/5), (max-width: 899px)").matches);
    const decodes = await canDecodeTourFile(probe, portrait);
    await probe.close();
    if (!decodes) {
      // The designed fallback (spec §2.5, D4) must still engage: stills mode with the honest labels.
      await page.goto("/", { waitUntil: "load" });
      await page.locator(".cinema-film").scrollIntoViewIfNeeded();
      await expect(page.locator(".cinema-track")).toHaveAttribute("data-mode", "stills", { timeout: 25_000 });
      await expect(page.locator("[data-cinema-label]:visible")).toContainText(/Demo\sprices/i);
      test.skip(true, "This WebKit build cannot decode the tour video; stills fallback verified instead");
    }
  }

  const mp4: string[] = [];
  page.on("request", (r) => {
    if (/\/media\/tour\/.*\.mp4/.test(r.url())) mp4.push(r.url());
  });
  await page.goto("/", { waitUntil: "load" });
  const track = page.locator(".cinema-track");
  await expect(track).toHaveAttribute("data-mode", "film");

  const filmTop = await docTop(page, ".cinema-film");
  const { filmH, vh } = await page.locator(".cinema-film").evaluate((el) => ({ filmH: el.getBoundingClientRect().height, vh: window.innerHeight }));
  await scrollToY(page, filmTop, 300);
  await page.waitForSelector('video[src^="blob:"]', { state: "attached", timeout: 30_000 });
  await expect(page.locator(".cinema-video")).toHaveAttribute("data-ready", "true", { timeout: 15_000 });

  const times: number[] = [];
  const rooms: string[] = [];
  const label = page.locator("[data-cinema-label]:visible");
  for (let i = 1; i <= 10; i++) {
    const p = i / 10;
    await scrollToY(page, filmTop + p * (filmH - vh), 1400);
    times.push(await page.locator(".cinema-video").evaluate((v: HTMLVideoElement) => v.currentTime));
    const room = (await page.locator("[data-cinema-room]").textContent())?.trim() ?? "";
    if (room && rooms[rooms.length - 1] !== room) rooms.push(room);
    if (i === 1 || i === 5 || i === 9) {
      await expect(label).toBeVisible();
      await expect(label).toContainText(/Demo\sprices/i);
    }
  }
  for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThanOrEqual(times[i - 1] - 0.01);
  expect(times[times.length - 1]).toBeGreaterThan(10);
  expect(rooms).toEqual(["Living room", "Window lounge", "Dining", "Kitchen"]);

  expect(mp4).toHaveLength(1);
  const portrait = /tour-mobile-/.test(mp4[0]);
  await expect(track).toHaveAttribute("data-cut", portrait ? "portrait" : "landscape");
  const [count, total] = portrait ? ["10", "$63,000"] : ["11", "$65,900"];

  await page.locator("#tours-end").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2000);
  const sentence = page.locator("[data-tour-total-sentence]");
  await expect(sentence).toContainText(`${count} pieces`);
  await expect(sentence).toContainText(total);
  await expect(page.locator("[data-tour-end-total]")).toContainText(total);
  await expect(page.locator("[data-tour-end]")).toContainText(`${count} pieces`);
});

// One caption at a time, and never over a price tag burned into the film (tags stay above 75% of the frame).
test("film captions never overlap and stay in the bottom quarter", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const filmTop = await docTop(page, ".cinema-film");
  const { filmH, vh } = await page.locator(".cinema-film").evaluate((el) => ({ filmH: el.getBoundingClientRect().height, vh: window.innerHeight }));
  const seen = new Set<number>();
  for (let i = 0; i <= 16; i++) {
    await scrollToY(page, filmTop + (i / 16) * (filmH - vh), 1500);
    const shown = await page.locator("[data-beat-panel]").evaluateAll((els) =>
      els.map((el, n) => ({ n, top: el.getBoundingClientRect().top / window.innerHeight, on: Number(getComputedStyle(el).opacity) > 0.05 })).filter((b) => b.on),
    );
    expect(shown.length, `step ${i}`).toBeLessThanOrEqual(1);
    for (const b of shown) {
      seen.add(b.n);
      expect(b.top).toBeGreaterThan(0.75);
    }
  }
  expect(seen.size).toBe(4);
});

// Open, the window has no clip left that every picture of the film would have to pass; on the way back it closes as it was.
test("the film's window opens to the whole screen and closes again on the way back", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cinema-track")).not.toHaveAttribute("data-mode", "pending");
  await page.waitForTimeout(300);
  const filmTop = await docTop(page, ".cinema-film");
  const { filmH, vh } = await page.locator(".cinema-film").evaluate((el) => ({ filmH: el.getBoundingClientRect().height, vh: window.innerHeight }));
  const look = () =>
    page.evaluate(() => {
      const film = document.querySelector(".cinema-window")!;
      const sheet = document.querySelector(".cinema-sheet")!.getBoundingClientRect();
      return {
        clip: getComputedStyle(film).clipPath,
        width: Math.round((film.getBoundingClientRect().width / document.documentElement.clientWidth) * 100),
        sheet: Math.round(window.innerHeight - sheet.bottom),
        middle: Math.round(sheet.left + sheet.width / 2 - document.documentElement.clientWidth / 2),
      };
    });
  // The window follows the scroll with a short glide; how long it takes depends on the computer, where it ends does not.
  await scrollToY(page, filmTop - 2, 1200);
  const closed = await look();
  expect(closed.clip !== "none" || closed.width < 100).toBe(true);
  expect(Math.abs(closed.middle)).toBeLessThanOrEqual(1);
  await scrollToY(page, filmTop + 0.3 * (filmH - vh), 1200);
  await expect.poll(look, { timeout: 8000 }).toMatchObject({ clip: "none", width: 100 });
  const open = await look();
  expect(open.sheet).toBeLessThan(closed.sheet);
  expect(Math.abs(open.middle)).toBeLessThanOrEqual(1);
  await scrollToY(page, filmTop - 2);
  await expect.poll(look, { timeout: 8000 }).toEqual(closed);
});
