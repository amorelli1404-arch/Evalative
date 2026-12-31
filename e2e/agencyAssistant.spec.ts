import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { logInAs } from "./account";
import { expect, isMobileProject, test } from "./fixtures";
import { answerForTheService } from "./service";

// The Assistant: a question, the records behind the answer, a message the agent approves, a reminder and a schedule.

const content = (page: Page) => page.locator("#workspace-content");
const button = (page: Page, name: string | RegExp) => content(page).getByRole("button", { name }).locator("visible=true");
const heading = (page: Page, name: string | RegExp) => content(page).getByRole("heading", { name });
const fitsTheScreen = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const problems = async (page: Page) => (await new AxeBuilder({ page }).include("#workspace-content").analyze()).violations.map(({ id, nodes }) => [id, nodes[0].html]);

async function ask(page: Page, question: string) {
  await content(page).getByLabel("Ask about your work").fill(question);
  await button(page, "Ask").click();
}

test("an answer leads to its records and to a message only the agent can approve", async ({ page, context }, info) => {
  await logInAs(context, { name: null });
  await page.goto("/sample-dashboard?view=assistant", { waitUntil: "load" });
  await ask(page, "Which listings need a price review?");
  await expect(heading(page, "Listings that need a price review")).toBeVisible();
  await expect(content(page).getByText("Missing: A valuation with a value range")).toBeVisible();
  expect(await fitsTheScreen(page)).toBe(true);
  await page.screenshot({ path: info.outputPath("answer.png"), fullPage: true });
  expect(await problems(page)).toEqual([]);

  // The reminder is a task. The Dashboard lists it on its day, so this one is set for today.
  await button(page, /^Set a reminder/).click();
  await content(page).getByLabel("Remind me on").fill(await page.evaluate(() => new Date().toLocaleDateString("en-CA")));
  await button(page, "Add to tasks").click();
  await expect(content(page).getByText(/^In your tasks for /)).toBeVisible();

  await button(page, /^Open the listing/).click();
  await expect(heading(page, /42 Example Court/).first()).toBeVisible();
  await button(page, "Message to the seller").click();
  await expect(heading(page, "Seller update for 42 Example Court")).toBeVisible();
  await expect(button(page, "Approve this message")).toBeDisabled();
  await expect(content(page).getByRole("link", { name: "Open in your email" })).toHaveCount(0);
  const message = content(page).getByLabel("Message", { exact: true });
  await page.screenshot({ path: info.outputPath("message.png"), fullPage: true });
  expect(await problems(page)).toEqual([]);
  await message.fill("Hi Priya,\n\n42 Example Court has been on the market for 36 days. Can we talk on Thursday?\n\nAlex");
  await button(page, "Approve this message").click();
  await expect(content(page).getByRole("link", { name: "Open in your email" })).toHaveAttribute("href", /^mailto:.*36%20days/);
  // Other words are not the ones that were approved.
  await message.fill("Hi Priya, can we talk?");
  await expect(content(page).getByRole("link", { name: "Open in your email" })).toHaveCount(0);
  await expect(button(page, "Copy the message")).toHaveCount(0);
  await button(page, "Approve this message").click();
  await button(page, "I sent it: mark as contacted").click();
  await expect(content(page).getByText("Marked as contacted today.")).toBeVisible();

  await page.goto("/sample-dashboard?view=home", { waitUntil: "load" });
  await expect(content(page).getByText("Review the price of 42 Example Court").locator("visible=true").first()).toBeVisible();
});

test("each question of the brief is answered, and what is not understood is not made up", async ({ page, context }, info) => {
  await logInAs(context, { name: null });
  await page.goto("/sample-dashboard?view=assistant", { waitUntil: "load" });
  for (const [question, title] of [
    ["Prepare a listing appointment brief for 210 Demo Ave", /^Appointment brief: 210 Demo Ave/],
    ["Which buyers match 42 Example Court?", "Buyers for 42 Example Court"],
    ["What changed in my local market this week?", "Your market this week"],
    ["Which leads have not been followed up?", "Leads to follow up"],
    ["Compare our agency's performance this month with last month.", / against /],
    ["Which comparable sales support the valuation of 18 Sample Lane?", "Comparable sales for 18 Sample Lane"],
  ] as const) {
    await ask(page, question);
    await expect(heading(page, title), question).toBeVisible();
    expect(await fitsTheScreen(page), question).toBe(true);
    await page.screenshot({ path: info.outputPath(`${question.slice(0, 24).replace(/\W+/g, "-")}.png`), fullPage: true });
  }
  expect(await problems(page)).toEqual([]);
  await button(page, "Edit as text").click();
  await expect(content(page).getByRole("textbox", { name: "Comparable sales for 18 Sample Lane" })).toHaveValue(/\(estimate\)/);

  await ask(page, "What is the weather on Mars?");
  await expect(content(page).getByText(/^I can't answer that from your records|^I'm not sure what you mean/)).toBeVisible();
  // Without an address it asks which one.
  await button(page, "Which buyers match this property?").click();
  await content(page).getByLabel("Which property?").selectOption({ index: 1 });
  await button(page, "Continue").click();
  await expect(heading(page, /^Buyers for /)).toBeVisible();
});

