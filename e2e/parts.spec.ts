import { expect, isMobileProject, isWebkit, scrollElementToTop, scrollToY, test } from "./fixtures";
import { SAMPLES, SAMPLE_ORDER } from "../lib/marketingSamples";
import { TAPES } from "../lib/calcTape";

// The parts one can press: the photographs of chapter 2, the answer of chapter 3, the steps of
// chapter 4, the rooms of chapter 1 and the questions of chapter 7.

test("2: a closed photo opens on a press, not on a hover, and one is open at a time", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#decisions", 0, 600);
  const row = (id: string) => page.locator(`[data-decision-row="${id}"]`);
  await expect(page.locator("[data-decision-row][data-open]")).toHaveCount(1);
  if (!isMobileProject(info)) {
    await row("sell").hover();
    await page.waitForTimeout(400);
    await expect(row("sell")).not.toHaveAttribute("data-open", "true");
  }
  for (const id of ["sell", "buy", "renovate"]) {
    await row(id).getByRole("button").click();
    await expect(row(id)).toHaveAttribute("data-open", "true");
    await expect(page.locator("[data-decision-row][data-open]")).toHaveCount(1);
    await expect(row(id).getByRole("link", { name: /See the sample verdict/ })).toBeVisible();
  }
});

test("2: no question is cut off at any width", async ({ page }, info) => {
  for (const width of isMobileProject(info) ? [320, 390] : [1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/", { waitUntil: "load" });
    await scrollElementToTop(page, "#decisions", 0, 500);
    const cut = await page.locator("[data-decision-row]").evaluateAll((rows) =>
      rows.flatMap((li) => {
        const frame = li.getBoundingClientRect();
        return Array.from(li.querySelectorAll<HTMLElement>(".choice__question > span"))
          .filter((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const r = range.getBoundingClientRect();
            return r.left < frame.left - 1 || r.right > frame.right + 1 || r.bottom > innerHeight * 6;
          })
          .map((el) => el.textContent);
      }),
    );
    expect({ width, cut }).toEqual({ width, cut: [] });
  }
});

test("3: each tab shows its own sample, also after quick presses, and the working ends on that figure", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#verdict-panel", 200, 1800);
  const tabs = page.locator("#verdict").getByRole("tab");
  await expect(tabs).toHaveCount(SAMPLE_ORDER.length);
  for (const i of [2, 1, 0, 1]) await tabs.nth(i).click();
  await expect(page.locator("#verdict-panel .part--number dd[data-on]")).toHaveCount(1);
  for (let i = 0; i < SAMPLE_ORDER.length; i++) {
    await tabs.nth(i).click();
    const shown = page.locator("#verdict-panel .part--number dd[data-on] .count__shown");
    await expect(shown).toHaveCount(1);
    const figure = (await shown.textContent())!.trim();
    expect(SAMPLES[SAMPLE_ORDER[i]].number).toContain(figure);
    // The line the working ends on.
    const lines = TAPES[SAMPLE_ORDER[i]];
    expect(JSON.stringify(lines[lines.length - 1])).toContain(figure.replace(/^\+/, ""));
    const button = page.locator("#verdict").getByRole("button", { name: "Open the full sample report" });
    await button.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200); // the sheet rises into place
    await button.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(figure);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
});

test("4: the scene holds still, turns with the scroll and with a press", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  if (isMobileProject(info)) {
    await expect(page.locator(".method-steps button")).toHaveCount(0);
    await scrollElementToTop(page, "#how-it-works", 0, 600);
    for (const sheet of await page.locator(".method-sheet").all()) await expect(sheet).toBeVisible();
    return;
  }
  const { top, vh } = await page.locator("#how-it-works").evaluate((el) => ({ top: el.getBoundingClientRect().top + scrollY, vh: innerHeight }));
  const now = page.locator(".method-steps [aria-current=step]");
  for (const [at, step] of [[0.24, "You describe the home and your plans."], [1, "Formulas compute every figure."], [1.76, "A confidence score is attached."]] as const) {
    await scrollToY(page, top + vh * at, 700);
    await expect(now).toContainText(step);
  }
  await page.locator(".method-steps button").first().click();
  await expect(now).toContainText("You describe the home and your plans.");
});

