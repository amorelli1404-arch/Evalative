import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { ASSUMPTIONS_STORAGE_KEY } from "../lib/assumptionStorage";
import { GUIDE_SEEN_KEY } from "../lib/decisionGuide";
import { TOUR_INVITE, TOUR_INVITE_KEY } from "../lib/firstVisit";
import { LOCAL_PORTFOLIO_KEY } from "../lib/localPortfolio";
import { profileKey } from "../lib/personalSlots";
import { DEFAULT_ASSUMPTIONS } from "../lib/premiumTypes";
import { GUIDE_SNAPSHOT_KEY, GUIDE_STEPS, PUT_BACK } from "../lib/quickGuide";
import { logInAs } from "./account";
import { expect, isMobileProject, openFigures, test } from "./fixtures";

// The dashboard's Quick guide: six steps on the real controls, and the figures tried out in it given back.

type Tier = keyof typeof GUIDE_STEPS;
const TIERS = ["max", "pro"] as const;
const PATHS: Record<Tier, string> = { max: "/demo-dashboard-max", pro: "/demo-dashboard-pro" };
/** Where the inputs, the comparison, the results and the assumptions are on each plan. */
const WORK_VIEW: Record<Tier, RegExp> = { max: /view=capital_decision&decision=rent_vs_buy$/, pro: /view=financial$/ };
const INPUTS = 1;
const LAST = 5;

const content = (page: Page) => page.locator("#workspace-content");
const guideButton = (page: Page) => page.getByRole("button", { name: "Quick guide" });
const tip = (page: Page, tier: Tier, index: number) => page.getByRole("dialog", { name: GUIDE_STEPS[tier][index].title });
const anyTip = (page: Page) => page.locator('[role="dialog"][data-side]');
const question = (page: Page) => page.getByRole("dialog", { name: PUT_BACK.title });
const ring = (page: Page) => page.locator("[data-guide-ring]");
const invitation = (page: Page) => page.getByRole("region", { name: TOUR_INVITE.question });
/** The rent on the Max decision page, and the answer that follows from it. */
const rent = (page: Page) => content(page).getByLabel("Rent you pay ($/mo)", { exact: true });
const answer = (page: Page) => content(page).getByText(/^About \$[\d,]+ ahead /).locator("visible=true").first();
/** On the figures the reader changed. They count also while the form is closed. */
const ownMarks = (page: Page) => page.locator('[data-guide="figures"]').getByText("Your figure", { exact: true });
const storedFigures = (page: Page) => page.evaluate((key) => localStorage.getItem(key), ASSUMPTIONS_STORAGE_KEY);
const address = (page: Page) => page.evaluate(() => `${location.pathname}${location.search}`);

/** The page has taken over from the server's drawing of it once the invitation has been decided on. */
async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: "load" });
  // Asked of the page itself: Playwright's own text search skips what stands in a <script>, and would never wait.
  await page.waitForFunction((key) => !Array.from(document.scripts).some(({ textContent }) => textContent?.includes(`localStorage.getItem('${key}')===null`)), TOUR_INVITE_KEY);
}

async function start(page: Page, tier: Tier) {
  await guideButton(page).click();
  await expect(tip(page, tier, 0)).toBeFocused();
}

/** On to the step at `index`, from the one before it. */
async function goTo(page: Page, tier: Tier, index: number, from = 0) {
  for (let step = from; step < index; step += 1) {
    await tip(page, tier, step).getByRole("button", { name: "Next" }).click();
    await expect(tip(page, tier, step + 1)).toBeFocused();
  }
}

interface Boxes {
  tip: DOMRect;
  ring: DOMRect;
  target: DOMRect;
  width: number;
  height: number;
}

