import { expect, test } from "./fixtures";

// T12: links resolve; the works-today item opens.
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