test("1: the rooms turn by button and by arrow key, and stop at both ends", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const rooms = page.locator(".rooms");
  await expect(rooms).toHaveAttribute("data-ready", "");
  await rooms.scrollIntoViewIfNeeded();
  const at = async () => (await page.locator(".rooms__count").textContent())?.replace(/\s+/g, " ").trim();
  const next = page.getByRole("button", { name: /next room/i });
  const last = page.getByRole("button", { name: /previous room/i });
  const start = await at();
  await next.click();
  await expect.poll(at).not.toBe(start);
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await next.click({ force: true }); // nothing beyond the end
  await last.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(at).toBe(start);
  await page.keyboard.press("ArrowLeft");
  await expect(last).toHaveAttribute("aria-disabled", "true");
});

test("7: a question opens, turns round while it moves, and closes for good", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const question = page.locator("#faq details").nth(2);
  await question.scrollIntoViewIfNeeded();
  const summary = question.locator("summary");
  await summary.click();
  await expect(question).toHaveAttribute("open", "");
  await page.waitForTimeout(90);
  await summary.click(); // still opening
  await expect(question).not.toHaveAttribute("open", "", { timeout: 3000 });
  await expect(question).not.toHaveAttribute("data-closing", /.*/);
});

test("the footer carries the logo, on the homepage's photo and on an ordinary page", async ({ page }) => {
  for (const path of ["/", "/about"]) {
    await page.goto(path, { waitUntil: "load" });
    await expect(page.locator("[data-footer-logo]")).toBeVisible();
  }
});

test("nothing on the page changes its height while the scripts arrive", async ({ page }) => {
  // A press during that time would otherwise land beside its button.
  await page.addInitScript(() => {
    const seen: string[] = ((window as unknown as { __heights: string[] }).__heights = []);
    const look = () => {
      const now = Array.from(document.querySelectorAll<HTMLElement>("main section[id], .cover-act, .rooms"))
        .map((el) => `${el.id || el.classList[0]} ${Math.round(el.offsetHeight / 4)}`)
        .join(", ");
      if (now && seen[seen.length - 1] !== now) seen.push(now);
      requestAnimationFrame(look);
    };
    document.addEventListener("DOMContentLoaded", () => document.fonts.ready.then(look));
  });
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".rooms")).toHaveAttribute("data-ready", "");
  await page.waitForTimeout(800);
  const heights = await page.evaluate(() => (window as unknown as { __heights: string[] }).__heights);
  expect(heights).toHaveLength(1);
});

test("2: the line under the name comes once and stays", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const intro = page.locator(".decide__intro");
  await expect(intro).toHaveCount(1);
  await page.evaluate(() => {
    const parts = Array.from(document.querySelectorAll<HTMLElement>(".decide__intro > :not(h2)"));
    const seen: number[] = [];
    Object.assign(window, { __intro: seen });
    const look = () => {
      seen.push(Math.min(...parts.map((el) => Number(getComputedStyle(el).opacity))));
      requestAnimationFrame(look);
    };
    look();
  });
  await scrollElementToTop(page, ".decide__intro", 200, 300);
  await expect(intro.locator(":scope > [data-motion-done]").first()).toBeAttached();
  await page.waitForTimeout(900);
  const seen = await page.evaluate(() => (window as unknown as { __intro: number[] }).__intro);
  const there = seen.findIndex((n) => n > 0.99);
  expect(there).toBeGreaterThan(-1);
  expect(Math.min(...seen.slice(there))).toBeGreaterThan(0.99);
});

