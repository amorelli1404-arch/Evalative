import { CHAPTER_IDS, expect, test } from "./fixtures";

// T1: the cover plus 8 numbered chapters, in the owner's final order.
test("eight chapters in order, h2 names match the rail labels", async ({ page }) => {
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
