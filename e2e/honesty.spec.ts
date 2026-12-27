import { CHAPTER_IDS, expect, scrollThrough, test } from "./fixtures";

// T8: honesty checks on the homepage.
test("figures are tagged, the photographers are named, no photo without a licence", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollThrough(page, 700, 40);

  for (const id of CHAPTER_IDS) {
    if (id === "pricing") continue; // its figure is the plan's own price
    const section = page.locator(`section#${id}`);
    // "$0 of your commission" is what Evalative itself takes, not a figure about a home.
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
});