test("2: a photo's window, its place and its words set off in the same moment", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cover-act[data-stays]")).toBeAttached(); // the page listens
  await scrollElementToTop(page, ".choices__row", 100, 900);
  const closed = page.locator(".choice:not([data-open]) .choice__open").first();
  await page.evaluate((safari) => {
    const row = document.querySelector<HTMLElement>(".choices__row")!;
    Object.assign(window, { __starts: null });
    const look = async () => {
      const moves = row.getAnimations({ subtree: true }).filter((a) => /^(transform|clip-path)$/.test((a as CSSTransition).transitionProperty) && a.effect?.getComputedTiming().duration === 650);
      if (moves.length < 4) return requestAnimationFrame(look);
      await Promise.all(moves.map((a) => a.ready));
      // Run by the page itself (motion/inStep.ts), or the window would be drawn a frame or two later than the rest:
      // Chrome does that for a second property that changes, Safari for an easing with points.
      const own = (a: Animation) => {
        const [from, to] = (a.effect as KeyframeEffect).getKeyframes();
        return safari ? /^linear\(/.test(String(a.effect!.getTiming().easing)) : from.scrollMarginTop !== to.scrollMarginTop;
      };
      Object.assign(window, { __starts: moves.map((a) => `${a.startTime} ${own(a)}`) });
    };
    void look();
  }, isWebkit(info));
  await closed.click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __starts: string[] | null }).__starts)).not.toBeNull();
  const starts = await page.evaluate(() => (window as unknown as { __starts: string[] }).__starts);
  expect(new Set(starts).size, starts.join(", ")).toBe(1);
  expect(starts[0]).toMatch(/^\d.* true$/);
});

// Safari applies the curve of a transition twice once its keyframes were set: the photos stood still, then leapt.
test("2: the photos move along the curve the styles give them", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cover-act[data-stays]")).toBeAttached(); // the page listens
  await scrollElementToTop(page, ".choices__row", 100, 1600);
  const ways = await page.evaluate(async () => {
    const photo = document.querySelector<HTMLElement>(".choice")!;
    const curve = getComputedStyle(photo).transitionTimingFunction.split(/,\s*(?![^(]*\))/)[0];
    const words = photo.querySelector<HTMLElement>(".choice__question")!;
    const moving = () => [photo, words].flatMap((el) => el.getAnimations()).find((a) => (a as CSSTransition).transitionProperty === "transform");
    document.querySelectorAll<HTMLElement>(".choice__open")[1].click();
    // Not once a frame: on a busy computer one frame can last longer than the whole movement.
    for (const start = performance.now(); !moving() && performance.now() - start < 4000; ) await new Promise((done) => setTimeout(done));
    const move = moving()!;
    const el = (move.effect as KeyframeEffect).target as HTMLElement;
    const probe = document.body.appendChild(document.createElement("div"));
    const straight = probe.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: curve, fill: "both" });
    const at = (a: Animation, ms: number) => {
      a.startTime = null;
      a.currentTime = ms;
    };
    // The first number of the matrix that differs between start and end tells how far it has come.
    const matrix = () => {
      const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
      return [m.e, m.f, m.a];
    };
    at(move, 0);
    const from = matrix();
    at(move, 649.99);
    const to = matrix();
    const n = to.findIndex((value, i) => Math.abs(value - from[i]) > 0.05);
    return [130, 230, 290, 360, 450].map((ms) => {
      at(move, ms);
      at(straight, ms);
      return [Math.round(((matrix()[n] - from[n]) / (to[n] - from[n])) * 100), Math.round(Number(getComputedStyle(probe).opacity) * 100)];
    });
  });
  ways.forEach(([gone, meant]) => expect(Math.abs(gone - meant), JSON.stringify(ways)).toBeLessThanOrEqual(2));
  expect(ways[2][1]).toBeGreaterThan(5); // not a straight line, and under way
});
