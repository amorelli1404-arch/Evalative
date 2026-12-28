import { expect, test } from "./fixtures";

// T12: links resolve, and so do the addresses the site had before.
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

/** Earlier addresses, and where each one leads now (next.config.js). */
const OLD_ADDRESSES = {
  "/demo-dashboard-max?view=listings": "/sample-dashboard?view=listings",
  "/demo-dashboard-pro": "/sample-dashboard",
  "/contact-sales": "/book-a-demo",
  "/property-report": "/pricing",
  "/flight": "/",
  "/tours/x": "/",
};

test("each old address leads to the page that took its place", async ({ request, baseURL }) => {
  for (const [from, to] of Object.entries(OLD_ADDRESSES)) {
    const res = await request.get(from);
    expect(res.status(), from).toBe(200);
    expect(res.url().replace(baseURL!, ""), from).toBe(to);
  }
});
