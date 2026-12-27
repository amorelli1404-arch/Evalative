import AxeBuilder from "@axe-core/playwright";
import { expect, isMobileProject, scrollThrough, test } from "./fixtures";

// Every page besides the homepage: it opens without errors, has one title, fits
// every screen, is readable without scripts, passes axe and keeps its labels.
const PAGES = [
  { path: "/pricing", title: /Simple prices\. Free to try/i },
  { path: "/about", title: /A straight answer/i },
  { path: "/faq", title: /Common questions/i },
  { path: "/contact-sales", title: /For real estate professionals/i },
  { path: "/property-report", title: /One home\. One clear report/i },
  { path: "/privacy", title: /Privacy/i },
  { path: "/terms", title: /Terms/i },
  { path: "/sign-in", title: /Log in to your account/i },
  { path: "/sign-up", title: /Create your account/i },
  { path: "/a-page-that-is-not-there", title: /lot|not found|no page/i, status: 404 },
  { path: "/demo-dashboard-pro?view=overview", title: /Sample property/i },
  { path: "/demo-dashboard-max?view=overview", title: /Sample property/i },
] as const;

/** Clerk's script can't load with the local dummy key: its complaint is not ours. */
const ours = (message: string) => !/clerk/i.test(message);

for (const { path, title, ...rest } of PAGES) {
  const status = "status" in rest ? rest.status : 200;

  test(`${path} opens, scrolls and leaves nothing hidden`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => ours(`${e.message} ${e.stack}`) && errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && ours(`${m.text()} ${m.location().url}`) && !(status === 404 && /404/.test(m.text()))) errors.push(m.text());
    });
    const res = await page.goto(path, { waitUntil: "load" });
    expect(res?.status()).toBe(status);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(title);
    expect(await page.title()).toMatch(/Evalative/);

    await scrollThrough(page, 600, 60);
    await page.waitForTimeout(1500);
    const hidden = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("main h2, main h3, main p, main li, main a, main button"))
        .filter((el) => el.getClientRects().length > 0 && !el.closest("[aria-hidden=true], .sr-only, [data-hidden], details:not([open]) > :not(summary)"))
        // On /about the steps stand still and take turns: only the one it is at shows its words.
        .filter((el) => !el.closest('.method-scene li:not([data-when="now"])'))
        .filter((el) => {
          let shown = 1;
          for (let n: Element | null = el; n; n = n.parentElement) shown *= Number(getComputedStyle(n).opacity);
          return shown < 0.3;
        })
        .map((el) => (el.textContent ?? "").trim().slice(0, 60)),
    );
    expect(hidden).toEqual([]);
    expect(errors).toEqual([]);
  });

  test(`${path} fits every screen`, async ({ page }, info) => {
    test.skip(isMobileProject(info), "sets its own sizes");
    const wide: string[] = [];
    for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1024, 768], [1280, 720], [1920, 1080]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(path, { waitUntil: "load" });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 0) wide.push(`${width}: ${over}px too wide`);
    }
    expect(wide).toEqual([]);
  });
}

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  for (const { path } of PAGES) {
    test(`${path}: axe finds nothing`, async ({ page }) => {
      await page.goto(path, { waitUntil: "load" });
      await page.waitForTimeout(600);
      // On a busy computer something may still be fading in: colors are measured once the page is still.
      await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity).length)).toBe(0);
      const results = await new AxeBuilder({ page }).analyze();
      const say = (n: (typeof results.violations)[number]["nodes"][number]) => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`.trim();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map(say).slice(0, 4).join(" | ")}`)).toEqual([]);
    });
  }
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  for (const { path, title } of PAGES.slice(0, 5)) {
    test(`${path} can be read`, async ({ page }, info) => {
      test.skip(isMobileProject(info), "desktop");
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("h1")).toHaveText(title);
      const hidden = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>("main :is(h1, h2, h3, p, li)"))
          .filter((el) => el.getClientRects().length > 0 && !el.closest("[aria-hidden=true], details:not([open]) > :not(summary)"))
          .filter((el) => {
            for (let n: Element | null = el; n; n = n.parentElement) {
              const cs = getComputedStyle(n);
              if (cs.opacity !== "1" || cs.visibility === "hidden") return true;
            }
            return false;
          })
          .map((el) => (el.textContent ?? "").trim().slice(0, 60)),
      );
      expect(hidden).toEqual([]);
      // Closed answers open without scripts too.
      const card = page.locator("main details:not([open])").filter({ has: page.locator("summary:visible") }).first(); // some folds are for phones only
      if (await card.count()) {
        const summary = await card.locator("summary").innerText();
        await card.locator("summary").click();
        const opened = page.locator("main details[open]").filter({ hasText: summary.trim().split("\n").pop()!.trim() }).first();
        await expect(opened.locator("p").first()).toBeVisible();
        await expect.poll(() => opened.locator("p").first().evaluate((el) => {
          let o = 1;
          for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
          return o;
        })).toBe(1);
      }
    });
  }
});

test("prices and answers are labelled as what they are", async ({ page }) => {
  await page.goto("/pricing");
  const pricing = await page.locator("main").innerText();
  expect(pricing).toMatch(/nothing is charged today/i);
  expect(pricing).toMatch(/you can.t buy Pro or Max yet/i);
  expect(pricing).toMatch(/full terms\s+before you ever pay/i);
  expect(pricing).toMatch(/similar homes and the neighborhood facts/i);

  await page.goto("/about");
  const about = await page.locator("main").innerText();
  expect(about).toMatch(/every result is an estimate/i);
  expect(about).toMatch(/isn't an appraisal/i);
  expect(about).not.toMatch(/\b(our team|founder|founded in|headquarter)/i);

  await page.goto("/faq");
  expect(await page.locator("main details").count()).toBe(15);

  for (const plan of ["pro", "max"]) {
    await page.goto(`/demo-dashboard-${plan}`);
    expect(await page.locator("body").innerText()).toMatch(/sample/i);
  }
});

// The owner's rule of 23 Dec 2026: the site says what it does, and does not sound like something being tried out.
test("no page speaks of what is still to come", async ({ page }) => {
  for (const path of ["/", "/about", "/pricing", "/faq", "/contact-sales", "/property-report", "/sign-up"]) {
    await page.goto(path, { waitUntil: "load" });
    await page.locator("details").evaluateAll((all) => all.forEach((el) => el.setAttribute("open", "")));
    expect(await page.locator("body").innerText(), path).not.toMatch(/prototype|coming (soon|next)|\bplanned\b|early version|works today|not (on sale|ready|open|live) yet|waitlist/i);
  }
});

test("a link to one question opens it", async ({ page }) => {
  await page.goto("/faq");
  // The id is on the answer inside the card, so that browsers open the card by themselves.
  const id = await page.locator("main details [id]").nth(6).getAttribute("id");
  await page.goto(`/faq#${id}`);
  await expect(page.locator("main details", { has: page.locator(`[id="${id}"]`) })).toHaveAttribute("open", "");
});

// The section's light sky colour once showed as a stripe between the city and the dark ground.
test("/faq: the photo reaches the foot of its section in every window", async ({ page }) => {
  await page.goto("/faq", { waitUntil: "load" });
  for (const [width, height] of [[1440, 900], [1024, 768], [667, 375], [568, 320], [412, 915], [360, 800]]) {
    await page.setViewportSize({ width, height });
    const gap = await page.locator(".faq-sky").evaluate((el) => el.getBoundingClientRect().bottom - el.querySelector(".dawn-photo")!.getBoundingClientRect().bottom);
    expect(gap, `${width}x${height}`).toBeLessThanOrEqual(0.5);
  }
});
