#!/usr/bin/env node
// scripts/build-photos.mjs
//
// Builds the homepage chapter photo masters in public/photos/ from the
// original downloads in assets-src/photos/ (gitignored). Run it once after
// changing a source or a recipe below, then commit the JPEGs it writes:
//
//   node scripts/build-photos.mjs                  # all masters
//   node scripts/build-photos.mjs --only=facade    # one key (comma list ok)
//   node scripts/build-photos.mjs --backend=python # force the fallback
//   node scripts/build-photos.mjs --out=/tmp/x     # write elsewhere (compare backends)
//
// What it does for every master (build-spec §5.1 / §5.2):
//   1. crop (the honesty and rights crops: no RV, no "Tyvek" lettering, no
//      canvas artwork), 2. resize to 2400px wide (or the cropped width if it
//      is narrower; the 2:1 aerial is 2600px wide, see its recipe), 3. soften
//      small regions that carry readable text (the farmhouse doormat),
//   3b. an optional whole-frame softening (`detailSigma`) where the AVIF
//      byte budget needs it, 4. the per-photo grade, 5. the shared "house" finish
//      (saturation x0.92, then linear [1.02, 1.0, 0.97]) on every photo
//      except the independence photo, which has its own grade, and
//   6. JPEG quality 82, sRGB, every metadata block stripped (EXIF, GPS, XMP,
//      ICC). Browsers treat an untagged JPEG as sRGB; all sources are sRGB.
// next/image makes the smaller sizes and the AVIF/WebP files at request time,
// so there are no hand-made 1280/800 variants.
//
// The hero photo (public/hero/dusk-2400.jpg) is NOT built here: it is the LCP
// image and stays exactly as it is.
//
// Image backends:
//   * sharp (preferred; the spec pins sharp@0.35.6 as a devDependency):
//     mozjpeg encoder, Lanczos-3 resize, saturation in LCh (libvips).
//   * python3 + Pillow + NumPy (fallback, used automatically when sharp
//     cannot be loaded): Pillow's libjpeg encoder (optimize + progressive,
//     4:2:0), Lanczos resize, saturation done the same way in CIE LCh (D65)
//     with NumPy. Results match sharp within a few code values; files are a
//     little larger because there is no mozjpeg.
//   sharp is loaded with require(), so NODE_PATH=/some/dir/node_modules works
//   when it is not installed in this repo.
//
// Sources (download originals into assets-src/photos/ with these names; the
// URLs and licences are in public/hero/CREDITS.md):
//   B-kitchen.jpg        Cat Han, Unsplash VgyN_CWXQVM          (6656x4437)
//   C-farmhouse.jpg      GoodLifeConstruction, Unsplash MUiv6OcHoto (7008x4672)
//   D-living.jpg         Clay Banks, Unsplash y8j0gmhtS-4       (3400x2267)
//   C-ru-facade.jpg      Eric Ardito, Unsplash Z2WiPyxywQ0      (4330x3464)
//   H2-ru-aerial.jpg     Avi Waxman, Unsplash ZdtOy25eNn4       (3737x1871)
//   F-independence.jpg   Alex Andrews, Pexels 833192            (6043x3941)
//   G-lake-room.jpg      Clay Banks, Unsplash _E5vVhe6eK8       (3400x2267)
//   A-ru-sunset.jpg      Justin Wolff, Unsplash photo-1756435292384 (6048x4024)

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = path.join(ROOT, "assets-src", "photos");
const PHOTOS_TS = path.join(ROOT, "components", "marketing", "chapters", "photos.ts");

const JPEG_QUALITY = 82;
const MASTER_WIDTH = 2400;

// One finish for the whole set, so listing-HDR, editorial daylight and the
// Florida sky read as one family (build-spec §5.1, review fix R8).
const SHARED_FINISH = { saturation: 0.92, linear: [1.02, 1.0, 0.97] };

// Crops are fractions of the ORIGINAL frame: x0..x1, y0..y1.
// `soften` regions are fractions of the original frame too; the blur is
// blended in with a `feather`-pixel ramp so no hard-edged box shows.
/** Brightness x1.15 then gamma 1.1 (v' = 255 * (v * 1.15 / 255) ^ (1 / 1.1)), per channel. */
const LIFT_06 = { brightness: 1.15, gamma: 1.1 };