test("an account without records gets no made-up answer, and a scheduled review waits on the Dashboard", async ({ page, context }, info) => {
  await answerForTheService(page);
  await logInAs(context, { name: "Pat Example" });
  await page.addInitScript(() => {
    sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1");
    if (localStorage.getItem("seeded") !== null) return;
    localStorage.setItem("seeded", "1");
    localStorage.setItem("evalative.clients.v1:user_test", JSON.stringify([{ id: "c1", name: "Dana Ruiz", email: "dana@example.com", phone: "", goal: "buy", stage: "lead", nextStep: "", nextStepOn: null, notes: "", propertyIds: [], addedAt: "2026-01-01T00:00:00.000Z" }]));
    localStorage.setItem("evalative.assistant.schedule.v1:user_test", JSON.stringify([{ topic: "opportunities", weekday: 1, since: "2026-01-01", openedOn: null }]));
  });
  await page.goto("/dashboard?view=home", { waitUntil: "load" });
  await button(page, "Opportunity review").click();
  await expect(heading(page, "Opportunities to review")).toBeVisible();
  await ask(page, "What changed in my market this week?");
  await expect(content(page).getByText("There are no market records yet, so this cannot be answered.")).toBeVisible();
  await expect(content(page).getByText("Sample data")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("empty.png"), fullPage: true });
  await ask(page, "Write a follow-up to Dana Ruiz");
  await expect(heading(page, "Follow-up to Dana Ruiz")).toBeVisible();
  await expect(content(page).getByLabel("Message", { exact: true })).toHaveValue(/^Hi Dana,/);
  await content(page).getByLabel("Market summary").check();

  await page.goto("/dashboard?view=home", { waitUntil: "load" });
  await expect(content(page).getByRole("region", { name: "Scheduled reviews" })).toHaveCount(0);
  if (isMobileProject(info)) await button(page, "Ask the Assistant").click();
  else await page.getByRole("navigation", { name: "Workspace sections" }).locator("visible=true").getByRole("button", { name: "Assistant" }).click();
  await expect(content(page).getByLabel("Market summary")).toBeChecked();
});

test("with an AI at the service, a question and a message go to it only when asked, and a rewrite needs approval again", async ({ page, context }, info) => {
  const asked: string[] = [];
  await answerForTheService(page, { ownsAgency: true });
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  const client = { id: "c1", name: "Dana Ruiz", email: "dana@example.com", phone: "", goal: "unsure", stage: "new", nextStep: "", nextStepOn: null, notes: "Private note", propertyIds: [], addedAt: "2026-01-01T00:00:00.000Z" };
  await page.route(/localhost:9\/agency\/records(\?|$)/, (route) => (route.request().method() !== "GET" ? route.fallback() : route.fulfill({ headers: cors, json: { records: [{ kind: "client", key: "c1", data: client, version: 1, created_at: "2026-01-01T00:00:00Z" }], next_after: 1, has_more: false } })));
  await page.route(/localhost:9\/agency\/assistant(\?|$)/, (route) => (route.request().method() === "OPTIONS" ? route.fallback() : route.fulfill({ headers: cors, json: { is_on: true } })));
  await page.route(/localhost:9\/agency\/assistant\/(question|rewrite)/, (route) => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    asked.push(route.request().postData() ?? "");
    return route.fulfill({ headers: cors, json: route.request().url().includes("/question") ? { topic: "leads" } : { text: "Hi Dana,\n\nCan I help with anything?\n\nPat" } });
  });
  await logInAs(context, { name: "Pat Example" });
  await page.addInitScript(() => sessionStorage.setItem("evalative.dashboard.entranceSeen.v1", "1"));
  await page.goto("/dashboard?view=assistant", { waitUntil: "load" });
  await expect(content(page).getByText(/is sent to Claude, an AI made by Anthropic/)).toBeVisible();
  await ask(page, "Did somebody slip through the cracks?");
  await expect(heading(page, "Leads to follow up")).toBeVisible();
  await ask(page, "Write a follow-up to Dana Ruiz");
  await button(page, "Approve this message").click();
  await expect(button(page, "Copy the message")).toBeVisible();
  await button(page, "Make it shorter").click();
  await expect(content(page).getByLabel("Message", { exact: true })).toHaveValue(/Can I help with anything/);
  await expect(button(page, "Copy the message")).toHaveCount(0);
  await expect(button(page, "Approve this message")).toBeEnabled();
  await page.screenshot({ path: info.outputPath("rewritten.png"), fullPage: true });
  expect(asked).toHaveLength(2);
  expect(asked.join(" ")).not.toContain("Private note");
});
