import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { PLANS } from "../components/marketing/plans/data";
import { expect, isMobileProject, test } from "./fixtures";

// The public pages: one header and footer everywhere, every link leads somewhere, everything can be
// read without scripts and on a small phone, and nothing claims more than there is.

const PATHS = ["/", "/pricing", "/about", "/faq", "/contact-sales", "/property-report", "/privacy", "/terms", "/sign-in", "/sign-up", "/nowhere"] as const;
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test("every page has the same header and footer, one title and no layout wider than the screen", async ({ page }) => {
  for (const path of PATHS) {
    await page.goto(path, { waitUntil: "load" });
    await expect(page.locator("h1"), path).toHaveCount(1);
    const links = page.locator("[data-site-header] nav").first().getByRole("link", { includeHidden: true });
    await expect(links, path).toHaveText(["How It Works", "Tools", "Pricing", "About", "Help"]);
    await expect(page.locator("[data-site-footer] h2"), path).toHaveText(["Product", "Company", "Help", "Legal"]);
    await expect(page.locator("[data-site-footer]"), path).toContainText("not a real estate brokerage, lender or appraiser");
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await overflow(page), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test("every link on every page leads somewhere", async ({ page, request }) => {
  const hrefs = new Set<string>();
  for (const path of PATHS) {
    await page.goto(path, { waitUntil: "load" });
    const found = await page.locator("a[href]").evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href));
    for (const href of found) if (href.startsWith(new URL(page.url()).origin)) hrefs.add(href);
  }
  expect(hrefs.size).toBeGreaterThan(20);
  const ids = new Map<string, Set<string>>();
  for (const href of Array.from(hrefs)) {
    const { pathname, search, hash } = new URL(href);
    const response = await request.get(pathname + search);
    expect(response.status(), href).toBe(pathname === "/nowhere" ? 404 : 200);
    if (!hash) continue;
    if (!ids.has(pathname)) {
      await page.goto(pathname);
      ids.set(pathname, new Set(await page.locator("[id]").evaluateAll((all) => all.map(({ id }) => id))));
    }
    expect(ids.get(pathname), href).toContain(hash.slice(1));
  }
});

test("older addresses on the homepage still exist", async ({ page }) => {
  await page.goto("/");
  for (const id of ["demo", "dashboard", "how-it-works", "works-today", "roadmap", "pricing", "flight", "tours", "faq", "decisions", "independence"]) {
    await expect(page.locator(`[id="${id}"]`), id).toHaveCount(1);
  }
});

test("the header takes one to a part of the homepage from another page", async ({ page }, info) => {
  await page.goto("/about", { waitUntil: "load" });
  if (isMobileProject(info)) await page.locator(".site-menu summary").click();
  await page.locator("[data-site-header]").getByRole("link", { name: "Tools" }).click();
  await expect(page).toHaveURL(/\/#tools$/);
  await expect(page.getByRole("heading", { name: "Tools for four common decisions" })).toBeInViewport();
});

test("the phone menu opens, closes with Escape and gives the focus back", async ({ page }, info) => {
  test.skip(!isMobileProject(info), "a phone");
  await page.goto("/pricing", { waitUntil: "load" });
  const button = page.locator(".site-menu summary");
  await expect(button).toHaveText("Menu");
  await button.click();
  const menu = page.locator("#mobile-menu");
  await expect(menu.getByRole("link")).toHaveText(["How It Works", "Tools", "Pricing", "About", "Help", "Open Dashboard"]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await menu.getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(menu).toBeHidden();
});

test("the sample comparisons change by mouse, by keyboard and by link", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const tabs = page.getByRole("tablist", { name: "Choose a question" }).getByRole("tab");
  await expect(tabs).toHaveCount(4);
  await tabs.nth(1).click();
  await expect(page.getByRole("tabpanel")).toContainText("Rent it out");
  await tabs.nth(1).press("ArrowRight");
  await expect(tabs.nth(2)).toBeFocused();
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await tabs.nth(2).press("End");
  await expect(tabs.nth(3)).toBeFocused();
  // Links from before the redesign.
  await page.goto("/?decision=renovation_evaluation#demo", { waitUntil: "load" });
  await expect(page.getByRole("tab", { name: "Renovate or sell" })).toHaveAttribute("aria-selected", "true");
});

test("a link to a question opens it, and the search finds one", async ({ page }) => {
  await page.goto("/faq#is-this-an-appraisal", { waitUntil: "load" });
  await expect(page.locator("#is-this-an-appraisal")).toHaveAttribute("open", "");
  await page.goto("/#works-today", { waitUntil: "load" });
  await expect(page.locator("#works-today")).toHaveAttribute("open", "");
  await page.goto("/faq#100%", { waitUntil: "load" });
  await page.getByLabel("Search the questions").fill("refund");
  await expect(page.locator(".question")).toHaveCount(1);
  await page.getByLabel("Search the questions").fill("zzz");
  await expect(page.getByRole("status")).toContainText("No question has these words");
});

test("prices say their period, and nothing presses or praises", async ({ page }) => {
  for (const path of ["/", "/pricing"]) {
    await page.goto(path, { waitUntil: "load" });
    for (const { price, demo } of PLANS) if (demo) await expect(page.locator(".plan__price", { hasText: price }).first()).toContainText("a month");
    const text = await page.locator("main").innerText();
    expect(text).toMatch(/Nothing is charged today/);
    expect(text).not.toMatch(/most popular|limited time|hurry|only \d+ left|trusted by|award|coming soon|\u2014/i);
  }
});

test("sections with example figures say so", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  for (const id of ["demo", "dashboard", "trust"]) expect(await page.locator(`#${id}`).innerText(), id).toMatch(/sample|example/i);
});

test("nothing moves while the homepage loads", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const shift = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let sum = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) sum += entry.value;
        }).observe({ type: "layout-shift", buffered: true });
        setTimeout(() => resolve(sum), 2500);
      }),
  );
  expect(shift).toBeLessThan(0.05);
});

for (const path of ["/", "/pricing", "/about", "/faq", "/contact-sales", "/privacy", "/nowhere"]) {
  test(`${path}: axe finds nothing, and controls are large enough for a finger`, async ({ page }) => {
    await page.goto(path, { waitUntil: "load" });
    await page.waitForTimeout(800);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 160)}`)).toEqual([]);
    const small = await page.locator(".btn:visible, .link:visible, .site button:visible, .site summary:visible").evaluateAll((all) => all.filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.outerHTML.slice(0, 100)));
    expect(small).toEqual([]);
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("all four comparisons, the menu and the answers can be read", async ({ page }, info) => {
    await page.goto("/");
    await expect(page.locator(".compare__panel:visible")).toHaveCount(4);
    await page.locator("#works-today summary").click();
    await expect(page.locator("#works-today .question__answer")).toBeVisible();
    await expect(page.locator("[data-site-header]").getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/sign-in");
    if (!isMobileProject(info)) return;
    await page.locator(".site-menu summary").click();
    await expect(page.locator("#mobile-menu")).toBeVisible();
  });
});
