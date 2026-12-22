#!/usr/bin/env python3
"""Builds the layers of the homepage cover (public/hero/sunset-*) from one photo.

Photo: Soly Moses, "Stunning Los Angeles Sunset Skyline View", Pexels 28451047
(Pexels License). Save the full-size original as assets-src/photos/I-la-sunset.jpg
(git-ignored), then:

    python3 scripts/build-cover.py path/to/depth-anything-v2-small.onnx

Needs numpy, Pillow and onnxruntime; nothing here runs in the site's build.

  sunset-2800.jpg      the cover photo: company signs on the towers filled with
                       their own facade, sky graded to a deeper evening orange
                       (white letters keep about 3:1 on it), foreground darkened
  sunset-portrait.jpg  the same picture for upright screens: CROP below, cut from
                       a larger scale so it stays sharp on phones and tablets
  sunset-mask.png      white = city, black = sky (the sun counts as sky)
  sunset-sky.jpg       the sky without the sun and the city (smoothly filled)
  sunset-depth.jpg     estimated distance, white = near
It also writes components/marketing/cover/skyline.ts (the outline that hides the
word behind the city, and the tiny placeholder shown while the photo loads).
"""
import base64
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-src/photos/I-la-sunset.jpg"
OUT = ROOT / "public/hero"
W = 2800
CROP = (0.185, 0.585)  # share of the photo's width kept for upright screens
SUN = dict(cx=0.2665, cy=0.6420, rx=0.0590, ry=0.0822)  # shares of width / height
SKY_GRADE = np.array([0.875, 0.685, 0.57], np.float32)
SUNLIGHT = np.array([1.0, 0.957, 0.827], np.float32)
CITY_GRADE = np.array([0.86, 0.80, 0.80], np.float32)
# Company signs, as shares of the photo (x0, y0, x1, y1).
SIGNS = [
    (0.6278, 0.4490, 0.6370, 0.4756),
    (0.8457, 0.3555, 0.8590, 0.3664),
    (0.7245, 0.5235, 0.7397, 0.5340),
    (0.9068, 0.4682, 0.9424, 0.4778),
    (0.9504, 0.4682, 0.9726, 0.4778),
    (0.7680, 0.5735, 0.7965, 0.5880),
]


