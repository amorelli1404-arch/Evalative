import AxeBuilder from "@axe-core/playwright";
import { expect, scrollThrough, test } from "./fixtures";

// T10: axe, 0 violations.
test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("axe: no violations", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
  });
});

test("axe with motion, after scrolling to the footer", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollThrough(page, 400, 60);
  await page.waitForTimeout(2000);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
});
