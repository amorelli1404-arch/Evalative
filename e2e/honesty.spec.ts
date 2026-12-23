import { CHAPTER_IDS, expect, scrollThrough, test } from "./fixtures";

// T8: honesty checks on the homepage and /tours.
test("figures are tagged, the tour is labelled, no false CTAs or photos", async ({ page, request }) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollThrough(page, 700, 40);

  for (const id of CHAPTER_IDS) {
    if (id === "pricing") continue; // its figures are the plans' own prices
    const section = page.locator(`section#${id}`);
    // "$0 in commissions" is what Evalative itself earns that way, not a figure about a home.
    const own = await section.locator(".facts").allInnerTexts();
    const text = own.reduce((rest, fact) => rest.replace(fact, ""), await section.innerText());
    if (!/\$\d|\d%/.test(text)) continue;
    // A StatusTag is the pill that starts with an aria-hidden dot (ui.tsx).
    const tagged = await section.evaluate((root) =>
      Array.from(root.querySelectorAll("span")).some(
        (s) =>
          s.firstElementChild?.getAttribute("aria-hidden") === "true" &&
          s.getClientRects().length > 0 &&
          /sample|demo/i.test(s.textContent ?? ""),
      ),
    );
    expect(tagged, `chapter ${id} shows a figure without a Sample/Demo tag`).toBe(true);
  }

  const tours = page.locator("section#tours");
  const toursText = await tours.innerText();
  expect(toursText).toMatch(/concept home/i);
  expect(toursText).toMatch(/computer-generated/i);
  await expect(tours.locator('a[href^="https://creativecommons.org/licenses/by/4.0"]').first()).toBeAttached();
  const credit = await tours.locator("p", { has: page.locator('a[href*="superspl.at"]') }).allInnerTexts();
  let nonCredit = toursText;
  for (const c of credit) nonCredit = nonCredit.replace(c, "");
  expect(nonCredit).not.toMatch(/\bscan\b|real home|American home/i);

  // The waitlist endpoint is unset in this build: nothing invites a join.
  const joins = page.getByRole("link", { name: /Join the (founding )?list|Join the waitlist/i }).or(page.getByRole("button", { name: /Join the (founding )?list|Join the waitlist/i }));
  const n = await joins.count();
  for (let i = 0; i < n; i++) {
    const el = joins.nth(i);
    if (await el.isVisible()) expect(await el.isEnabled()).toBe(false);
  }

  const footer = await page.locator("footer").innerText();
  for (const name of ["Keith Polischuk", "Jonathan Ikemura", "Clay Banks", "Roberto Nickson", "Naomi August", "Kevin Wu", "Logan Voss", "Martin Adams"]) {
    expect(footer).toContain(name);
  }
  expect(footer).not.toContain("Alex Reynolds");

  const offenders = await page.evaluate(() =>
    Array.from(document.querySelectorAll("img, source"))
      .filter((img) => !img.closest("#top"))
      .map((img) => `${img.getAttribute("src") ?? ""} ${img.getAttribute("srcset") ?? ""}`)
      .filter((s) => /photo-1757359056339|photo-1613977257363/.test(s)),
  );
  expect(offenders).toEqual([]);

  const tourHtml = await (await request.get("/tours")).text();
  expect(tourHtml).not.toContain("3D scan by Gezin");
});