/** The tooltip, its ring, and the control the ring should be on. */
function boxes(page: Page, selector: string): Promise<Boxes | null> {
  return page.evaluate((target) => {
    const control = Array.from(document.querySelectorAll(target)).find((element) => element.getClientRects().length > 0);
    const parts = [document.querySelector('[role="dialog"][data-side]'), document.querySelector("[data-guide-ring]"), control];
    if (parts.some((part) => !part)) return null;
    const [tipBox, ringBox, targetBox] = parts.map((part) => part!.getBoundingClientRect().toJSON() as DOMRect);
    return { tip: tipBox, ring: ringBox, target: targetBox, width: document.documentElement.clientWidth, height: window.innerHeight };
  }, selector);
}

/** The ring is around the named control, that control is in view, and the tooltip is on the screen. */
async function expectAnchored(page: Page, selector: string) {
  await expect(async () => {
    const now = await boxes(page, selector);
    expect(now).not.toBeNull();
    const { tip: at, ring: around, target, width, height } = now!;
    expect(Math.abs(around.top - (target.top - 6))).toBeLessThanOrEqual(2);
    expect(Math.abs(around.bottom - (target.bottom + 6))).toBeLessThanOrEqual(2);
    expect(Math.abs(around.left - Math.max(1, target.left - 6))).toBeLessThanOrEqual(2);
    expect(target.top).toBeLessThan(height);
    expect(target.bottom).toBeGreaterThan(0);
    expect(at.left).toBeGreaterThanOrEqual(0);
    expect(at.top).toBeGreaterThanOrEqual(0);
    expect(at.right).toBeLessThanOrEqual(width);
    expect(at.bottom).toBeLessThanOrEqual(height);
    // Whatever fits beside its tooltip is not covered by it.
    if (target.height < 200) expect(at.left >= target.right || at.right <= target.left || at.top >= target.bottom || at.bottom <= target.top).toBe(true);
  }).toPass({ timeout: 8000 });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1"));
});

