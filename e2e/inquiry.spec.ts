import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// The one plan, and the form behind "Book a demo". Built without a form
// service (the usual build) the form prepares an email; built with
// NEXT_PUBLIC_SALES_ENDPOINT it sends, and says so only when that is true.

const ENDPOINT = process.env.NEXT_PUBLIC_SALES_ENDPOINT;

async function fillIn(page: Page) {
  await page.getByLabel("Name", { exact: true }).fill("Pat Example");
  await page.getByLabel("Business email").fill("pat@example.com");
  await page.getByLabel("Agency name").fill("Example Realty");
  await page.getByLabel("Number of agents").selectOption("2 to 5");
}
const button = (page: Page) => page.locator("form.inquiry button[type=submit]");

test("the pricing sheet has the one plan, and its button leads from the homepage to the form", async ({ page }) => {
  await page.goto("/#pricing", { waitUntil: "load" });
  const sheet = page.locator(".tiers");
  await expect(sheet.locator("h3")).toHaveText(["Evalative for Agencies"]);
  await expect(sheet.locator(".tier__price")).toHaveText(/^\$499 per month, per agency$/);
  await expect(sheet.locator(".tier__for")).toHaveText("Bigger agencies get custom pricing");
  await sheet.getByRole("link", { name: "Book a demo", exact: true }).click();
  await expect(page).toHaveURL(/\/book-a-demo$/);
  await expect(page.locator("form.inquiry")).toBeVisible();
  // Nothing here looks like a checkout.
  expect(await page.locator("main").innerText()).not.toMatch(/buy now|checkout|add to cart|card number/i);
});

test("a form left empty says what is missing and goes to the first field", async ({ page }) => {
  await page.goto("/book-a-demo", { waitUntil: "load" });
  await expect(page.locator("form.inquiry")).toHaveAttribute("novalidate", "");
  await button(page).click();
  await expect(page.locator(".inquiry__bad")).toHaveCount(4);
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Business email")).toHaveAccessibleDescription("Enter your business email.");
  // A complaint goes once its field is right.
  await page.getByLabel("Business email").fill("pat@example");
  await expect(page.locator(".inquiry__bad")).toHaveCount(4);
  await page.getByLabel("Business email").fill("pat@example.com");
  await expect(page.locator(".inquiry__bad")).toHaveCount(3);
  await expect(page.locator(".inquiry__ready, .inquiry__sent")).toHaveCount(0);
});

test("the form works with the keyboard alone", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari's Tab key skips links and buttons by default");
  await page.goto("/book-a-demo", { waitUntil: "load" });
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
  await expect(page.getByLabel(/^What would you like to see\?/)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page)).toBeFocused();
  await expect(page.getByLabel("Number of agents")).toHaveValue("Just me");
});

test("what is typed before the scripts arrive is still there afterwards", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await held;
    await route.continue().catch(() => undefined);
  });
  await page.goto("/book-a-demo", { waitUntil: "commit" });
  await fillIn(page);
  await expect(page.locator("form.inquiry")).not.toHaveJSProperty("noValidate", true);
  release();
  await expect(page.locator("form.inquiry")).toHaveJSProperty("noValidate", true); // the scripts have taken over
  await page.getByLabel(/^What would you like to see\?/).fill("Hello");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Pat Example");
  await expect(page.getByLabel("Business email")).toHaveValue("pat@example.com");
  await expect(page.getByLabel("Number of agents")).toHaveValue("2 to 5");
});

test("the first field is kept when the second one is typed just as the scripts take over", async ({ page }) => {
  await page.addInitScript(() => {
    const type = (field: HTMLInputElement, value: string) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const { port1, port2 } = new MessageChannel(); // asks again sooner than a timer would
    let hasName = false;
    port1.onmessage = () => {
      const [name, email] = ["name", "email"].map((field) => document.querySelector<HTMLInputElement>(`form.inquiry [name=${field}]`));
      if (name && email) {
        if (!hasName) type(name, "Pat Example");
        hasName = true;
        if (Object.keys(email).some((key) => key.startsWith("__reactProps"))) return type(email, "pat@example.com");
      }
      port2.postMessage(0);
    };
    port2.postMessage(0);
  });
  await page.goto("/book-a-demo", { waitUntil: "load" });
  await expect(page.getByLabel("Business email")).toHaveValue("pat@example.com");
  await expect(page.locator("form.inquiry")).toHaveJSProperty("noValidate", true);
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Pat Example");
});

test.describe("without a form service", () => {
  test.skip(Boolean(ENDPOINT), "this build has one");

  test("it prepares an email, and never says that it was sent", async ({ page }) => {
    await page.goto("/book-a-demo", { waitUntil: "load" });
    await expect(page.locator(".inquiry__note").first()).toContainText("support@evalative.com");
    await fillIn(page);
    await button(page).click();
    const ready = page.locator(".inquiry__ready");
    await expect(ready).toContainText("We only get your message once you send it.");
    await expect(ready.locator("pre")).toContainText("Agency name: Example Realty");
    const href = await ready.getByRole("link", { name: "Try again" }).getAttribute("href");
    expect(href).toMatch(/^mailto:support@evalative\.com\?subject=/);
    expect(decodeURIComponent(href!)).toContain("Number of agents: 2 to 5");
    expect(await page.locator("main").innerText()).not.toMatch(/thank you|has been sent|we have your message|received/i);
    await expect(page).toHaveURL(/\/book-a-demo$/); // nothing typed ends up in the address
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
    await page.goto("/book-a-demo", { waitUntil: "load" });
    await fillIn(page);
    await button(page).click();
    await expect(page.locator(".inquiry__bad")).toContainText("didn't go through");
    await expect(page.locator(".inquiry__sent")).toHaveCount(0);
    await expect(page.getByLabel("Agency name")).toHaveValue("Example Realty"); // what was typed is still there
    await button(page).click();
    await expect(page.locator(".inquiry__sent")).toContainText("We have your message");
    expect(JSON.parse(bodies[1])).toMatchObject({ about: "demo", company: "Example Realty", teamSize: "2 to 5" });
  });
});
