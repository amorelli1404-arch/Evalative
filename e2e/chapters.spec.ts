import { CHAPTER_IDS, expect, test } from "./fixtures";
import { OPEN_DASHBOARD, dashboardHref } from "../components/marketing/dashboard/links";

// T1: the cover plus four numbered chapters. What used to be chapters of their own is a part of them, or on /about.
test("four chapters in order, h2 names match the rail labels", async ({ page }) => {
  await page.goto("/");

  const chapters = await page.locator("[data-chapter]").evaluateAll((els) => els.map((el) => [el.id, el.getAttribute("data-chapter")]));
  expect(chapters).toEqual(CHAPTER_IDS.map((id, i) => [id, String(i + 1).padStart(2, "0")]));

  for (let i = 0; i < CHAPTER_IDS.length; i++) {
    const id = CHAPTER_IDS[i];
    // The visual copy of the name (the h2 also holds an sr-only copy, R12).
    const name = (await page.locator(`#${id}-title [data-line-reveal]`).textContent())?.trim() ?? "";
    expect(name.length).toBeGreaterThan(0);
    const railText = (await page.locator(`[data-progress-rail] a[href="#${id}"]`).textContent()) ?? "";
    expect(railText.replace(/^\d\d\s*/, "").trim()).toBe(name);
    expect(railText.trim().slice(0, 2)).toBe(String(i + 1).padStart(2, "0"));
    // Accessible name reads "Chapter N: Name" once.
    await expect(page.getByRole("heading", { level: 2, name: `Chapter ${i + 1}: ${name}`, exact: true })).toHaveCount(1);
  }

  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/Built in the open|founder's note|note from the founder/i);
  // No roadmap section; only the alias span in the FAQ.
  await expect(page.locator("section#roadmap")).toHaveCount(0);
  const roadmap = page.locator("#roadmap");
  await expect(roadmap).toHaveCount(1);
  expect(await roadmap.evaluate((el) => el.tagName)).toBe("SPAN");
});

test("the questions stand below the plans, and How it works inside About Evalative", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#pricing #faq details")).not.toHaveCount(0);
  await expect(page.locator("#independence #how-it-works li")).toHaveCount(3);
  const order = await page.evaluate(() => ["independence-statement", "how-it-works", "compare", "decisions", "flight", "pricing", "faq"].map((id) => document.getElementById(id)!.getBoundingClientRect().top));
  expect(order).toEqual([...order].sort((a, b) => a - b));
});

// The names links from elsewhere still use.
for (const [from, to, id] of [
  ["/#dashboard", "/about#dashboard", "dashboard"],
  ["/#verdict", "/about#dashboard", "dashboard"],
  ["/about#dashboard", "/about#dashboard", "dashboard"],
  ["/about#how-it-works", "/about#how-it-works", "how-it-works"],
  ["/#how-it-works", "/#how-it-works", "how-it-works"],
  ["/#faq", "/#faq", "faq"],
  ["/#works-today", "/#works-today", "works-today"],
] as const) {
  test(`${from} arrives at its place`, async ({ page, baseURL }) => {
    await page.goto(from, { waitUntil: "load" });
    await expect(page).toHaveURL(new URL(to, baseURL).href);
    const top = () => page.locator(`#${id}`).evaluate((el) => Math.round(el.getBoundingClientRect().top));
    await expect.poll(top, { timeout: 15_000 }).toBeLessThan(200);
    await page.waitForTimeout(500);
    expect(await top()).toBeLessThan(200);
    expect(await top()).toBeGreaterThan(-10);
  });
}

// One name for one place: whoever reads "Open the dashboard" knows where it leads. Only what stands with a plan names that plan.
test("every link to the dashboard's first page has the same name", async ({ page }) => {
  for (const path of ["/", "/about", "/pricing", "/faq"]) {
    await page.goto(path, { waitUntil: "load" });
    const links = await page.locator("header a, main a, footer a").evaluateAll((all) => all.map((a) => [a.getAttribute("href"), (a.textContent ?? "").trim()] as const));
    const names = links.filter(([href, text]) => href === dashboardHref() && !/\bMax\b/.test(text)).map(([, text]) => text);
    expect(names.length, path).toBeGreaterThan(1);
    expect(new Set(names), path).toEqual(new Set([OPEN_DASHBOARD]));
    expect(links.filter(([href, text]) => text === OPEN_DASHBOARD && !href?.startsWith("/demo-dashboard-max")), path).toEqual([]);
  }
});
