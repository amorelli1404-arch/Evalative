import { expect, scrollElementToTop, test } from "./fixtures";

// T9: text over 06's full-bleed photo keeps >= 4.5:1 (p95 luminance <= 0.16 under each text box).
test("06 opener text sits on a dark enough scrim", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  await scrollElementToTop(page, "#independence", 0, 2500);
  const intro = page.locator('[data-chapter-intro="independence"]');
  await intro.scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);

  // Text boxes on the photo: numeral, "of 08", the h2 and the promise line (the CTA is a solid button).
  const boxes = intro.locator("[data-numeral-roll], [aria-hidden] > span.uppercase, h2, p");
  const count = await boxes.count();
  expect(count).toBeGreaterThanOrEqual(4);
  // Make every text transparent so the screenshot shows only the background.
  await page.addStyleTag({ content: '[data-chapter-intro="independence"] *{color:transparent!important;text-shadow:none!important} [data-chapter-intro="independence"] [data-rule-draw], [data-chapter-intro="independence"] a, [data-chapter-intro="independence"] button{visibility:hidden!important}' });
  await page.waitForTimeout(200);

  for (let i = 0; i < count; i++) {
    const box = await boxes.nth(i).boundingBox();
    if (!box || box.width < 2 || box.height < 2) continue;
    const png = await page.screenshot({ clip: box });
    const p95 = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const lin = (v: number) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      const lum: number[] = [];
      for (let k = 0; k < d.length; k += 4) lum.push(0.2126 * lin(d[k]) + 0.7152 * lin(d[k + 1]) + 0.0722 * lin(d[k + 2]));
      lum.sort((a, b) => a - b);
      return lum[Math.floor(lum.length * 0.95)];
    }, png.toString("base64"));
    expect(p95, `text box ${i} p95 luminance`).toBeLessThanOrEqual(0.16);
  }
});
