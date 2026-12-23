#!/usr/bin/env node
// scripts/warm-images.mjs
//
// Cold-cache AVIF warm-up (build-spec §5.3, review fix R11). next/image encodes
// AVIF on the first request for each (url, width, quality); for a 2400px
// source that can take over a second on a serverless function, and the hero
// is the LCP image. Run this after every production deploy, before any
// Lighthouse run or judging session:
//
//   node scripts/warm-images.mjs https://your-deploy.example
//   node scripts/warm-images.mjs http://localhost:3300 --webp      # also warm WebP
//   node scripts/warm-images.mjs <origin> --path=/about --path=/   # other pages
//   node scripts/warm-images.mjs <origin> --all-photos             # + every public/photos master at every width
//
// It loads each page's server-rendered HTML, collects every /_next/image URL
// from src, srcset and imagesrcset (that includes <picture><source> art
// direction and lazy images below the fold), and requests each one with
// `Accept: image/avif,image/webp` (and, with --webp, a second pass with
// `Accept: image/webp`). It prints status, format, size and time per URL and
// exits non-zero if any request failed. Node 18+ (global fetch). No deps.

import { readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const argv = process.argv.slice(2);
const origin = argv.find((a) => !a.startsWith("--"));
if (!origin || !/^https?:\/\//.test(origin)) {
  console.error("usage: node scripts/warm-images.mjs <origin, e.g. https://evalative.example> [--webp] [--path=/] [--all-photos] [--concurrency=4]");
  process.exit(2);
}
const base = origin.replace(/\/+$/, "");
const paths = argv.filter((a) => a.startsWith("--path=")).map((a) => a.slice(7));
if (paths.length === 0) paths.push("/");
const alsoWebp = argv.includes("--webp");
const allPhotos = argv.includes("--all-photos");
const concurrency = Number(argv.find((a) => a.startsWith("--concurrency="))?.split("=")[1] ?? 4);

// Next 14 defaults (next.config.js keeps them): deviceSizes and imageSizes.
const DEVICE_SIZES = [640, 750, 828, 1080, 1200, 1920, 2048, 3840];

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#x2F;/gi, "/").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

function collectImageUrls(html) {
  const urls = new Set();
  const attr = /\b(?:src|srcset|srcSet|imagesrcset|imageSrcSet)="([^"]+)"/g;
  for (const m of html.matchAll(attr)) {
    for (const part of decode(m[1]).split(",")) {
      const u = part.trim().split(/\s+/)[0];
      if (u && u.includes("/_next/image?")) urls.add(u);
    }
  }
  return urls;
}

function photoUrls() {
  // Every committed master at every device width, at the quality the chapters use (60).
  const dir = path.join(ROOT, "public", "photos");
  if (!existsSync(dir)) return [];
  const out = [];
  for (const f of readdirSync(dir).filter((n) => /\.(jpe?g|png|webp)$/i.test(n))) {
    for (const w of DEVICE_SIZES) out.push(`/_next/image?url=${encodeURIComponent(`/photos/${f}`)}&w=${w}&q=60`);
  }
  return out;
}

async function fetchPage(p) {
  const res = await fetch(base + p, { headers: { "user-agent": "evalative-warm-images/1.0", accept: "text/html" } });
  if (!res.ok) throw new Error(`${p}: HTTP ${res.status}`);
  return res.text();
}

async function warm(url, accept) {
  const t0 = performance.now();
  try {
    const res = await fetch(base + url, { headers: { accept, "user-agent": "evalative-warm-images/1.0" } });
    const buf = await res.arrayBuffer();
    return {
      url,
      ok: res.ok,
      status: res.status,
      type: res.headers.get("content-type") ?? "?",
      cache: res.headers.get("x-nextjs-cache") ?? res.headers.get("x-vercel-cache") ?? "",
      kb: buf.byteLength / 1024,
      ms: performance.now() - t0,
    };
  } catch (err) {
    return { url, ok: false, status: 0, type: String(err?.message ?? err), cache: "", kb: 0, ms: performance.now() - t0 };
  }
}

async function runPool(items, fn) {
  const results = [];
  let i = 0;
  const workers = Array.from({ length: Math.max(1, concurrency) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      results.push(await fn(item));
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  const urls = new Set();
  for (const p of paths) {
    const html = await fetchPage(p);
    const found = collectImageUrls(html);
    console.log(`${p}: ${found.size} /_next/image URLs in the HTML`);
    for (const u of found) urls.add(u);
  }
  if (allPhotos) for (const u of photoUrls()) urls.add(u);
  const list = [...urls].sort();
  if (list.length === 0) {
    console.error("No /_next/image URLs found. Is this the right origin, and does the page use next/image?");
    process.exit(1);
  }

  const passes = [["image/avif,image/webp,*/*", "AVIF"]];
  if (alsoWebp) passes.push(["image/webp,*/*", "WebP"]);

  let failed = 0;
  for (const [accept, label] of passes) {
    console.log(`\n${label} pass: ${list.length} URLs, concurrency ${concurrency}`);
    const t0 = performance.now();
    const results = await runPool(list, (u) => warm(u, accept));
    results.sort((a, b) => a.url.localeCompare(b.url));
    for (const r of results) {
      if (!r.ok) failed++;
      const q = new URL(r.url, base).searchParams;
      console.log(
        `${r.ok ? "ok  " : "FAIL"} ${String(r.status).padStart(3)} ${r.type.padEnd(11)} ${r.kb.toFixed(1).padStart(7)} KB ${Math.round(r.ms).toString().padStart(6)} ms ${r.cache.padEnd(5)} ${q.get("url")} w=${q.get("w")} q=${q.get("q")}`,
      );
    }
    console.log(`${label} pass done in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  }
  if (failed) {
    console.error(`\n${failed} request(s) failed`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