const RECIPES = [
  { key: "kitchen", source: "B-kitchen.jpg", out: "kitchen-2400.jpg" },
  {
    key: "farmhouse",
    source: "C-farmhouse.jpg",
    out: "farmhouse-2400.jpg",
    // Keep x 0-89%: the RV with brand lettering sits at x ~93.7-100%.
    crop: { x0: 0, x1: 0.89, y0: 0, y1: 1 },
    // The doormat's script lettering is legible at 2400px; blur just the mat.
    soften: [{ x0: 0.398, x1: 0.462, y0: 0.774, y1: 0.806, sigma: 3.5, feather: 10 }],
    // Foliage and board-and-batten detail from the 7008px original pushed the
    // AVIF over the §5.3 budget (183 KB at w=1920, 297 KB at the 2400 slot);
    // a 0.6px softening at master scale brings it to ~141/206 KB and is not
    // visible at the sizes next/image serves.
    detailSigma: 0.6,
  },
  { key: "living", source: "D-living.jpg", out: "living-2400.jpg" },
  {
    key: "facade",
    source: "C-ru-facade.jpg",
    out: "facade-2400.jpg",
    // Keep x 14-100%: the neighbouring build carries a readable "Tyvek"
    // trademark wrap at x 0-11% (and a small yard sign at x ~2%).
    crop: { x0: 0.14, x1: 1, y0: 0, y1: 1 },
    // Warm the cyan Florida sky.
    grade: [1.04, 1.0, 0.94],
  },
  {
    key: "aerial",
    source: "H2-ru-aerial.jpg",
    out: "aerial-2400.jpg",
    // Very wide (2:1), 3737x1871 original. The spec asked for the full
    // original width so a 4:3 box has enough pixels, but at 3737px the AVIF
    // that next/image serves for the w=3840 srcset slot (picked by every
    // retina laptop) is ~350 KB, over the 240 KB budget (§5.3, T13). 2600px
    // (1302px tall) still covers the 4:3 split box at 1440x900 @2x (drawn
    // ~2490x1245 device px) and serves ~217 KB with the softening below.
    maxWidth: 2600,
    detailSigma: 0.6,
  },
  {
    key: "independence",
    source: "F-independence.jpg",
    out: "independence-2400.jpg",
    grade: [1.04, 1.0, 0.95],
    // Lift after the warm grade (review): the master read near-black (mean luma
    // ~40/255), a foreboding mood for "Independent by design". The text boxes
    // sit on the chapter's own gradients, so T9's luminance rule still holds.
    lift: LIFT_06,
    finish: false, // own grade only
  },
  {
    key: "independence",
    variant: "mobile",
    source: "F-independence.jpg",
    out: "independence-mobile-1200x2134.jpg",
    // A 9:16 crop of the full height, centred on x 62% of the original.
    centerCrop: { cx: 0.62, aspect: 1200 / 2134 },
    size: { width: 1200, height: 2134 },
    grade: [1.04, 1.0, 0.95],
    lift: LIFT_06,
    finish: false,
  },
  {
    key: "lakeRoom",
    source: "G-lake-room.jpg",
    out: "lake-room-2400.jpg",
    // Zoom crop x 0-63.8%, y 9-92%: the right-wall canvas (left edge x ~71.7%)
    // and its brass hanging rail (from x ~69.8%) must be fully gone; the
    // review also moved the right edge in from 69% so the dark sculpture and
    // its side table (from x ~64.5%) are not cut in half at the 07 bleed edge.
    crop: { x0: 0, x1: 0.638, y0: 0.09, y1: 0.92 },
  },
  { key: "sunsetBand", source: "A-ru-sunset.jpg", out: "sunset-band-2400.jpg" },
  // Portrait masters (9:16) for the full-height chapter backdrops on phones.
  { key: "kitchen", variant: "mobile", source: "B-kitchen.jpg", out: "kitchen-mobile-1080x1920.jpg", centerCrop: { cx: 0.42, aspect: 9 / 16 }, size: { width: 1080, height: 1920 } },
  { key: "farmhouse", variant: "mobile", source: "C-farmhouse.jpg", out: "farmhouse-mobile-1080x1920.jpg", centerCrop: { cx: 0.5, aspect: 9 / 16 }, size: { width: 1080, height: 1920 }, soften: [{ x0: 0.398, x1: 0.462, y0: 0.774, y1: 0.806, sigma: 2, feather: 6 }], detailSigma: 0.5 },
  { key: "living", variant: "mobile", source: "D-living.jpg", out: "living-mobile-1080x1920.jpg", centerCrop: { cx: 0.5, aspect: 9 / 16 }, size: { width: 1080, height: 1920 } },
  { key: "facade", variant: "mobile", source: "C-ru-facade.jpg", out: "facade-mobile-1080x1920.jpg", centerCrop: { cx: 0.55, aspect: 9 / 16 }, size: { width: 1080, height: 1920 }, grade: [1.04, 1.0, 0.94] },
  { key: "aerial", variant: "mobile", source: "H2-ru-aerial.jpg", out: "aerial-mobile-1080x1920.jpg", centerCrop: { cx: 0.5, aspect: 9 / 16 }, size: { width: 1080, height: 1920 }, detailSigma: 0.5 },
  { key: "lakeRoom", variant: "mobile", source: "G-lake-room.jpg", out: "lake-room-mobile-1080x1920.jpg", centerCrop: { cx: 0.36, aspect: 9 / 16 }, size: { width: 1080, height: 1920 } },
  { key: "sunsetBand", variant: "mobile", source: "A-ru-sunset.jpg", out: "sunset-band-mobile-1080x1920.jpg", centerCrop: { cx: 0.55, aspect: 9 / 16 }, size: { width: 1080, height: 1920 } },
];

