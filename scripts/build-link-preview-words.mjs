// scripts/build-link-preview-words.mjs
//
// The second step of the link preview: writes the cover's headline onto the
// picture of the cover that scripts/build-link-preview.mjs makes. The words are
// drawn as outlines of the site's own heading typeface, so nothing has to be
// installed. Run it again when the picture or the words change:
//
//   node scripts/build-link-preview-words.mjs

import { readFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const { default: readFont } = createRequire(import.meta.url)("next/dist/compiled/@next/font/dist/fontkit");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const COVER = path.join(ROOT, "public/brand/link-preview.jpg");
const OUT = path.join(ROOT, "public/brand/link-preview-words.jpg");
const TYPEFACE = path.join(ROOT, "public/fonts/cormorant/CormorantGaramond-latin.woff2");

const WORDS = "Advanced real estate software for agencies.";
const SIZE = { width: 1200, height: 630 };
const TEXT_WIDTH = 1040;
const BASELINE = 556;
const WEIGHT = 20; // an outline around the letters: the file opens at its lightest weight
const SHADE_FROM = 400; // the city darkens from here down, so the words read well

const font = readFont(readFileSync(TYPEFACE));
const run = font.layout(WORDS);
const scale = TEXT_WIDTH / run.advanceWidth;
const letters = run.glyphs.reduce(
  ({ x, paths }, glyph, i) => ({
    x: x + run.positions[i].xAdvance,
    paths: [...paths, `<path transform="translate(${x + run.positions[i].xOffset} 0)" d="${glyph.path.toSVG()}"/>`],
  }),
  { x: 0, paths: [] },
).paths;

const words = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE.width}" height="${SIZE.height}">
<defs><linearGradient id="shade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#120b0e" stop-opacity="0"/><stop offset=".5" stop-color="#120b0e" stop-opacity=".72"/><stop offset="1" stop-color="#120b0e" stop-opacity=".86"/></linearGradient></defs>
<rect y="${SHADE_FROM}" width="${SIZE.width}" height="${SIZE.height - SHADE_FROM}" fill="url(#shade)"/>
<g fill="#fffaf0" stroke="#fffaf0" stroke-width="${WEIGHT}" transform="translate(${(SIZE.width - TEXT_WIDTH) / 2} ${BASELINE}) scale(${scale} ${-scale})">${letters.join("")}</g>
</svg>`;

await sharp(COVER).composite([{ input: Buffer.from(words) }]).jpeg({ quality: 90 }).toFile(OUT);
console.log(`${path.relative(ROOT, OUT)}: "${WORDS}"`);
