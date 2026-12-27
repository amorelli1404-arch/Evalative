/**
 * lib/agency/logoFile.ts
 *
 * A chosen picture as a logo small enough to keep with the agency: redrawn
 * in the browser, which also drops anything else the file carried. PNG first,
 * so a transparent background stays transparent. Browser only.
 */

import { photoFileProblem } from "../photoStore";

/** What the server accepts (routes/agency_models.py). */
const MAX_CHARS = 200_000;
/** Twice the size it is printed at, so it stays sharp on paper. */
const BOX = { width: 660, height: 200 } as const;
const SCALES = [1, 0.75, 0.55, 0.4] as const;
const WEBP_QUALITY = 0.9;

function draw(bitmap: ImageBitmap, scale: number): string[] {
  const fit = Math.min(1, BOX.width / bitmap.width, BOX.height / bitmap.height) * scale;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * fit));
  canvas.height = Math.max(1, Math.round(bitmap.height * fit));
  const context = canvas.getContext("2d");
  if (!context) return [];
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  // A browser that cannot write WebP answers with a PNG, which is fine too.
  return [canvas.toDataURL("image/png"), canvas.toDataURL("image/webp", WEBP_QUALITY)];
}

export async function readLogo(file: File): Promise<{ logo: string } | { problem: string }> {
  const wrong = photoFileProblem(file);
  if (wrong !== null) return { problem: wrong };
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const logo = SCALES.flatMap((scale) => draw(bitmap, scale)).find((address) => address.length <= MAX_CHARS);
      return logo ? { logo } : { problem: "This picture could not be made small enough. Try a simpler one." };
    } finally {
      bitmap.close();
    }
  } catch {
    return { problem: "This picture could not be read. Try another file." };
  }
}