for (const tier of TIERS) {
  test(`${tier}: six steps, each on its own control, forward and back`, async ({ page }) => {
    const steps = GUIDE_STEPS[tier];
    await open(page, PATHS[tier]);
    await start(page, tier);
    for (const [index, step] of steps.entries()) {
      const dialog = tip(page, tier, index);
      await expect(dialog).toBeFocused();
      await expect(dialog).toContainText(step.text);
      await expect(dialog).toContainText(`${index + 1} of ${steps.length}`);
      await expect(anyTip(page)).toHaveCount(1);
      if (step.view) await expect(page).toHaveURL(WORK_VIEW[tier]);
      await expectAnchored(page, step.target);
      if (index < LAST) await dialog.getByRole("button", { name: "Next" }).click();
    }
    await expect(tip(page, tier, LAST).getByRole("button", { name: "Next" })).toHaveCount(0);
    for (let index = LAST; index > 0; index -= 1) await tip(page, tier, index).getByRole("button", { name: "Back" }).click();
    await expect(tip(page, tier, 0)).toBeFocused();
    await expect(tip(page, tier, 0).getByRole("button", { name: "Back" })).toHaveCount(0);
    await expectAnchored(page, steps[0].target);
    await goTo(page, tier, LAST);
    await tip(page, tier, LAST).getByRole("button", { name: "Done" }).click();
    // Nothing was changed, so nothing is asked; the page stays where a comparison starts.
    await expect(anyTip(page)).toHaveCount(0);
    await expect(ring(page)).toHaveCount(0);
    await expect(guideButton(page)).toBeFocused();
    await expect(page).toHaveURL(WORK_VIEW[tier]);
    expect(await page.evaluate((key) => sessionStorage.getItem(key), GUIDE_SNAPSHOT_KEY)).toBeNull();
  });

  for (const width of [320, 820]) {
    test(`${tier}: every step fits a screen ${width}px wide`, async ({ page }, info) => {
      test.skip(!isMobileProject(info), "narrow screens");
      await page.setViewportSize({ width, height: 700 });
      await open(page, PATHS[tier]);
      await start(page, tier);
      for (const [index, step] of GUIDE_STEPS[tier].entries()) {
        await expect(tip(page, tier, index)).toBeFocused();
        await expectAnchored(page, step.target);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
        for (const button of await tip(page, tier, index).getByRole("button").all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        if (index < LAST) await tip(page, tier, index).getByRole("button", { name: "Next" }).click();
      }
    });
  }

  test(`${tier}: Escape closes any step and returns to where the reader was`, async ({ page }) => {
    const from = `${PATHS[tier]}?view=properties`;
    await open(page, from);
    for (let index = 0; index <= LAST; index += 1) {
      await start(page, tier);
      await goTo(page, tier, index);
      await page.keyboard.press("Escape");
      await expect(anyTip(page)).toHaveCount(0);
      await expect(guideButton(page)).toBeFocused();
      expect(await address(page)).toBe(from);
      await expect(content(page).getByRole("heading", { name: "All properties" }).or(content(page).getByRole("heading").first()).first()).toBeVisible();
    }
  });
}

test("a number changed during the guide changes the answer, and goes back as it was", async ({ page }) => {
  await open(page, PATHS.max);
  await start(page, "max");
  await goTo(page, "max", INPUTS);
  const before = { answer: await answer(page).innerText(), rent: await rent(page).inputValue(), marks: await ownMarks(page).count(), stored: await storedFigures(page) };
  expect(before.marks).toBe(0);
  await rent(page).fill("3900");
  await expect(answer(page)).not.toHaveText(before.answer);
  await expect(ownMarks(page)).toHaveCount(1);
  await expect(tip(page, "max", INPUTS)).toBeVisible();
  await goTo(page, "max", LAST, INPUTS);
  await tip(page, "max", LAST).getByRole("button", { name: "Done" }).click();
  await expect(question(page)).toBeFocused();
  await expect(question(page).getByRole("button").first()).toHaveText(PUT_BACK.putBack);
  await question(page).getByRole("button", { name: PUT_BACK.putBack }).click();
  await expect(anyTip(page)).toHaveCount(0);
  await expect(guideButton(page)).toBeFocused();
  await expect(rent(page)).toHaveValue(before.rent);
  await expect(answer(page)).toHaveText(before.answer);
  await expect(ownMarks(page)).toHaveCount(before.marks);
  await expect(page.getByRole("status").filter({ hasText: PUT_BACK.done })).toHaveCount(1);
  // Also after a reload: the figures kept in the browser are the earlier ones.
  await page.reload({ waitUntil: "load" });
  await expect(rent(page)).toHaveValue(before.rent);
  await expect(ownMarks(page)).toHaveCount(before.marks);
  await expect(question(page)).toHaveCount(0);
});

test("the reader's own figures are still their own after the guide", async ({ page }) => {
  await open(page, `${PATHS.max}?view=capital_decision&decision=rent_vs_buy`);
  await openFigures(page);
  await rent(page).fill("2750");
  await rent(page).blur();
  const marks = await ownMarks(page).count();
  const own = await answer(page).innerText();
  await start(page, "max");
  await goTo(page, "max", INPUTS);
  await rent(page).fill("5000");
  await expect(answer(page)).not.toHaveText(own);
  await page.keyboard.press("Escape");
  await question(page).getByRole("button", { name: PUT_BACK.putBack }).click();
  await expect(rent(page)).toHaveValue("2750");
  await expect(answer(page)).toHaveText(own);
  await expect(ownMarks(page)).toHaveCount(marks);
});

test("changes can be kept", async ({ page }) => {
  await open(page, PATHS.max);
  await start(page, "max");
  await goTo(page, "max", INPUTS);
  await rent(page).fill("3900");
  const changed = await answer(page).innerText();
  await tip(page, "max", INPUTS).getByRole("button", { name: "Close the guide" }).click();
  await question(page).getByRole("button", { name: PUT_BACK.keep }).click();
  await expect(anyTip(page)).toHaveCount(0);
  await open(page, `${PATHS.max}?view=capital_decision&decision=rent_vs_buy`);
  await expect(rent(page)).toHaveValue("3900");
  await expect(answer(page)).toHaveText(changed);
  await expect(question(page)).toHaveCount(0);
});

test("Pro: a changed number moves the results, and Escape on the question puts it back", async ({ page }) => {
  await open(page, PATHS.pro);
  await start(page, "pro");
  await goTo(page, "pro", INPUTS);
  const price = page.locator('[data-guide="model-inputs"]').getByRole("spinbutton").or(page.locator('[data-guide="model-inputs"]').getByRole("textbox")).locator("visible=true").first();
  const results = page.locator('[data-guide="model-results"]');
  const before = { price: await price.inputValue(), results: await results.innerText() };
  await price.fill("610000");
  await price.blur();
  await expect(results).not.toHaveText(before.results, { useInnerText: true });
  await page.keyboard.press("Escape");
  await expect(question(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(anyTip(page)).toHaveCount(0);
  await open(page, `${PATHS.pro}?view=financial`);
  await expect(price).toHaveValue(before.price);
  await expect(results).toHaveText(before.results, { useInnerText: true });
});

test("a page reloaded in the middle offers the earlier figures", async ({ page }) => {
  await open(page, PATHS.max);
  await start(page, "max");
  await goTo(page, "max", INPUTS);
  const before = { rent: await rent(page).inputValue(), marks: await ownMarks(page).count() };
  await rent(page).fill("3900");
  await rent(page).blur();
  await page.reload({ waitUntil: "load" });
  await expect(rent(page)).toHaveValue("3900");
  await expect(question(page)).toBeVisible();
  // Asked once: whatever is answered, it does not come back.
  await question(page).getByRole("button", { name: PUT_BACK.putBack }).click();
  await expect(rent(page)).toHaveValue(before.rent);
  await expect(ownMarks(page)).toHaveCount(before.marks);
  await page.reload({ waitUntil: "load" });
  await expect(rent(page)).toHaveValue(before.rent);
  await page.waitForTimeout(1200);
  await expect(anyTip(page)).toHaveCount(0);
});

test("a page reloaded with nothing changed asks nothing", async ({ page }) => {
  await open(page, PATHS.max);
  await start(page, "max");
  await goTo(page, "max", INPUTS);
  await page.reload({ waitUntil: "load" });
  await expect(answer(page)).toBeVisible();
  await page.waitForTimeout(1200);
  await expect(anyTip(page)).toHaveCount(0);
});

test("the button starts the guide over, and the figures from the first start still count", async ({ page }) => {
  await open(page, PATHS.max);
  await start(page, "max");
  await goTo(page, "max", INPUTS);
  const before = await rent(page).inputValue();
  await rent(page).fill("3900");
  await guideButton(page).click();
  await expect(tip(page, "max", 0)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(question(page)).toBeVisible();
  await guideButton(page).click();
  await expect(tip(page, "max", 0)).toBeFocused();
  await goTo(page, "max", INPUTS);
  await expect(rent(page)).toHaveValue("3900");
  await page.keyboard.press("Escape");
  await question(page).getByRole("button", { name: PUT_BACK.putBack }).click();
  await open(page, `${PATHS.max}?view=capital_decision&decision=rent_vs_buy`);
  await expect(rent(page)).toHaveValue(before);
});

test("the keyboard alone is enough, and reaches the control the step is about", async ({ page }) => {
  await open(page, PATHS.max);
  await guideButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(tip(page, "max", 0)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(tip(page, "max", INPUTS)).toBeFocused();
  await expectAnchored(page, GUIDE_STEPS.max[INPUTS].target);
  for (const name of ["Back", "Next", "Close the guide"]) {
    await page.keyboard.press("Tab");
    await expect(tip(page, "max", INPUTS).getByRole("button", { name })).toBeFocused();
  }
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.closest('[data-guide="figures"]') !== null)).toBe(true);
  await page.keyboard.press("Shift+Tab");
  await expect(tip(page, "max", INPUTS).getByRole("button", { name: "Close the guide" })).toBeFocused();
});

test("Escape closes an open explanation or menu before the guide", async ({ page }) => {
  await open(page, PATHS.max);
  await start(page, "max");
  await goTo(page, "max", INPUTS);
  await page.keyboard.press("Control+k");
  await expect(page.locator("dialog[open]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(tip(page, "max", INPUTS)).toBeVisible();
  await expectAnchored(page, GUIDE_STEPS.max[INPUTS].target);
  await page.locator('[data-guide="figures"] button[aria-describedby]').locator("visible=true").first().focus();
  await expect(page.getByRole("tooltip").locator("visible=true")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip").locator("visible=true")).toHaveCount(0);
  await expect(tip(page, "max", INPUTS)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(anyTip(page)).toHaveCount(0);
});

test("the browser's Back ends the guide on the page it leads to", async ({ page }) => {
  await open(page, PATHS.max);
  await start(page, "max");
  await goTo(page, "max", 2);
  await page.goBack();
  await expect(anyTip(page)).toHaveCount(0);
  await expect(ring(page)).toHaveCount(0);
  expect(await address(page)).toBe(PATHS.max);
  await start(page, "max");
});

test("a reader who goes elsewhere during the guide is left there", async ({ page }) => {
  await open(page, PATHS.max);
  await start(page, "max");
  await goTo(page, "max", INPUTS);
  await page.getByRole("navigation", { name: "Workspace sections" }).locator("visible=true").getByRole("button", { name: "Reports" }).click();
  await expect(page).toHaveURL(/view=export$/);
  // Its control is not on this page: the step waits in the corner, and can still be left.
  await expect(ring(page)).toHaveCount(0);
  await expect(tip(page, "max", INPUTS)).toBeInViewport({ ratio: 1 });
  await tip(page, "max", INPUTS).getByRole("button", { name: "Close the guide" }).click();
  await expect(anyTip(page)).toHaveCount(0);
  await expect(page).toHaveURL(/view=export$/);
});

test("the ring follows the page as it scrolls, changes and is resized", async ({ page }, info) => {
  await open(page, PATHS.max);
  await start(page, "max");
  await goTo(page, "max", 4);
  const { target } = GUIDE_STEPS.max[4];
  // The page glides to the step first. A click that has to be tried again would scroll it away from there.
  await expectAnchored(page, target);
  await expect.poll(() => page.evaluate(async () => {
    const before = window.scrollY;
    await new Promise((done) => setTimeout(done, 200));
    return window.scrollY - before;
  })).toBe(0);
  await page.locator(target).locator("visible=true").locator("summary").click();
  await expectAnchored(page, target);
  await page.evaluate(() => window.scrollBy({ top: -80, behavior: "instant" as ScrollBehavior }));
  await expectAnchored(page, target);
  await page.setViewportSize(isMobileProject(info) ? { width: 700, height: 700 } : { width: 1100, height: 800 });
  await expectAnchored(page, target);
  // Far down the page, then the phone is turned: the control is brought back.
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" as ScrollBehavior }));
  await page.setViewportSize(isMobileProject(info) ? { width: 412, height: 800 } : { width: 1280, height: 720 });
  await expectAnchored(page, target);
});

test("each home keeps its own figures through the guide", async ({ page }) => {
  const homes = [{ id: "local-a", name: "12 First Street", monthlyRent: 2100 }, { id: "local-b", name: "34 Second Street", monthlyRent: 2600 }]
    .map(({ id, name, monthlyRent }) => ({ id, name, location: "", savedAt: "2026-12-01T12:00:00.000Z", assumptions: { ...DEFAULT_ASSUMPTIONS, monthlyRent } }));
  const entries: [string, string][] = [
    [LOCAL_PORTFOLIO_KEY, JSON.stringify(homes)],
    [ASSUMPTIONS_STORAGE_KEY, JSON.stringify(homes[0].assumptions)],
    ["evalative.workspace.openOwn.v1", homes[0].id],
    [profileKey(null), JSON.stringify({ primaryPropertyId: null, onboarding: { status: "dismissed", step: "name" } })],
  ];
  await page.addInitScript((list) => list.forEach(([key, value]) => { if (localStorage.getItem(key) === null) localStorage.setItem(key, value); }), entries);
  const switchTo = async (name: string) => {
    await page.locator(".ws-switcher").locator("visible=true").filter({ hasText: /Street/ }).click();
    await page.locator("dialog[open]").getByText(name, { exact: true }).click();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
  };
  await open(page, `${PATHS.max}?view=capital_decision&decision=rent_vs_buy`);
  await expect(rent(page)).toHaveValue("2100");
  await start(page, "max");
  await goTo(page, "max", INPUTS);
  await rent(page).fill("4100");
  await rent(page).blur();
  await switchTo("34 Second Street");
  // The guide goes on with this home.
  await expect(page).toHaveURL(WORK_VIEW.max);
  await expect(rent(page)).toHaveValue("2600");
  await expectAnchored(page, GUIDE_STEPS.max[INPUTS].target);
  await tip(page, "max", INPUTS).getByRole("button", { name: "Close the guide" }).click();
  // Nothing was changed here. The question comes with the home it is about.
  await expect(anyTip(page)).toHaveCount(0);
  await switchTo("12 First Street");
  await expect(question(page)).toBeVisible();
  await question(page).getByRole("button", { name: PUT_BACK.putBack }).click();
  await open(page, `${PATHS.max}?view=capital_decision&decision=rent_vs_buy`);
  await expect(rent(page)).toHaveValue("2100");
});

test("a control that is missing does not stop the guide", async ({ page }) => {
  await open(page, PATHS.max);
  await page.evaluate(() => document.querySelectorAll('[data-guide="navigation"]').forEach((element) => element.removeAttribute("data-guide")));
  await guideButton(page).click();
  await expect(tip(page, "max", 0)).toBeFocused();
  await expect(tip(page, "max", 0)).toHaveAttribute("data-side", "docked");
  await expect(tip(page, "max", 0)).toBeInViewport({ ratio: 1 });
  await expect(ring(page)).toHaveCount(0);
  await goTo(page, "max", INPUTS);
  await expectAnchored(page, GUIDE_STEPS.max[INPUTS].target);
});

test.describe("the invitation", () => {
  // The first page offers the tour among the other ways to begin; the line stands above every other view.
  const VIEW = `${PATHS.max}?view=capital_decision`;

  test("the first page offers the tour once, among the ways to begin", async ({ page, context }) => {
    await logInAs(context, { name: null });
    await open(page, PATHS.max);
    await expect(invitation(page)).toHaveCount(0);
    await content(page).getByRole("button", { name: "Take the tour" }).click();
    await expect(tip(page, "max", 0)).toBeFocused();
  });

  test("is there for a newcomer, starts the guide, and does not come back", async ({ page }) => {
    await open(page, VIEW);
    await expect(invitation(page)).toContainText(`${TOUR_INVITE.question} ${TOUR_INVITE.offer}`);
    await invitation(page).getByRole("button", { name: TOUR_INVITE.start }).click();
    await expect(tip(page, "max", 0)).toBeFocused();
    await expect(invitation(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(anyTip(page)).toHaveCount(0);
    await open(page, `${PATHS.pro}?view=overview`);
    await expect(invitation(page)).toHaveCount(0);
  });

  test("can be dismissed for good, and leaves the button", async ({ page }) => {
    await open(page, `${PATHS.max}?view=capital_decision`);
    await invitation(page).getByRole("button", { name: TOUR_INVITE.dismiss }).click();
    await expect(invitation(page)).toHaveCount(0);
    await expect(guideButton(page)).toBeFocused();
    await open(page, VIEW);
    await expect(invitation(page)).toHaveCount(0);
    await start(page, "max");
  });

  for (const [name, key] of [["answered on the website", TOUR_INVITE_KEY], ["has already used the dashboard", GUIDE_SEEN_KEY]] as const) {
    test(`does not appear to somebody who ${name}`, async ({ page }) => {
      await page.addInitScript((seen) => localStorage.setItem(seen, "dismissed"), key);
      await page.goto(VIEW, { waitUntil: "commit" });
      await expect(content(page).getByRole("heading").first()).toBeVisible();
      await expect(invitation(page)).toBeHidden();
      await page.waitForTimeout(800);
      await expect(invitation(page)).toHaveCount(0);
    });
  }

  test("is there from the first paint, moves nothing, and covers nothing", async ({ page }) => {
    // Where the open view starts, on every frame from the first.
    await page.addInitScript(() => {
      const tops = new Set<number>();
      Object.assign(window, { tops });
      const look = () => {
        const view = document.querySelector("#workspace-content");
        if (view) tops.add(Math.round(view.getBoundingClientRect().top + window.scrollY));
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await open(page, `${PATHS.max}?view=capital_decision`);
    await expect(invitation(page)).toBeVisible();
    await page.waitForTimeout(1500);
    const line = (await invitation(page).boundingBox())!;
    const below = (await content(page).boundingBox())!;
    expect(line.y + line.height).toBeLessThanOrEqual(below.y);
    expect(line.height).toBeLessThanOrEqual(64);
    const tops = await page.evaluate(() => [...(window as unknown as { tops: Set<number> }).tops]);
    expect(Math.max(...tops) - Math.min(...tops), `the view started at ${tops.join(", ")}`).toBeLessThanOrEqual(2);
  });

  test("neither it nor the guide is printed", async ({ page }) => {
    await open(page, VIEW);
    await expect(invitation(page)).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(invitation(page)).toBeHidden();
    await page.emulateMedia({ media: "screen" });
    await start(page, "max");
    await page.emulateMedia({ media: "print" });
    await expect(anyTip(page)).toBeHidden();
    await expect(ring(page)).toBeHidden();
  });
});

for (const width of [320, 360]) {
  test(`the top bar has room for everything at ${width}px, logged in or not`, async ({ page, context }, info) => {
    test.skip(!isMobileProject(info), "phones");
    await logInAs(context, { name: "Pat Example", plan: "max" });
    await page.setViewportSize({ width, height: 700 });
    await open(page, "/dashboard");
    await expect(guideButton(page)).toBeVisible();
    // The account service and Clerk's own button are not there in a test: parts of their size stand in for them.
    const spill = await page.evaluate(() => {
      const account = document.querySelector('.ws-bar nav[aria-label="Account"]')!;
      for (const size of [36, 28]) {
        const part = document.createElement("span");
        part.style.cssText = `flex:none;width:${size}px;height:${size}px`;
        account.append(part);
      }
      return account.getBoundingClientRect().right - (document.documentElement.clientWidth - 16);
    });
    expect(spill).toBeLessThanOrEqual(0.5);
    for (const button of [guideButton(page), page.getByRole("button", { name: "Ask a question" })]) {
      const box = (await button.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
  });
}

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  for (const tier of TIERS) {
    test(`${tier}: the guide appears without moving, and axe finds nothing`, async ({ page }, info) => {
      await open(page, PATHS[tier]);
      const axe = async () => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`);
      await expect(invitation(page)).toBeVisible();
      // The server's view stays hidden until the open one takes its place; its heading comes with it.
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // Once it has faded in: words that are still half there have half their contrast.
      if (!isMobileProject(info)) await expect.poll(axe, { timeout: 10_000 }).toEqual([]);
      await start(page, tier);
      await goTo(page, tier, INPUTS);
      await expectAnchored(page, GUIDE_STEPS[tier][INPUTS].target);
      expect(await anyTip(page).evaluate((element) => parseFloat(getComputedStyle(element).animationDuration))).toBeLessThan(0.001);
      expect(await axe()).toEqual([]);
    });
  }
});
