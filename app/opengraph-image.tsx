import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { LINK_PREVIEW } from "../lib/site";

// The link-preview picture shown when the site is shared: the homepage's cover, with the name in the
// sky over the city and one line under it. Next.js adds the og:image tag for it to every page
// automatically; pageMetadata (lib/site.ts) names it for a page with a title of its own. It is drawn beforehand: scripts/build-link-preview.mjs makes the cover from its photo
// and the outlines of the wordmark, scripts/build-link-preview-words.mjs adds the line.
export const alt = LINK_PREVIEW.alt;
export const size = { width: LINK_PREVIEW.width, height: LINK_PREVIEW.height };
export const contentType = LINK_PREVIEW.type;

export default async function OpengraphImage() {
  const picture = await readFile(join(process.cwd(), "public/brand/link-preview-words.jpg"));
  return new Response(new Uint8Array(picture), { headers: { "Content-Type": contentType } });
}