// ---------------------------------------------------------------------------

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);
const only = typeof args.only === "string" ? new Set(args.only.split(",")) : null;
// --out=<dir> writes somewhere else (for comparing backends); default public/photos.
const OUT_DIR = typeof args.out === "string" ? path.resolve(args.out) : path.join(ROOT, "public", "photos");

function jpegSize(file) {
  // Read width/height from the JPEG SOF marker (no image library needed).
  const b = readFileSync(file);
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    const len = b.readUInt16BE(i + 2);
    if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) {
      return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  throw new Error(`No SOF marker in ${file}`);
}

/** Resolve every recipe into pixel operations both backends can run. */
function plan(recipe) {
  const input = path.join(SRC_DIR, recipe.source);
  if (!existsSync(input)) throw new Error(`Missing source ${input} (see the header of this script)`);
  const { width: W, height: H } = jpegSize(input);

  let rect;
  if (recipe.centerCrop) {
    const h = H;
    const w = Math.round(h * recipe.centerCrop.aspect);
    let left = Math.round(recipe.centerCrop.cx * W - w / 2);
    left = Math.max(0, Math.min(W - w, left));
    rect = { left, top: 0, width: w, height: h };
  } else {
    const c = recipe.crop ?? { x0: 0, x1: 1, y0: 0, y1: 1 };
    const left = Math.round(c.x0 * W);
    const top = Math.round(c.y0 * H);
    rect = { left, top, width: Math.round(c.x1 * W) - left, height: Math.round(c.y1 * H) - top };
  }

  let outW, outH;
  if (recipe.size) {
    outW = recipe.size.width;
    outH = recipe.size.height;
  } else {
    outW = Math.min(recipe.maxWidth ?? MASTER_WIDTH, rect.width);
    outH = Math.round((outW * rect.height) / rect.width);
  }
  const sx = outW / rect.width;
  const sy = outH / rect.height;

  const soften = (recipe.soften ?? []).map((r) => {
    const left = Math.max(0, Math.round((r.x0 * W - rect.left) * sx));
    const top = Math.max(0, Math.round((r.y0 * H - rect.top) * sy));
    const right = Math.min(outW, Math.round((r.x1 * W - rect.left) * sx));
    const bottom = Math.min(outH, Math.round((r.y1 * H - rect.top) * sy));
    return { left, top, width: right - left, height: bottom - top, sigma: r.sigma, feather: r.feather ?? 8 };
  });

  return {
    key: recipe.key,
    variant: recipe.variant ?? "default",
    input,
    output: path.join(OUT_DIR, recipe.out),
    source: { width: W, height: H },
    rect,
    width: outW,
    height: outH,
    soften,
    detailSigma: recipe.detailSigma ?? 0,
    grade: recipe.grade ?? null,
    lift: recipe.lift ?? null,
    finish: recipe.finish === false ? null : SHARED_FINISH,
    quality: JPEG_QUALITY,
  };
}

function loadSharp() {
  try {
    const require = createRequire(import.meta.url);
    return require("sharp");
  } catch {
    return null;
  }
}

/** Blend weight of the softened patch: 1 inside, a linear ramp over `feather` px at the edges. */
function featherAt(x, y, r) {
  const d = Math.min(x + 1, r.width - x, y + 1, r.height - y);
  return Math.max(0, Math.min(1, d / r.feather));
}

