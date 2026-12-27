import type { Page } from "@playwright/test";
import { expect, isMobileProject, isWebkit, scrollElementToTop, scrollToY, test } from "./fixtures";
import { pictureHref } from "../components/marketing/dashboard/links";
import { DASHBOARD_VIEWS } from "../components/marketing/dashboard/views";

// The parts one can press: the photographs of chapter 2 and the questions below the plans, and on
// /about the pictures of the dashboard and the steps. The flight has flight.spec.ts.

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
    await expect(row(id).getByRole("link", { name: /See the answer/ })).toBeVisible();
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

test("2: an open photo's question stands clear of the text under it at any width", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#decisions", 0, 600);
  for (const width of isMobileProject(info) ? [320, 360, 390] : [700, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const id of ["sell", "buy", "renovate"]) {
      const row = page.locator(`[data-decision-row="${id}"]`);
      await row.locator(".choice__open").evaluate((el: HTMLElement) => el.click());
      const clear = () => row.evaluate((el) => el.querySelector(".choice__more p")!.getBoundingClientRect().top - el.querySelector(".choice__question")!.getBoundingClientRect().bottom);
      await expect.poll(clear, { message: `${id} at ${width}px` }).toBeGreaterThan(5);
    }
  }
});

test("/about: each tab shows its own page of the dashboard, also after quick presses, and opens that page", async ({ page }) => {
  await page.goto("/about", { waitUntil: "load" });
  await scrollElementToTop(page, "#board-panel", 200, 1200);
  const tabs = page.locator("#dashboard").getByRole("tab");
  await expect(tabs).toHaveCount(DASHBOARD_VIEWS.length);
  for (const i of [2, 1, 0, 1]) await tabs.nth(i).click();
  const open = page.locator("#board-panel .board-page:visible");
  for (const [i, view] of DASHBOARD_VIEWS.entries()) {
    await tabs.nth(i).click();
    await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
    await expect(open).toHaveCount(1);
    await expect(open.locator("h3")).toHaveText(view.title);
    await expect(open).toContainText(view.text);
    const picture = open.locator("img");
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0 && el.currentSrc)).toContain(`/dashboard/${view.id}-`);
    await expect(open.locator("a")).toHaveAttribute("href", pictureHref(view.id));
    await expect(page.locator("#dashboard").getByRole("link", { name: "Open the dashboard" })).toHaveAttribute("href", pictureHref(view.id));
  }
  await page.locator("#dashboard").getByRole("link", { name: "Open the dashboard" }).click();
  await expect(page).toHaveURL(/\/demo-dashboard-max\?view=renovation/);
});

test("/about: the scene holds still, turns with the scroll and with a press", async ({ page }, info) => {
  await page.goto("/about", { waitUntil: "load" });
  if (isMobileProject(info)) {
    await expect(page.locator(".method-steps button")).toHaveCount(0);
    await scrollElementToTop(page, "#how-it-works", 0, 600);
    const steps = page.locator(".method-steps > li");
    await expect(steps).toHaveCount(3);
    // The numbers of the first two steps are a press away, the answer is there at once.
    for (const i of [0, 1]) {
      const sheet = steps.nth(i).locator(".method-sheet").locator("visible=true");
      await expect(steps.nth(i).locator(".method-step__text")).toBeVisible();
      await expect(sheet).toHaveCount(0);
      await steps.nth(i).getByText("See the sample numbers").click();
      await expect(sheet).toHaveCount(1);
      await expect(sheet).toContainText("Sample data");
    }
    await expect(steps.nth(2).locator(".method-sheet")).toBeVisible();
    await expect(steps.nth(2).locator("summary")).toHaveCount(0);
    return;
  }
  const { top, vh } = await page.locator("#how-it-works").evaluate((el) => ({ top: el.getBoundingClientRect().top + scrollY, vh: innerHeight }));
  const now = page.locator(".method-steps [aria-current=step]");
  for (const [at, step] of [[0.12, "Tell us about the home."], [0.5, "We do the math."], [0.88, "You get a clear answer."]] as const) {
    await scrollToY(page, top + vh * at, 700);
    await expect(now).toContainText(step);
  }
  await page.locator(".method-steps button").first().click();
  await expect(now).toContainText("Tell us about the home.");
});

test("4: a question opens, turns round while it moves, and closes for good", async ({ page }) => {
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

/** Every height the chapters have had, from the first frame until the scripts have settled. */
async function heightsWhileLoading(page: Page) {
  // A press during that time would otherwise land beside its button.
  await page.addInitScript(() => {
    const seen: string[] = ((window as unknown as { __heights: string[] }).__heights = []);
    const look = () => {
      const now = Array.from(document.querySelectorAll<HTMLElement>("main section[id], .cover-act"))
        .map((el) => `${el.id || el.classList[0]} ${Math.round(el.offsetHeight / 4)}`)
        .join(", ");
      if (now && seen[seen.length - 1] !== now) seen.push(now);
      requestAnimationFrame(look);
    };
    document.addEventListener("DOMContentLoaded", () => document.fonts.ready.then(look));
  });
  await page.goto("/", { waitUntil: "load" });
  // React has taken the page over, then everything that comes late.
  await page.waitForFunction(() => Object.keys(document.querySelector(".flight-button") ?? {}).some((key) => key.startsWith("__reactProps")));
  await page.waitForTimeout(800);
  const heights = await page.evaluate(() => (window as unknown as { __heights: string[] }).__heights);
  return heights;
}

test("nothing on the page changes its height while the scripts arrive", async ({ page }) => {
  expect(await heightsWhileLoading(page)).toHaveLength(1);
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("nothing changes its height while the scripts arrive", async ({ page }) => {
    expect(await heightsWhileLoading(page)).toHaveLength(1);
  });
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
