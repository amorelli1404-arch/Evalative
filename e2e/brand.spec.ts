import { readFileSync } from "node:fs";
import { WORDMARK, WORDMARK_INK, WORDMARK_LETTERS } from "../components/marketing/brand/outlines";
import { expect, test } from "./fixtures";

// The team's wordmark is the only logo.

test("the drawn wordmark lies exactly on the team's artwork", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium-desktop", "geometry: once is enough");
  const artwork = `data:image/png;base64,${readFileSync("public/brand/evalative-wordmark.png").toString("base64")}`;
  const off = await page.evaluate(
    async ({ artwork, view, letters }) => {
      const img = new Image();
      img.src = artwork;
      await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight;
      const layer = () => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        return c.getContext("2d")!;
      };
      const theirs = layer();
      theirs.drawImage(img, 0, 0);
      const a = theirs.getImageData(0, 0, w, h).data;
      // The ink of the artwork: from its first to its last column and row.
      let x0 = w, x1 = 0, y0 = h, y1 = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (a[(y * w + x) * 4 + 3] > 127) {
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x + 1);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y + 1);
          }
      const box = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      box.innerHTML = letters.map((d) => `<path d="${d}"/>`).join("");
      document.body.append(box);
      const boxes = Array.from(box.querySelectorAll("path")).map((p) => p.getBBox());
      const left = Math.min(...boxes.map((b) => b.x)), top = Math.min(...boxes.map((b) => b.y));
      const width = Math.max(...boxes.map((b) => b.x + b.width)) - left;
      const ours = layer();
      ours.translate(x0, y0);
      ours.scale((x1 - x0) / width, (x1 - x0) / width);
      ours.translate(-left, -top);
      letters.forEach((d) => ours.fill(new Path2D(d)));
      const b = ours.getImageData(0, 0, w, h).data;
      let ink = 0, wrong = 0;
      for (let i = 3; i < a.length; i += 4) {
        if (a[i] > 127) ink++;
        if (Math.abs(a[i] - b[i]) > 127) wrong++;
      }
      return { share: wrong / ink, inside: left >= view.x && top >= view.y };
    },
    { artwork, view: WORDMARK, letters: WORDMARK_LETTERS as unknown as string[] },
  );
  expect(off.share).toBeLessThan(0.02);
  expect(off.inside).toBe(true);
  expect(WORDMARK_INK).toBe("#152466");
});

for (const path of ["/", "/pricing", "/about", "/faq", "/privacy"]) {
  test(`${path} carries the wordmark and nothing of the old designs`, async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (r) => asked.push(new URL(r.url()).pathname));
    await page.goto(path, { waitUntil: "load" });
    if (path === "/") await page.evaluate(() => window.scrollTo({ top: innerHeight * 1.8, behavior: "instant" }));
    const logo = page.locator("[data-site-header] .logo");
    await expect(logo).toBeVisible();
    await expect(logo.locator("svg[data-wordmark]:visible").first()).toBeVisible(); // the word, or its E where it is narrow
    // The one canvas there is: the heat map in the button of the 3D flight.
    await expect(page.locator("canvas:not(.heat canvas), .house-slot, .storm, .street")).toHaveCount(0);
    expect(asked.filter((p) => /^\/(houses|street|cursors)\/|^\/logo\.png/.test(p))).toEqual([]);
  });
}
