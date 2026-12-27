import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { TOUR_INVITE, TOUR_INVITE_KEY } from "../lib/firstVisit";
import { TOUR, TOUR_DECISIONS, TOUR_REPORT_NOTE, TOUR_STEPS, tourAnswer, type TourEdits } from "../lib/quickTour";
import type { DecisionId } from "../lib/decisions";
import { docTop, expect, isMobileProject, scrollToY, test } from "./fixtures";

// The homepage's quick tour, and the invitation to it for people who are here for the first time.

const tourButton = (page: Page) => page.locator("#how-it-works").getByRole("button", { name: "Take a tour" });
const tour = (page: Page) => page.getByRole("dialog", { name: "Take a tour" });
const invitation = (page: Page) => page.getByRole("region", { name: "Take a tour" });
const next = (page: Page) => tour(page).getByRole("button", { name: "Next" });
const step = (page: Page, number: number) => tour(page).getByRole("heading", { level: 2, name: TOUR_STEPS[number - 1].title });
const usd = (value: number) => `$${Math.round(value).toLocaleString("en-US")}`;

async function openTour(page: Page) {
  await page.goto("/", { waitUntil: "load" });
  await tourButton(page).click();
  await expect(step(page, 1)).toBeVisible({ timeout: 30_000 }); // the first time the server has to build it
}

function answerOf(id: DecisionId, edits: TourEdits = {}) {
  const { report, insight } = tourAnswer(id, edits);
  if (report.status !== "ok" || !insight) throw new Error(`${id} has no answer`);
  return { option: report.recommendation, ahead: `About ${usd(report.advantage)} ahead ${report.horizon}`, reason: insight.reason, scenarios: report.scenarios.map(({ advantage }) => `${usd(advantage)} ahead`) };
}

/** The first chapter fills the screen: the cover's buttons are gone. */
async function goToFirstChapter(page: Page, into = 0) {
  await scrollToY(page, (await docTop(page, "#independence")) + into, 900);
}

test.describe("the row on the cover", () => {
  const SIZES = [[1440, 900], [820, 1180], [390, 844], [360, 640], [320, 640], [844, 390]] as const;
  for (const [width, height] of SIZES) {
    test(`${width}x${height}: everything is on the first screen, one button and one link`, async ({ page }, info) => {
      test.skip(info.project.name !== "chromium-desktop", "geometry: once is enough");
      await page.setViewportSize({ width, height });
      await page.goto("/", { waitUntil: "load" });
      const row = page.locator("#top .cover-actions");
      // At one and the same moment: the photo's slow movement carries the words a fraction of a pixel along.
      const [gold, sample] = await row.evaluate((el) =>
        ["Open the dashboard", "See a sample answer"].map((name) => {
          const link = Array.from(el.querySelectorAll("a")).find((a) => a.textContent?.trim() === name)!;
          return link.getBoundingClientRect().toJSON() as DOMRect;
        }),
      );
      const headline = (await page.locator("#hero-title").boundingBox())!;
      expect(headline.y).toBeGreaterThan(60);
      for (const box of [gold, sample]) {
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      await expect(row.locator("a, button")).toHaveCount(2);
      // Beside the button, or on a phone under it.
      expect(sample.x >= gold.x + gold.width || sample.y >= gold.y + gold.height).toBe(true);
    });
  }

  test("one gold button, and the tour beside the steps says that it opens a dialog", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await expect(page.locator("#top .mk-btn")).toHaveCount(1);
    await expect(tourButton(page)).toHaveAttribute("aria-haspopup", "dialog");
    await expect(page.locator("dialog")).toHaveCount(0);
  });
});

