import { expect, isMobileProject, scrollElementToTop, scrollToY, test } from "./fixtures";
import { dashboardHref } from "../components/marketing/dashboard/links";
import { DASHBOARD_VIEWS } from "../components/marketing/dashboard/views";

// The parts one can press: the photographs of chapter 3, the dashboard of chapter 4, the rooms of
// chapter 5 (where there is no film), the steps of chapter 6 and the questions of chapter 7.

test("3: a closed photo opens on a press, not on a hover, and one is open at a time", async ({ page }, info) => {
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

test("3: no question is cut off at any width", async ({ page }, info) => {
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

test("3: an open photo's question stands clear of the text under it at any width", async ({ page }, info) => {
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

test("4: each tab shows its own page of the dashboard, also after quick presses, and opens that page", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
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
    await expect(open.locator("a")).toHaveAttribute("href", dashboardHref(view.id));
    await expect(page.locator("#dashboard").getByRole("link", { name: "Open the sample dashboard" })).toHaveAttribute("href", dashboardHref(view.id));
  }
  await page.locator("#dashboard").getByRole("link", { name: "Open the sample dashboard" }).click();
  await expect(page).toHaveURL(/\/demo-dashboard-max\?view=renovation/);
});

test("5: the film's total stands beside the dashboard's, and no slide show repeats the film", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator(".cinema-track")).not.toHaveAttribute("data-mode", "pending");
  await expect(page.locator(".rooms")).toBeHidden();
  const bills = page.locator("#tours-end .bill");
  await expect(bills).toHaveCount(2);
  await bills.first().scrollIntoViewIfNeeded();
  await expect(bills.last()).toContainText("Loan payment");
  await expect(page.locator("#tours-end").getByRole("link", { name: "See these costs in the dashboard" })).toHaveAttribute("href", dashboardHref("financial"));
});

test("6: the scene holds still, turns with the scroll and with a press", async ({ page }, info) => {
  await page.goto("/", { waitUntil: "load" });
  if (isMobileProject(info)) {
    await expect(page.locator(".method-steps button")).toHaveCount(0);
    await scrollElementToTop(page, "#how-it-works", 0, 600);
    for (const sheet of await page.locator(".method-sheet").all()) await expect(sheet).toBeVisible();
    return;
  }
  const { top, vh } = await page.locator("#how-it-works").evaluate((el) => ({ top: el.getBoundingClientRect().top + scrollY, vh: innerHeight }));
  const now = page.locator(".method-steps [aria-current=step]");
  for (const [at, step] of [[0.24, "Tell us about the home."], [1, "We do the math."], [1.76, "You get a clear answer."]] as const) {
    await scrollToY(page, top + vh * at, 700);
    await expect(now).toContainText(step);
  }
  await page.locator(".method-steps button").first().click();
  await expect(now).toContainText("Tell us about the home.");
});

test.describe("without the film", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("5: the rooms turn by button and by arrow key, and stop at both ends", async ({ page }) => {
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
  await expect(question).not.toHaveAttribute("data-fold", /.*/);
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
