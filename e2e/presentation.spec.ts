import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { logInAs } from "./account";

// From the sample valuation to the paper the client gets: approved, printed, and changed afterwards.

const HOME = "18 Sample Lane";
const content = (page: Page) => page.locator("#workspace-content");
const button = (page: Page, name: string | RegExp) => content(page).getByRole("button", { name }).locator("visible=true").first();
const paper = (page: Page) => content(page).getByRole("article", { name: `Listing presentation, ${HOME}` });
const step = (page: Page, name: RegExp) => page.getByRole("navigation", { name: "Steps of the valuation" }).getByRole("button", { name }).click();
const fitsTheScreen = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
/** Once the page has finished fading in: colors in between are nobody's. */
async function problems(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((one) => one.effect?.getComputedTiming().endTime !== Infinity).map((one) => one.finished.catch(() => undefined))));
  return (await new AxeBuilder({ page }).include("#workspace-content").analyze()).violations.map(({ id, nodes }) => [id, nodes[0].html]);
}
/** Inside the dashboard, as a visitor would: a reload would put the sample back as it was. */
async function go(page: Page, view: string) {
  await page.evaluate((to) => { window.history.pushState(null, "", `?view=${to}`); window.dispatchEvent(new PopStateEvent("popstate")); }, view);
}
async function set(page: Page, label: RegExp, value: string) {
  const field = content(page).getByLabel(label).locator("visible=true").first();
  await field.fill(value);
  await field.blur();
}

test("an approved valuation is the presentation, and a later change marks it out of date", async ({ page, context }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await logInAs(context, { name: null });
  await page.addInitScript(() => {
    sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1");
    window.print = () => undefined; // the paper stays on the page to be made into a PDF below
  });

  // Reports, before the approval: the valuation's own figures, marked a draft.
  await page.goto("/sample-dashboard?view=presentation", { waitUntil: "load" });
  await expect(paper(page)).toContainText("DRAFT");
  await expect(paper(page)).toContainText("$414,500 to $425,500");
  await page.screenshot({ path: info.outputPath("draft.png"), fullPage: true });

  await button(page, "Open the valuation").click();
  await step(page, /^Net proceeds/);
  await set(page, /^Commission/, "5");
  await step(page, /^List prices/);
  await expect(content(page).getByRole("radio", { name: "Middle price, $425,000" })).toBeChecked();
  await page.screenshot({ path: info.outputPath("prices.png"), fullPage: true });
  await step(page, /^Approval/);
  // Next steps that were refused hold the approval, instead of an older text going into the paper.
  const steps = content(page).getByRole("textbox", { name: /^Next steps for your client/ });
  await steps.fill("x".repeat(300));
  await button(page, "Approve this valuation").click();
  await expect(content(page).getByText("Something on this page is not saved yet. Correct it first.")).toBeVisible();
  await steps.fill("Agree on the list price.");
  await button(page, "Approve this valuation").click();
  await expect(paper(page)).not.toContainText("DRAFT");
  // A step typed just before printing takes the approval back, and the button then leads to approving again.
  await steps.fill("Agree on the list price.\nChoose a day to sign.");
  await button(page, "Print or save as PDF").click();
  await expect(page.locator(".rp-print-layer")).toHaveCount(0);
  await expect(button(page, "Approve it again to print")).toBeVisible();
  await button(page, "Approve this valuation").click();
  await expect(paper(page)).toContainText("Choose a day to sign.");
  await expect(paper(page)).not.toContainText("OUT OF DATE");
  await page.screenshot({ path: info.outputPath("approved.png"), fullPage: true });
  expect(await fitsTheScreen(page)).toBe(true);
  expect(await problems(page)).toEqual([]);

  // The same paper under Reports.
  await go(page, "presentation");
  for (const figure of ["$414,500 to $425,500", "$423,500", "Chosen by your agent. Inside the value range.", "Strong", "Next steps"]) await expect(paper(page)).toContainText(figure);
  await expect(paper(page)).not.toContainText("DRAFT");
  expect(await problems(page)).toEqual([]);
  await button(page, "Print or save as PDF").click();
  await expect(page.locator(".rp-print-layer")).toBeAttached();
  await page.pdf({ path: info.outputPath("approved.pdf"), preferCSSPageSize: true, printBackground: false });

  // One price is changed: the figures that were approved stay, and the paper says they are old.
  await go(page, "valuations");
  await step(page, /^List prices/);
  await set(page, /^Middle price/, "429000");
  await go(page, "presentation");
  await expect(paper(page)).toContainText("OUT OF DATE");
  await expect(paper(page)).toContainText("$425,000");
  await expect(paper(page)).not.toContainText("$429,000");
  await expect(content(page).getByText("This presentation is out of date")).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("outdated.png"), fullPage: true });
});
