import { expect, test } from "./fixtures";

// T12: links resolve; the works-today item opens; /tours is a hard navigation.
test("/tours?home=penthouse loads the Residence home", async ({ page, request }) => {
  const res = await request.get("/tours?home=penthouse");
  expect(res.status()).toBe(200);
  await page.route(/cloudfront\.net|superspl\.at/, (route) => route.abort());
  await page.goto("/tours?home=penthouse", { waitUntil: "domcontentloaded" });
  await expect.poll(() => page.title(), { timeout: 15_000 }).toMatch(/Residence/);
});

test("every header and footer link resolves", async ({ page, request }) => {
  await page.goto("/");
  const hrefs = await page.locator("[data-site-header] a[href], #mobile-menu a[href], footer a[href]").evaluateAll((els) =>
    Array.from(new Set(els.map((a) => (a as HTMLAnchorElement).getAttribute("href") ?? ""))),
  );
  const internal = hrefs.filter((h) => h.startsWith("/") && !h.startsWith("//"));
  expect(internal.length).toBeGreaterThan(5);
  for (const href of internal) {
    const path = href.split("#")[0] || "/";
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), href).toBe(200);
    const hash = href.includes("#") ? href.split("#")[1] : "";
    if (hash && path === "/") expect(await page.locator(`[id="${hash}"]`).count(), href).toBe(1);
  }
});

for (const hash of ["works-today", "roadmap"]) {
  test(`/#${hash} opens the works-today item`, async ({ page }) => {
    await page.goto(`/#${hash}`);
    await expect(page.locator("details#works-today")).toHaveAttribute("open", "");
  });
}

test("links to /tours are plain anchors (hard navigation)", async ({ page }) => {
  await page.route(/cloudfront\.net|superspl\.at/, (route) => route.abort());
  for (const name of ["3D homes", "3D homes page"]) {
    await page.goto("/", { waitUntil: "load" });
    await page.evaluate(() => ((window as unknown as { __spa: number }).__spa = 1));
    const link = page.locator("footer").getByRole("link", { name, exact: true });
    await link.scrollIntoViewIfNeeded();
    await Promise.all([page.waitForURL(/\/tours$/), link.click()]);
    await page.waitForLoadState("domcontentloaded");
    expect(await page.evaluate(() => (window as unknown as { __spa?: number }).__spa), name).toBeUndefined();
  }
});
