import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The link-preview picture shown when the site is shared: the homepage's cover, with the name between
// the sky and the city. Next.js adds the og:image tag for it to every page automatically. It is drawn
// beforehand, from the layers in public/hero and the outlines of the wordmark, because the drawing
// that ImageResponse can do on the server knows neither WebP layers nor letters behind a skyline.
export const alt = "The name Evalative in large letters behind the skyline of Los Angeles at sunset";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

export default async function OpengraphImage() {
  const picture = await readFile(join(process.cwd(), "public/brand/link-preview.jpg"));
  return new Response(new Uint8Array(picture), { headers: { "Content-Type": contentType } });
}
