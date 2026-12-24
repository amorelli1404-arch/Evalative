import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// The two offers without a subscription, and their inquiry forms. Built without
// a form service (the usual build) the form prepares an email; built with
// NEXT_PUBLIC_SALES_ENDPOINT it sends, and says so only when that is true.

const ENDPOINT = process.env.NEXT_PUBLIC_SALES_ENDPOINT;

async function fillIn(page: Page) {
  await page.getByLabel("Name", { exact: true }).fill("Pat Example");
  await page.getByLabel("Business email").fill("pat@example.com");
  await page.getByLabel("Company name").fill("Example Realty");
  await page.getByLabel("Number of team members").selectOption("2 to 5");
  await page.getByLabel("Estimated property analyses a month").selectOption("11 to 50");
}
const button = (page: Page) => page.locator("form.inquiry button[type=submit]");

test("the pricing sheet has all five options, and says who each is for", async ({ page }) => {
  await page.goto("/pricing", { waitUntil: "load" });
  const sheet = page.locator(".plans");
  await expect(sheet.getByRole("heading")).toHaveText(["Free", "Pro", "Max", "One-Time Report", "Real Estate Professionals"]);
  await expect(sheet.locator(".plan__price")).toHaveText([/^\$0 no charge$/, /^\$9\.99 a month$/, /^\$19\.99 a month$/, /^\$29 per report$/, /^Custom pricing$/]);
  await expect(sheet.locator(".plan__for")).toHaveText([/^For /, /^For /, /^For /, /^For /, /^For /]);
});

for (const [name, path] of [["Ask for a report", "/property-report"], ["Contact Sales", "/contact-sales"]] as const) {
  test(`"${name}" leads from the homepage to its form`, async ({ page }) => {
    await page.goto("/#pricing", { waitUntil: "load" });
    await page.locator(".plans").getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.locator("form.inquiry")).toBeVisible();
    // Nothing here looks like a checkout.
    expect(await page.locator("main").innerText()).not.toMatch(/buy now|checkout|add to cart|card number/i);
  });
}

test("a form left empty says what is missing and goes to the first field", async ({ page }) => {
  await page.goto("/contact-sales", { waitUntil: "load" });
  await expect(page.locator("form.inquiry")).toHaveAttribute("novalidate", "");
  await button(page).click();
  await expect(page.locator(".inquiry__bad")).toHaveCount(5);
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Business email")).toHaveAccessibleDescription("Enter your business email.");
  // A complaint goes once its field is right.
  await page.getByLabel("Business email").fill("pat@example");
  await expect(page.locator(".inquiry__bad")).toHaveCount(5);
  await page.getByLabel("Business email").fill("pat@example.com");
  await expect(page.locator(".inquiry__bad")).toHaveCount(4);
  await expect(page.locator(".inquiry__ready, .inquiry__sent")).toHaveCount(0);
});

test("the form works with the keyboard alone", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari's Tab key skips links and buttons by default");
  await page.goto("/contact-sales", { waitUntil: "load" });
  await expect(page.locator("form.inquiry")).toHaveAttribute("novalidate", "");
  await page.getByLabel("Name", { exact: true }).focus();
  await page.keyboard.type("Pat Example");
  await page.keyboard.press("Tab");
  await page.keyboard.type("pat@example.com");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Example Realty");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Just");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Up");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel(/^Message/)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page)).toBeFocused();
  await expect(page.getByLabel("Number of team members")).toHaveValue("Just me");
  await expect(page.getByLabel("Estimated property analyses a month")).toHaveValue("Up to 10");
});

test("what is typed before the scripts arrive is still there afterwards", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await held;
    await route.continue().catch(() => undefined);
  });
  await page.goto("/contact-sales", { waitUntil: "commit" });
  await fillIn(page);
  await expect(page.locator("form.inquiry")).not.toHaveJSProperty("noValidate", true);
  release();
  await expect(page.locator("form.inquiry")).toHaveJSProperty("noValidate", true); // the scripts have taken over
  await page.getByLabel(/^Message/).fill("Hello");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Pat Example");
  await expect(page.getByLabel("Business email")).toHaveValue("pat@example.com");
  await expect(page.getByLabel("Number of team members")).toHaveValue("2 to 5");
});

test.describe("without a form service", () => {
  test.skip(Boolean(ENDPOINT), "this build has one");

  test("it prepares an email, and never says that it was sent", async ({ page }) => {
    await page.goto("/contact-sales", { waitUntil: "load" });
    await expect(page.locator(".inquiry__note")).toContainText("support@evalative.com");
    await fillIn(page);
    await button(page).click();
    const ready = page.locator(".inquiry__ready");
    await expect(ready).toContainText("We only get your message once you send it.");
    await expect(ready.locator("pre")).toContainText("Company name: Example Realty");
    const href = await ready.getByRole("link", { name: "Try again" }).getAttribute("href");
    expect(href).toMatch(/^mailto:support@evalative\.com\?subject=/);
    expect(decodeURIComponent(href!)).toContain("Number of team members: 2 to 5");
    expect(await page.locator("main").innerText()).not.toMatch(/thank you|has been sent|we have your message|received/i);
    await expect(page).toHaveURL(/\/contact-sales$/); // nothing typed ends up in the address
  });
});

test.describe("with a form service", () => {
  test.skip(!ENDPOINT, "build with NEXT_PUBLIC_SALES_ENDPOINT to check it");

  test("it says thank you only after the service has accepted it", async ({ page }) => {
    const answers = [500, 200];
    const bodies: string[] = [];
    await page.route(ENDPOINT!, (route) => {
      bodies.push(route.request().postData() ?? "");
      return route.fulfill({ status: answers.shift()!, contentType: "application/json", body: "{}", headers: { "Access-Control-Allow-Origin": "*" } });
    });
    await page.goto("/contact-sales", { waitUntil: "load" });
    await fillIn(page);
    await button(page).click();
    await expect(page.locator(".inquiry__bad")).toContainText("didn't go through");
    await expect(page.locator(".inquiry__sent")).toHaveCount(0);
    await expect(page.getByLabel("Company name")).toHaveValue("Example Realty"); // what was typed is still there
    await button(page).click();
    await expect(page.locator(".inquiry__sent")).toContainText("We have your message");
    expect(JSON.parse(bodies[1])).toMatchObject({ about: "professionals", company: "Example Realty", teamSize: "2 to 5" });
  });
});
