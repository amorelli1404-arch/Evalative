import type { FullConfig } from "@playwright/test";

/**
 * Asks for every resized photo once before the tests start.
 *
 * `next start` (14.2) prepares a photo over the first visitor's own
 * connection. When that visitor leaves too early, as a test that ends does,
 * that size never arrives for anyone again until the server restarts. A size
 * that was prepared once is safe. Vercel resizes photos with a service of its
 * own, so this is about `next start` only.
 */
const PAGES = ["/", "/pricing", "/about", "/faq", "/contact-sales", "/property-report", "/demo", "/privacy", "/terms"];
/** Only Chromium (AVIF) is measured on a sharper screen, which takes the sizes above this one. */
const WIDE = 1920;
const AT_ONCE = 4;

export default async function warmImages(config: FullConfig) {
  const base = config.projects[0].use.baseURL!;
  const urls = new Set<string>();
  for (const page of PAGES) {
    const html = await (await fetch(base + page)).text();
    (html.match(/\/_next\/image\?url=[^" ]+/g) ?? []).forEach((u) => urls.add(u.replace(/&amp;/g, "&")));
  }
  const queue = Array.from(urls).flatMap((url) => {
    const wide = Number(/&w=(\d+)/.exec(url)?.[1]) > WIDE;
    return ["image/avif,image/webp", "image/webp"].slice(0, wide ? 1 : 2).map((accept) => ({ url, accept }));
  });
  const missing: string[] = [];
  const work = async () => {
    for (let job = queue.pop(); job; job = queue.pop()) {
      const { url, accept } = job;
      const ok = await fetch(base + url, { headers: { accept }, signal: AbortSignal.timeout(60_000) }).then((r) => r.arrayBuffer().then(() => r.ok), () => false);
      if (!ok) missing.push(url);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  if (missing.length) throw new Error(`Photos that did not come (restart the server on this port and try again):\n${missing.join("\n")}`);
}