async function buildWithSharp(sharp, p) {
  const raw = (buf, info) => sharp(buf, { raw: { width: info.width, height: info.height, channels: info.channels } });

  // 1-2. orient, crop, resize. Inputs with an ICC profile are converted to sRGB by sharp.
  let { data, info } = await sharp(p.input, { limitInputPixels: false })
    .rotate()
    .extract(p.rect)
    .resize(p.width, p.height, { kernel: "lanczos3", fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // 3. soften small text regions.
  for (const r of p.soften) {
    const blurred = await raw(data, info).extract({ left: r.left, top: r.top, width: r.width, height: r.height }).blur(r.sigma).raw().toBuffer();
    const alpha = Buffer.alloc(r.width * r.height);
    for (let y = 0; y < r.height; y++)
      for (let x = 0; x < r.width; x++) alpha[y * r.width + x] = Math.round(255 * featherAt(x, y, r));
    const patch = await sharp(blurred, { raw: { width: r.width, height: r.height, channels: info.channels } })
      .joinChannel(alpha, { raw: { width: r.width, height: r.height, channels: 1 } })
      .raw()
      .toBuffer();
    ({ data, info } = await raw(data, info)
      .composite([{ input: patch, raw: { width: r.width, height: r.height, channels: info.channels + 1 }, left: r.left, top: r.top }])
      .raw()
      .toBuffer({ resolveWithObject: true }));
  }

  // 3b. whole-frame softening for the byte budget.
  if (p.detailSigma) ({ data, info } = await raw(data, info).blur(p.detailSigma).raw().toBuffer({ resolveWithObject: true }));

  // 4. per-photo grade, 5. shared finish (each step its own pass, so the order is fixed).
  if (p.grade) ({ data, info } = await raw(data, info).linear(p.grade, [0, 0, 0]).raw().toBuffer({ resolveWithObject: true }));
  // 4b. optional lift (independence only). A lookup table, so both backends match exactly.
  if (p.lift) {
    const lut = new Uint8Array(256);
    for (let v = 0; v < 256; v++) lut[v] = Math.round(255 * Math.min(1, (v * p.lift.brightness) / 255) ** (1 / p.lift.gamma));
    for (let i = 0; i < data.length; i++) data[i] = lut[data[i]];
  }
  if (p.finish) {
    ({ data, info } = await raw(data, info).modulate({ saturation: p.finish.saturation }).raw().toBuffer({ resolveWithObject: true }));
    ({ data, info } = await raw(data, info).linear(p.finish.linear, [0, 0, 0]).raw().toBuffer({ resolveWithObject: true }));
  }

  // 6. encode; sharp writes no metadata unless asked to.
  await raw(data, info).jpeg({ quality: p.quality, mozjpeg: true, chromaSubsampling: "4:2:0" }).toFile(p.output);
}

// Pillow + NumPy fallback. Same steps, same order. Reads the plans as JSON on stdin.
const PYTHON_BACKEND = String.raw`
import io, json, sys
import numpy as np
from PIL import Image, ImageCms, ImageFilter, ImageOps
Image.MAX_IMAGE_PIXELS = None

def to_srgb(im):
    icc = im.info.get("icc_profile")
    if icc:
        src = ImageCms.ImageCmsProfile(io.BytesIO(icc))
        if "sRGB" not in (ImageCms.getProfileDescription(src) or ""):
            im = ImageCms.profileToProfile(im, src, ImageCms.createProfile("sRGB"), outputMode="RGB")
    return im.convert("RGB")

M = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
MI = np.linalg.inv(M)
WHITE = np.array([0.95047, 1.0, 1.08883])

def saturate(arr, s):
    # sRGB -> linear -> XYZ (D65) -> Lab; scale chroma (a, b) by s; back. Same as LCh C * s.
    c = arr / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    xyz = lin @ M.T / WHITE
    e, k = 216 / 24389, 24389 / 27
    f = np.where(xyz > e, np.cbrt(xyz), (k * xyz + 16) / 116)
    L = 116 * f[..., 1] - 16
    a = 500 * (f[..., 0] - f[..., 1]) * s
    b = 200 * (f[..., 1] - f[..., 2]) * s
    fy = (L + 16) / 116
    fx = fy + a / 500
    fz = fy - b / 200
    fxyz = np.stack([fx, fy, fz], axis=-1)
    xyz = np.where(fxyz ** 3 > e, fxyz ** 3, (116 * fxyz - 16) / k) * WHITE
    lin = np.clip(xyz @ MI.T, 0, 1)
    c = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)
    return c * 255.0

for p in json.load(sys.stdin):
    im = to_srgb(ImageOps.exif_transpose(Image.open(p["input"])))
    r = p["rect"]
    im = im.crop((r["left"], r["top"], r["left"] + r["width"], r["top"] + r["height"]))
    im = im.resize((p["width"], p["height"]), Image.LANCZOS)
    for s in p["soften"]:
        box = (s["left"], s["top"], s["left"] + s["width"], s["top"] + s["height"])
        w, h = s["width"], s["height"]
        xs, ys = np.arange(w), np.arange(h)
        d = np.minimum(np.minimum(xs + 1, w - xs)[None, :], np.minimum(ys + 1, h - ys)[:, None])
        mask = Image.fromarray(np.rint(255 * np.clip(d / s["feather"], 0, 1)).astype(np.uint8), "L")
        im.paste(im.crop(box).filter(ImageFilter.GaussianBlur(s["sigma"])), box[:2], mask)
    if p["detailSigma"]:
        im = im.filter(ImageFilter.GaussianBlur(p["detailSigma"]))
    arr = np.asarray(im, dtype=np.float64)
    if p["grade"]:
        arr = np.clip(arr * np.array(p["grade"]), 0, 255)
    if p.get("lift"):
        lut = np.rint(255 * np.minimum(1, np.arange(256) * p["lift"]["brightness"] / 255) ** (1 / p["lift"]["gamma"]))
        arr = lut[np.rint(arr).astype(np.int64)]
    if p["finish"]:
        arr = np.clip(saturate(arr, p["finish"]["saturation"]), 0, 255)
        arr = np.clip(np.rint(arr) * np.array(p["finish"]["linear"]), 0, 255)
    out = Image.fromarray(np.rint(arr).astype(np.uint8), "RGB")
    out.save(p["output"], "JPEG", quality=p["quality"], optimize=True, progressive=True, subsampling="4:2:0")
    print("python", p["output"], flush=True)
`;

function buildWithPython(plans) {
  const res = spawnSync("python3", ["-I", "-c", PYTHON_BACKEND], {
    input: JSON.stringify(plans),
    stdio: ["pipe", "inherit", "inherit"],
    maxBuffer: 1 << 26,
  });
  if (res.status !== 0) throw new Error("python3 backend failed (needs Pillow and NumPy)");
}

function checkPhotosTs(plans) {
  if (!existsSync(PHOTOS_TS)) return;
  const ts = readFileSync(PHOTOS_TS, "utf8");
  for (const p of plans) {
    const src = `/photos/${path.basename(p.output)}`;
    const m = ts.match(new RegExp(`src:\\s*"${src.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}",\\s*width:\\s*(\\d+),\\s*height:\\s*(\\d+)`));
    if (!m) console.warn(`  ! ${src} is not listed in photos.ts`);
    else if (+m[1] !== p.width || +m[2] !== p.height)
      console.warn(`  ! photos.ts says ${src} is ${m[1]}x${m[2]}, the master is ${p.width}x${p.height}`);
  }
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const plans = RECIPES.filter((r) => !only || only.has(r.key)).map(plan);
  const sharp = args.backend === "python" ? null : loadSharp();
  if (args.backend === "sharp" && !sharp) throw new Error("sharp is not installed (npm i -D -E sharp@0.35.6)");

  if (sharp) {
    sharp.cache(false);
    for (const p of plans) await buildWithSharp(sharp, p);
  } else {
    console.log("sharp not available: using the python3 + Pillow fallback");
    buildWithPython(plans);
  }

  console.log(`\nbackend: ${sharp ? `sharp ${sharp.versions?.sharp ?? ""}` : "python3/Pillow"}`);
  for (const p of plans) {
    const kb = Math.round(statSync(p.output).size / 1024);
    console.log(
      `${path.relative(ROOT, p.output).padEnd(52)} ${String(p.width).padStart(4)}x${String(p.height).padEnd(4)} ${String(kb).padStart(5)} KB  ` +
        `crop ${p.rect.width}x${p.rect.height}+${p.rect.left}+${p.rect.top} of ${p.source.width}x${p.source.height}` +
        `${p.grade ? ` grade ${p.grade.join("/")}` : ""}${p.lift ? ` lift x${p.lift.brightness} g${p.lift.gamma}` : ""}${p.finish ? " +house finish" : ""}${p.soften.length ? " +softened text" : ""}${p.detailSigma ? ` +detail sigma ${p.detailSigma}` : ""}`,
    );
  }
  if (OUT_DIR === path.join(ROOT, "public", "photos")) checkPhotosTs(plans);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