test.describe("without JS", () => {
  test.use({ javaScriptEnabled: false });
  test("the control leads to the pictures of the dashboard, and nobody is invited", async ({ page }) => {
    await page.goto("/");
    const link = page.locator("#how-it-works").getByRole("link", { name: "Take a tour" });
    await expect(link).toHaveAttribute("href", "/about#dashboard");
    await link.click();
    await expect(page).toHaveURL(/\/about#dashboard$/);
    await expect(page.locator("#dashboard")).toBeInViewport();
    await expect(page.locator(".invite")).toHaveCount(0);
  });
});

test.describe("the four steps", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  for (const { id, label } of TOUR_DECISIONS) {
    test(`${id}: the answer is worked out from the figures of step two`, async ({ page }) => {
      await openTour(page);
      await tour(page).getByText(label, { exact: true }).click();
      await expect(tour(page).getByRole("radio", { name: label })).toBeChecked();
      await expect(step(page, 1)).toBeVisible(); // choosing does not move on by itself
      await next(page).click();

      await expect(step(page, 2)).toBeVisible();
      const start = tourAnswer(id, {}).valueOf;
      for (const field of TOUR[id].fields) await expect(tour(page).getByLabel(field.label, { exact: true })).toHaveValue(String(start(field.key)));
      await expect(tour(page).getByText("Sample data").first()).toBeVisible();
      const [first] = TOUR[id].fields;
      const typed = { [first.key]: Math.round(start(first.key) * 1.2) };
      await tour(page).getByLabel(first.label, { exact: true }).fill(String(typed[first.key]));
      await expect(tour(page).getByText("Your figure")).toHaveCount(1);
      await next(page).click();

      const answer = answerOf(id, typed);
      await expect(step(page, 3)).toBeVisible();
      await expect(tour(page).getByRole("heading", { name: answer.option, exact: true })).toBeVisible();
      await expect(tour(page).getByText(answer.ahead)).toBeVisible();
      await expect(tour(page).getByText(answer.reason)).toBeVisible();
      await expect(tour(page).getByText("Estimated better option")).toBeVisible();
      await next(page).click();

      await expect(step(page, 4)).toBeVisible();
      const { lever } = TOUR[id];
      const slider = tour(page).getByRole("slider", { name: lever.label });
      await slider.press("Home");
      const moved = answerOf(id, { ...typed, [lever.key]: Number(await slider.inputValue()) });
      expect(moved.ahead).not.toBe(answer.ahead);
      await expect(tour(page).getByText(moved.ahead)).toBeVisible();
      await expect(tour(page).getByRole("list", { name: "Three scenarios" }).getByRole("listitem")).toHaveText(moved.scenarios.map((text) => new RegExp(`${text.replace("$", "\\$")}$`)));
      await expect(tour(page).getByText(TOUR_REPORT_NOTE)).toBeVisible();
      await expect(tour(page).getByRole("link", { name: "Open the dashboard" })).toHaveAttribute("href", `/demo-dashboard-max?view=capital_decision&decision=${id}`);
    });
  }

  test("the last button opens the same answer in the sample dashboard", async ({ page }) => {
    test.slow(); // the dashboard is a page of its own
    await openTour(page);
    await tour(page).getByText("Sell or rent out", { exact: true }).click();
    for (let i = 0; i < 3; i++) await next(page).click();
    const { ahead } = answerOf("sell_vs_rent");
    await expect(tour(page).getByText(ahead)).toBeVisible();
    await tour(page).getByRole("link", { name: "Open the dashboard" }).click();
    await expect(page).toHaveURL(/\/demo-dashboard-max\?view=capital_decision&decision=sell_vs_rent$/, { timeout: 60_000 });
    await expect(page.locator("#workspace-content").getByText(ahead).locator("visible=true").first()).toBeVisible({ timeout: 60_000 });
    // The page there scrolls as ever.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).not.toBe("hidden");
  });

  test("a figure that is missing is asked for, and no answer is made up", async ({ page }) => {
    await openTour(page);
    await next(page).click();
    await tour(page).getByLabel("Rent you pay ($/mo)").fill("0");
    await next(page).click();
    await expect(tour(page).getByText("Still needed: The monthly rent")).toBeVisible();
    await expect(tour(page).getByText(/ahead over/)).toHaveCount(0);
  });

  test("no step has an accessibility problem, and none is wider than a 320px screen", async ({ page }) => {
    for (const width of [null, 320]) {
      if (width) await page.setViewportSize({ width, height: 640 });
      await openTour(page);
      for (let i = 1; i <= TOUR_STEPS.length; i++) {
        await expect(step(page, i)).toBeVisible();
        await page.waitForTimeout(150);
        const { violations } = await new AxeBuilder({ page }).include("dialog").analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`), `step ${i}`).toEqual([]);
        const fit = await tour(page).evaluate((el) => {
          const box = el.getBoundingClientRect();
          const small = Array.from(el.querySelectorAll<HTMLElement>("button, a, input:not(.sr-only):not([type=range]), label.tour-choice")).filter((c) => c.getBoundingClientRect().height < 44).map((c) => c.outerHTML.slice(0, 80));
          const out = Array.from(el.querySelectorAll<HTMLElement>("*")).filter((c) => c.getClientRects().length && !c.closest(".sr-only") && (c.getBoundingClientRect().right > box.right + 1 || c.getBoundingClientRect().left < box.left - 1)).map((c) => c.outerHTML.slice(0, 80));
          return { small, out, isInside: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight };
        });
        expect(fit, `step ${i}`).toEqual({ small: [], out: [], isInside: true });
        if (i < TOUR_STEPS.length) await next(page).click();
      }
    }
  });
});

test.describe("the figures type themselves in", () => {
  test("in about two seconds, once, and never past somebody who types their own", async ({ page }) => {
    await openTour(page);
    await next(page).click();
    const years = tour(page).getByLabel("Expected time in the home (years)");
    await expect(years).toHaveValue("");
    await expect(years).toHaveValue("7", { timeout: 6000 });
    await expect(tour(page).getByLabel("Price of the home ($)")).toHaveValue("425000");
    await expect(step(page, 2)).toBeVisible(); // it does not move on by itself
    await tour(page).getByRole("button", { name: "Back" }).click();
    await next(page).click();
    await expect(years).toHaveValue("7", { timeout: 300 });

    await tour(page).getByRole("button", { name: "Back" }).click();
    await tour(page).getByText("Sell or rent out", { exact: true }).click();
    await next(page).click();
    await tour(page).getByLabel("Rent it would bring ($/mo)").fill("3100");
    await page.waitForTimeout(2500);
    await expect(tour(page).getByLabel("Rent it would bring ($/mo)")).toHaveValue("3100");
    await expect(tour(page).getByLabel("Home value today ($)")).toHaveValue("425000");
  });

  test("somebody who goes to a field with the keyboard types over the whole figure", async ({ page }, info) => {
    test.skip(isMobileProject(info), "a keyboard");
    await openTour(page);
    await next(page).click();
    const price = tour(page).getByLabel("Price of the home ($)");
    await price.focus();
    await expect(price).toHaveValue("425000", { timeout: 300 });
    await page.keyboard.type("390000");
    await expect(price).toHaveValue("390000");
  });
});

test.describe("the dialog", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("works from the keyboard alone: focus goes in, stays in and comes back", async ({ page }, info) => {
    test.skip(isMobileProject(info), "a keyboard");
    await page.goto("/", { waitUntil: "load" });
    await tourButton(page).focus();
    await page.keyboard.press("Space");
    await expect(step(page, 1)).toBeFocused({ timeout: 30_000 });
    const before = await page.evaluate(() => scrollY);

    // All the way round, forwards and backwards.
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press(key);
        expect(await page.evaluate(() => Boolean(document.activeElement?.closest("dialog"))), `${key} ${i}`).toBe(true);
      }
    }

    await step(page, 1).focus();
    await page.keyboard.press("ArrowLeft"); // there is nothing before the first
    await expect(step(page, 1)).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(step(page, 2)).toBeVisible();
    await expect(tour(page).getByText("Step 2 of 4: Enter your numbers")).toBeAttached(); // said aloud

    // In a field the arrows belong to the field.
    const price = tour(page).getByLabel("Price of the home ($)");
    await price.focus();
    await page.keyboard.press("ArrowRight");
    await expect(step(page, 2)).toBeVisible();

    await next(page).focus();
    await page.keyboard.press("Enter");
    await expect(step(page, 3)).toBeVisible();
    await expect(next(page)).toBeFocused();
    await expect(tour(page).getByText("Step 3 of 4: See the result")).toBeAttached();
    await page.keyboard.press("Enter");
    await expect(step(page, 4)).toBeFocused(); // "Next" is gone: the focus is not lost with it

    await page.keyboard.press("Escape");
    await expect(tour(page)).toHaveCount(0);
    await expect(tourButton(page)).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(before);
  });

  test("closes by its button, by Skip and by a press outside, and gives the focus back each time", async ({ page }) => {
    await openTour(page);
    const ways: (() => Promise<void>)[] = [
      () => tour(page).getByRole("button", { name: "Close the tour" }).click(),
      () => tour(page).getByRole("button", { name: "Skip" }).click(),
      () => page.mouse.click(4, 4),
    ];
    for (const [i, close] of ways.entries()) {
      if (i > 0) await tourButton(page).click();
      await expect(step(page, 1)).toBeVisible();
      await close();
      await expect(tour(page)).toHaveCount(0);
      await expect(tourButton(page)).toBeFocused();
    }
    // The browser hands the focus back at once, and says that the dialog is closed a moment later.
    await expect(page.locator("html")).not.toHaveClass(/tour-open/);
  });

  test("marking a figure with the mouse past the edge does not close it", async ({ page }, info) => {
    test.skip(isMobileProject(info), "a mouse");
    await openTour(page);
    await next(page).click();
    const field = (await tour(page).getByLabel("Price of the home ($)").boundingBox())!;
    await page.mouse.move(field.x + 60, field.y + 20);
    await page.mouse.down();
    await page.mouse.move(20, field.y + 20, { steps: 4 });
    await page.mouse.up();
    await expect(step(page, 2)).toBeVisible();
  });

  test("the page behind stands still and can't be pressed", async ({ page }, info) => {
    test.skip(isMobileProject(info), "a wheel");
    await page.goto("/", { waitUntil: "load" });
    await scrollToY(page, (await docTop(page, "#how-it-works")) - 200, 900);
    const width = () => page.locator("#top").evaluate((el) => el.getBoundingClientRect().width);
    const [before, y] = [await width(), await page.evaluate(() => scrollY)];
    await tourButton(page).click();
    await expect(step(page, 1)).toBeVisible({ timeout: 30_000 });
    expect(await width()).toBe(before); // nothing jumps sideways
    for (const [x, down] of [[20, 500], [720, 450]]) {
      await page.mouse.move(x, down);
      await page.mouse.wheel(0, 900);
    }
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => scrollY)).toBe(y);
    expect(await page.evaluate(() => document.elementFromPoint(100, 100)?.closest("dialog") !== null)).toBe(true);
  });

  test("a double click moves one step, and does not press the button that comes under it", async ({ page }) => {
    await openTour(page);
    await next(page).dblclick();
    await expect(step(page, 2)).toBeVisible();
    await next(page).click();
    await next(page).dblclick();
    await expect(step(page, 4)).toBeVisible();
    await page.waitForTimeout(400);
    expect(new URL(page.url()).pathname).toBe("/");
  });
});

test.describe("the invitation", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("comes after the cover, says who it is for, takes no focus and moves nothing", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(1200);
    await expect(invitation(page)).toBeHidden();
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await goToFirstChapter(page);
    await expect(invitation(page)).toBeVisible();
    await expect(invitation(page)).toContainText(`${TOUR_INVITE.question} ${TOUR_INVITE.offer}`);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
    const { violations } = await new AxeBuilder({ page }).include(".invite").analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    await page.emulateMedia({ media: "print" });
    await expect(invitation(page)).toBeHidden();
    await page.emulateMedia({ media: "screen" });
    await scrollToY(page, 0, 900);
    await expect(invitation(page)).toBeHidden();
  });

  test("never lies over a control, the menu or the way back to the top", async ({ page }) => {
    test.slow();
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(500);
    const [end, vh] = [(await docTop(page, "#decisions")) + 400, await page.evaluate(() => innerHeight)];
    let seen = 0;
    const look = () =>
      page.evaluate(() => {
        const bar = document.querySelector<HTMLElement>(".invite")!;
        if (getComputedStyle(bar).visibility === "hidden") return null;
        const place = bar.getBoundingClientRect();
        // What one would press at each control's middle has to be that control, or something of the page that covers it anyway.
        const under = Array.from(document.querySelectorAll("a[href], button, input, summary, [role=tab]")).filter((el) => {
          const box = el.getBoundingClientRect();
          const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
          return !bar.contains(el) && box.width > 0 && getComputedStyle(el).visibility !== "hidden" && bar.contains(document.elementFromPoint(x, y)) && !el.closest(".cover-act");
        });
        const actions = document.querySelector(".cover-actions")!.getBoundingClientRect();
        const chapter = document.getElementById("independence")!.getBoundingClientRect();
        const isCoverDone = actions.bottom <= 0 || chapter.top <= actions.top + 1;
        return { under: under.map((el) => el.outerHTML.slice(0, 90)), isCoverDone, isInside: place.left >= 0 && place.right <= innerWidth && place.bottom <= innerHeight };
      });
    const positions = Array.from({ length: Math.ceil(end / (vh * 0.31)) }, (_, i) => Math.round(i * vh * 0.31));
    // Down, then up again: that is when the way back to the top comes on a phone.
    for (const y of [...positions, ...positions.reverse()]) {
      await scrollToY(page, y, 750);
      const state = await look();
      if (state) {
        seen++;
        expect(state, `at ${y}`).toEqual({ under: [], isCoverDone: true, isInside: true });
      }
    }
    expect(seen).toBeGreaterThan(1);
    await scrollToY(page, await page.evaluate(() => document.documentElement.scrollHeight), 900);
    await expect(invitation(page)).toBeHidden();
  });

  test("goes where the steps begin: the tour has a link of its own there", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await goToFirstChapter(page);
    await expect(invitation(page)).toBeVisible();
    await scrollToY(page, (await docTop(page, "#how-it-works")) - 120, 900);
    await expect(tourButton(page)).toBeInViewport();
    await expect(invitation(page)).toBeHidden();
  });

  test("dismissed, it is gone for good", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await goToFirstChapter(page);
    const before = await page.evaluate(() => scrollY);
    await invitation(page).getByRole("button", { name: TOUR_INVITE.dismiss }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".invite")).toHaveCount(0);
    await expect(page.locator("#independence-title")).toBeFocused(); // the keyboard keeps its place
    expect(await page.evaluate(() => scrollY)).toBe(before);
    expect(await page.evaluate((key) => localStorage.getItem(key), TOUR_INVITE_KEY)).toBe("dismissed");
    await page.reload({ waitUntil: "load" });
    await goToFirstChapter(page, 40);
    await expect(page.locator(".invite")).toHaveCount(0);
  });

  test("starts the tour, and does not come back when that is closed", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    await goToFirstChapter(page);
    const before = await page.evaluate(() => scrollY);
    await invitation(page).getByRole("button", { name: TOUR_INVITE.start }).click();
    await expect(step(page, 1)).toBeVisible({ timeout: 30_000 });
    await page.keyboard.press("Escape");
    await expect(tour(page)).toHaveCount(0);
    await expect(page.locator("#independence-title")).toBeFocused();
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => scrollY)).toBe(before);
    await expect(page.locator(".invite")).toHaveCount(0);
    await page.reload({ waitUntil: "load" });
    await goToFirstChapter(page, 40);
    await expect(page.locator(".invite")).toHaveCount(0);
  });

  test("whoever took the tour from the button is not asked", async ({ page }) => {
    await openTour(page);
    await page.keyboard.press("Escape");
    await goToFirstChapter(page);
    await expect(page.locator(".invite")).toHaveCount(0);
    expect(await page.evaluate((key) => localStorage.getItem(key), TOUR_INVITE_KEY)).toBe("started");
  });

  test("waits while the menu is open", async ({ page }, info) => {
    test.skip(!isMobileProject(info), "the phone's menu");
    await page.goto("/", { waitUntil: "load" });
    await goToFirstChapter(page);
    await expect(invitation(page)).toBeVisible();
    await page.locator("[data-site-header]").getByRole("button", { name: /menu/i }).click();
    await expect(invitation(page)).toBeHidden();
  });

  for (const kind of ["blocked", "full"] as const) {
    test(`nobody is asked where the browser's storage is ${kind}`, async ({ page }) => {
      await page.addInitScript((isBlocked) => {
        const fail = () => { throw new DOMException("no storage"); };
        if (isBlocked) Object.defineProperty(window, "localStorage", { get: fail });
        else Storage.prototype.setItem = fail;
      }, kind === "blocked");
      await page.goto("/", { waitUntil: "load" });
      await goToFirstChapter(page);
      await page.waitForTimeout(600);
      await expect(page.locator(".invite")).toHaveCount(0);
      // The tour itself needs none.
      await tourButton(page).click();
      await expect(step(page, 1)).toBeVisible({ timeout: 30_000 });
    });
  }
});