def gray(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def resize(a, size, how):
    return np.asarray(gray(a).resize(size, how))


def flood_from_top(free):
    """The part of `free` connected to the top row (alternating raster sweeps)."""
    seen = np.zeros_like(free)
    seen[0] = free[0]
    h, w = free.shape
    for _ in range(80):
        before = seen.sum()
        for y in range(1, h):
            seen[y] |= free[y] & seen[y - 1]
        for x in range(1, w):
            seen[:, x] |= free[:, x] & seen[:, x - 1]
        for x in range(w - 2, -1, -1):
            seen[:, x] |= free[:, x] & seen[:, x + 1]
        for y in range(h - 2, -1, -1):
            seen[y] |= free[y] & seen[y + 1]
        if seen.sum() == before:
            break
    return seen


def fill(img, weight):
    """Push-pull fill: every pixel with weight 0 is filled smoothly from its surroundings."""
    levels = [(img * weight[..., None], weight)]
    while min(levels[-1][1].shape) > 2:
        c, wt = levels[-1]
        h, w = wt.shape
        h2, w2 = (h + 1) // 2, (w + 1) // 2
        cp = np.zeros((h2 * 2, w2 * 2, c.shape[-1]), np.float32)
        wp = np.zeros((h2 * 2, w2 * 2), np.float32)
        cp[:h, :w], wp[:h, :w] = c, wt
        levels.append((cp.reshape(h2, 2, w2, 2, -1).sum((1, 3)), wp.reshape(h2, 2, w2, 2).sum((1, 3))))
    c, wt = levels[-1]
    cur = np.where(wt[..., None] > 0, c / np.maximum(wt, 1e-6)[..., None], c.sum((0, 1)) / wt.sum())
    for c, wt in reversed(levels[:-1]):
        h, w = wt.shape
        up = np.stack([np.asarray(Image.fromarray(cur[..., k].astype(np.float32)).resize((w, h), Image.BICUBIC)) for k in range(c.shape[-1])], -1)
        t = np.clip(wt, 0, 1)[..., None]
        cur = up * (1 - t) + c / np.maximum(wt, 1e-6)[..., None] * t
    return cur


def remove_signs(im):
    rng = np.random.default_rng(7)
    a = np.asarray(im).astype(np.float32).copy()
    for x0, y0, x1, y1 in SIGNS:
        x0, x1 = round(x0 * im.width), round(x1 * im.width)
        y0, y1 = round(y0 * im.height), round(y1 * im.height)
        r = a[y0 - 1 : y1 + 1, x0 - 1 : x1 + 1].copy()
        r[1:-1, 1:-1] = (r[1:-1, :1] + r[1:-1, -1:]) / 2
        for _ in range(1500):
            r[1:-1, 1:-1] = (r[:-2, 1:-1] + r[2:, 1:-1] + r[1:-1, :-2] + r[1:-1, 2:]) / 4
        a[y0:y1, x0:x1] = r[1:-1, 1:-1] + rng.normal(0, 1.6, (y1 - y0, x1 - x0, 1))
    return gray(a)


def contrast_with_white(rgb):
    c = np.asarray(rgb, np.float32) / 255
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 1.05 / (float(lin @ np.array([0.2126, 0.7152, 0.0722])) + 0.05)


def depth_map(im, model):
    import onnxruntime

    size = (770, 490)  # multiples of 14
    x = np.asarray(im.resize(size, Image.LANCZOS)).astype(np.float32) / 255
    x = ((x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).astype(np.float32).transpose(2, 0, 1)[None]
    d = onnxruntime.InferenceSession(model).run(None, {"pixel_values": x})[0][0]
    return (d - d.min()) / (d.max() - d.min())


def simplify(points, tolerance):
    """Ramer-Douglas-Peucker."""
    keep = np.zeros(len(points), bool)
    keep[[0, -1]] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        p, q = points[a], points[b]
        d = q - p
        n = np.hypot(*d) or 1
        dist = np.abs(d[0] * (points[a + 1 : b, 1] - p[1]) - d[1] * (points[a + 1 : b, 0] - p[0])) / n
        i = int(dist.argmax())
        if dist[i] > tolerance:
            i += a + 1
            keep[i] = True
            stack += [(a, i), (i, b)]
    return points[keep]


def main():
    full = remove_signs(Image.open(SRC).convert("RGB"))
    H = round(full.height * W / full.width)
    im = full.resize((W, H), Image.LANCZOS)
    P = np.asarray(im).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    ell = lambda u, v, k=1.0: ((u - SUN["cx"]) / (SUN["rx"] * k)) ** 2 + ((v - SUN["cy"]) / (SUN["ry"] * k)) ** 2
    E = ell(xx / W, yy / H)

    # 1. Certain sky: bright green channel, connected to the top, away from the sun.
    G = P[..., 1]
    seed = (G > 88) & (P[..., 0] > 205) & (E > 1.12**2)
    sky = resize(flood_from_top(resize(seed * 255, (W // 2, H // 2), Image.NEAREST) > 0) * 255, (W, H), Image.NEAREST)
    sky = np.asarray(gray(sky).filter(ImageFilter.MinFilter(5))) > 0
    core = np.asarray(gray(sky * 255).filter(ImageFilter.MinFilter(31))) > 0

    # 2. The sky without sun and city.
    pw, ph = 700, round(H * 700 / W)
    v, u = (np.mgrid[0:ph, 0:pw] + 0.5) / np.array([ph, pw]).reshape(2, 1, 1)
    weight = (np.asarray(gray(core * 255).resize((pw, ph), Image.BOX)) > 250).astype(np.float32)
    weight *= (ell(u, v) > 1.18**2) & ~((np.abs(u - 0.285) < 0.06) & (v > 0.70))
    plate = fill(np.asarray(im.resize((pw, ph), Image.BOX)).astype(np.float32), weight)
    plate = np.asarray(gray(plate).filter(ImageFilter.GaussianBlur(12)))
    S = np.stack([resize(plate[..., k], (W, H), Image.BICUBIC) for k in range(3)], -1).astype(np.float32)

    # 3. City mask: how far a pixel has dropped below the sky behind it.
    alpha = np.clip((0.93 - G / np.maximum(S[..., 1], 1)) / 0.23, 0, 1)
    alpha = alpha * alpha * (3 - 2 * alpha)
    lowest = np.where(sky.any(0), H - 1 - np.argmax(sky[::-1], axis=0), 0)
    k = int(0.05 * W)
    lowest = np.array([lowest[max(0, x - k) : x + k + 1].max() for x in range(W)])
    alpha[(yy > lowest[None, :] + int(0.02 * H)) & (E > 1.05**2)] = 1
    half = flood_from_top((alpha < 0.5)[::2, ::2])  # lit windows and gaps in the haze stay city
    reach = np.repeat(np.repeat(half, 2, 0), 2, 1)[:H, :W]
    alpha[~(np.asarray(gray(reach * 255).filter(ImageFilter.MaxFilter(5))) > 0)] = 1
    A = alpha[..., None]

    # 4. Grade: sky and city separately; the sun stays white.
    top = 1 - 0.24 * np.clip((0.30 - yy / H) / 0.22, 0, 1)[..., None]  # darker towards the zenith: the small corner text is white
    sun = (np.clip((P.min(-1) - 110) / 90, 0, 1) * (E < 1.25**2))[..., None]
    low = np.clip((yy / H - 0.74) / 0.26, 0, 1)[..., None]
    graded_sky = P * SKY_GRADE * top
    graded = P * CITY_GRADE * (1 - 0.42 * low) * A + (graded_sky * (1 - sun) + P * sun) * (1 - A)
    graded_plate = S * SKY_GRADE * top
    graded = np.where(sun > 0, graded * (1 - sun) + graded * SUNLIGHT * sun, graded)  # the disc: warm white, not the letters' white
    out = gray(graded)
    # The same grade, as a gain and an offset, on a larger scale for the upright crop.
    BW, BH = 4000, round(H * 4000 / W)
    big = np.asarray(full.resize((BW, BH), Image.LANCZOS)).astype(np.float32)
    smooth = lambda a: np.stack([np.asarray(Image.fromarray(a[..., k].astype(np.float32)).resize((BW, BH), Image.BICUBIC)) for k in range(3)], -1)
    upright = gray(big * smooth(np.clip(graded / np.maximum(P, 1), 0, 1.02)))

    print("white on the sky behind the word:", " ".join(f"{contrast_with_white(graded_plate[int(y * H), int(x * W)]):.2f}" for y in (0.30, 0.45) for x in (0.08, 0.25, 0.5, 0.75, 0.92)))

    # 5. Depth, with the city's own distance carried a little into the sky so edges move as one.
    d = depth_map(im, sys.argv[1])
    dh, dw = d.shape
    city = (np.asarray(gray(A[..., 0] * 255).resize((dw, dh), Image.BOX)) > 240).astype(np.float32)
    d = fill(d[..., None].astype(np.float32), city)[..., 0]
    lo, hi = np.percentile(d[city > 0], [1, 99])
    depth = gray(np.clip((d - lo) / (hi - lo), 0, 1) * 255).filter(ImageFilter.GaussianBlur(2))

    save = dict(quality=84, optimize=True, progressive=True)
    out.save(OUT / "sunset-2800.jpg", **save)
    upright.crop((round(CROP[0] * BW), 0, round(CROP[1] * BW), BH)).save(OUT / "sunset-portrait.jpg", **save)
    gray(A[..., 0] * 255).resize((2000, round(H * 2000 / W)), Image.LANCZOS).quantize(16).save(OUT / "sunset-mask.png", optimize=True)
    gray(graded_plate).resize((512, round(H * 512 / W)), Image.BOX).save(OUT / "sunset-sky.jpg", quality=92)
    depth.resize((512, round(H * 512 / W)), Image.BICUBIC).save(OUT / "sunset-depth.jpg", quality=88)

    # 6. The outline that clips the word until (or unless) WebGL runs.
    first = np.argmax(alpha > 0.5, axis=0).astype(np.float32)
    pts = np.stack([np.arange(W, dtype=np.float32), first], 1)
    high = simplify(pts, 1.8)
    cut = 0.57 * H  # below the word the outline only matters while it rises: keep it coarse
    coarse = {tuple(p) for p in simplify(pts, 6)}
    kept = [p for p in high if p[1] < cut or tuple(p) in coarse]
    num = lambda v: f"{v:.4f}".rstrip("0").rstrip(".").removeprefix("0") or "0"
    path = "M0 0H1V" + num(kept[-1][1] / H) + "".join(f"L{num(x / W)} {num(y / H)}" for x, y in reversed(kept[:-1])) + "Z"
    tiny = io.BytesIO()
    out.resize((24, 15), Image.BOX).save(tiny, "JPEG", quality=70)
    (ROOT / "components/marketing/cover/skyline.ts").write_text(f"""// Written by scripts/build-cover.py. Do not edit by hand.

/** Width / height of the cover photo, and the part of it (x) that upright screens get. */
export const PHOTO = {{ width: {W}, height: {H}, cropX: [{CROP[0]}, {CROP[1]}] }} as const;

/** The open sky above the city (the sun counts as sky), in shares of the photo's width and height. */
export const SKY_OUTLINE =
  "{path}";

/** The photo at 24 x 15 pixels, shown until it has loaded. */
export const PLACEHOLDER = "data:image/jpeg;base64,{base64.b64encode(tiny.getvalue()).decode()}";
""")
    print("size", W, H, "outline points", len(kept), "chars", len(path), "placeholder", len(tiny.getvalue()), "bytes")


main()
