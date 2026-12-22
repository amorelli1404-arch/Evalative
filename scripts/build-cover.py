#!/usr/bin/env python3
"""Not used any more: the cover is now Los Angeles at first light (build-dawn.py).

Built the layers of the sunset cover (public/hero/sunset-*) from one photo.

Photo: Soly Moses, "Stunning Los Angeles Sunset Skyline View", Pexels 28451047
(Pexels License). Save the full-size original as assets-src/photos/I-la-sunset.jpg
(git-ignored), then:

    python3 scripts/build-cover.py

Needs numpy and Pillow; nothing here runs in the site's build.

  sunset-sky.jpg           the sky without the sun and the city (smoothly
                           filled), deeper towards the zenith so that the name
                           keeps 4.5:1 on it
  sunset-sun.webp          the sun, cut out
  sunset-city.webp         the city and the trees, cut out: every edge pixel is
                           split into its own colour and what shone through it,
                           so nothing orange is left around the towers when the
                           name stands behind them
  sunset-city-upright.webp the same for upright screens: CROP below, cut from a
                           larger scale so it stays sharp on phones and tablets
Put back together they are the photo again, with the name between them.
It also writes components/marketing/cover/photo.ts (sizes, the sun's place and
the tiny placeholder shown while the files load).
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
SUN_ROOM = 2.6  # the picture of the sun is this many times the disc: the rest is its glow
CITY_GRADE = np.array([0.86, 0.80, 0.80], np.float32)
# The evening above the name: colour and strength from the zenith down (share of the height, r, g, b, alpha).
VEIL = [(0, 44, 10, 26, 0.88), (0.16, 50, 12, 24, 0.80), (0.34, 66, 16, 20, 0.58), (0.50, 78, 22, 16, 0.26), (0.66, 80, 24, 16, 0)]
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



def fit(a, w, h):
    """A float array at another size, per channel."""
    a = a if a.ndim == 3 else a[..., None]
    out = np.stack([np.asarray(Image.fromarray(a[..., k].astype(np.float32)).resize((w, h), Image.BICUBIC)) for k in range(a.shape[-1])], -1)
    return out if out.shape[-1] > 1 else out[..., 0]


def evening(h):
    """The veil over the sky: one colour and one strength for every row."""
    y = (np.arange(h) + 0.5) / h
    v = np.array(VEIL, np.float32)
    t = np.stack([np.interp(y, v[:, 0], v[:, k]) for k in range(1, 5)], -1)
    return t[:, None, :3], t[:, None, 3:]


def cut_out(P, S, rough, sun_at):
    """City colour and alpha. P: photo, S: the sky behind it, rough: the first mask (0..1), sun_at: distance from the sun, 1 = its edge."""
    h, w = rough.shape
    r = max(3, round(w / 700))  # half the width of the band around an edge
    near = lambda m, f, k: np.asarray(gray(m * 255).filter(f(2 * k + 1))) > 0
    inside = near(rough > 0.985, ImageFilter.MinFilter, r)
    band = near(rough > 0.04, ImageFilter.MaxFilter, r) & ~inside
    # The city's own colour, carried from its inside into the band.
    small = 4
    F = fill(P * 1.0, inside.astype(np.float32))
    F = np.minimum(F, np.maximum(P, F.min()))  # never brighter than what is there: thin twigs are dark
    B = np.where((sun_at < 1.0)[..., None], np.array([255, 253, 243], np.float32), S)
    d = B - F
    a = np.clip(((B - P) * d).sum(-1) / np.maximum((d * d).sum(-1), 60), 0, 1)
    ring = (sun_at > 0.9) & (sun_at < 1.12)  # the sun's soft edge: whichever background explains more
    d2 = S - F
    a2 = np.clip(((S - P) * d2).sum(-1) / np.maximum((d2 * d2).sum(-1), 60), 0, 1)
    a = np.where(ring, np.minimum(a, a2), a)
    a = np.clip((a - 0.035) / 0.93, 0, 1)
    a = np.where(inside, 1, np.where(band, a, 0))
    own = np.clip((P - (1 - a[..., None]) * B) / np.maximum(a, 0.05)[..., None], 0, 255)
    colour = F + (own - F) * (a[..., None] ** 1.5)
    return np.where(inside[..., None], P, colour), a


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
    plate = np.asarray(gray(plate).filter(ImageFilter.GaussianBlur(12))).astype(np.float32)
    S = fit(plate, W, H)

    # 3. A first city mask: how far a pixel has dropped below the sky behind it.
    alpha = np.clip((0.93 - G / np.maximum(S[..., 1], 1)) / 0.23, 0, 1)
    alpha = alpha * alpha * (3 - 2 * alpha)
    lowest = np.where(sky.any(0), H - 1 - np.argmax(sky[::-1], axis=0), 0)
    k = int(0.05 * W)
    lowest = np.array([lowest[max(0, x - k) : x + k + 1].max() for x in range(W)])
    alpha[(yy > lowest[None, :] + int(0.02 * H)) & (E > 1.05**2)] = 1
    half = flood_from_top((alpha < 0.5)[::2, ::2])  # lit windows and gaps in the haze stay city
    reach = np.repeat(np.repeat(half, 2, 0), 2, 1)[:H, :W]
    alpha[~(np.asarray(gray(reach * 255).filter(ImageFilter.MaxFilter(5))) > 0)] = 1

    def city(width, x0=0.0, x1=1.0):
        """The city at another scale: colour, graded, and alpha."""
        h = round(H * width / W)
        a, b = round(x0 * width), round(x1 * width)
        px = np.asarray(full.resize((width, h), Image.LANCZOS)).astype(np.float32)[:, a:b]
        behind, rough, at = (fit(q, width, h)[:, a:b] for q in (S, alpha, np.sqrt(E)))
        colour, cut = cut_out(px, behind, rough, at)
        low = np.clip(((np.arange(h) + 0.5) / h - 0.74) / 0.26, 0, 1)[:, None, None]
        return np.dstack([np.clip(colour * CITY_GRADE * (1 - 0.42 * low), 0, 255), cut * 255]).round().astype(np.uint8)

    wide = city(W)
    tall = city(4000, *CROP)

    # 4. The sky, deeper towards the zenith.
    sh = round(H * 1600 / W)
    tint, strength = evening(sh)
    deep = fit(plate, 1600, sh) * SKY_GRADE * (1 - strength) + tint * strength
    grain = np.random.default_rng(3).normal(0, 1.1, deep.shape[:2] + (1,))  # keeps the long gradients free of steps
    deep = deep + grain

    # 5. The sun: warm white, a little deeper at its rim, with a soft edge.
    sw, sh2 = 720, 720
    vv, uu = (np.mgrid[0:sh2, 0:sw] + 0.5) / 360 - 1
    e = np.hypot(uu, vv) * SUN_ROOM
    rim = np.clip((e - 0.55) / 0.45, 0, 1)[..., None] ** 2
    disc = np.array([255, 247, 224]) * (1 - rim) + np.array([255, 226, 160]) * rim
    edge = 1 - np.clip((e - 0.985) / 0.03, 0, 1)
    glow = 0.42 * np.clip((SUN_ROOM - e) / (SUN_ROOM - 1), 0, 1) ** 2.6
    glow_colour = np.array([255, 170, 84])
    a = edge + (1 - edge) * glow
    colour = (disc * edge[..., None] + glow_colour * (1 - edge[..., None]) * glow[..., None]) / np.maximum(a, 1e-4)[..., None]
    sun = np.dstack([np.clip(colour, 0, 255), a * 255]).round().astype(np.uint8)

    for y in (0.12, 0.30, 0.42, 0.45):
        print(f"off-white on the sky at {y}:", " ".join(f"{contrast_with_white(deep[int(y * sh), int(x * 1600)]):.2f}" for x in (0.08, 0.25, 0.5, 0.75, 0.92)))

    gray(deep).save(OUT / "sunset-sky.jpg", quality=90, optimize=True, progressive=True)
    Image.fromarray(sun, "RGBA").save(OUT / "sunset-sun.webp", quality=88, alpha_quality=95, method=6)
    Image.fromarray(wide, "RGBA").save(OUT / "sunset-city.webp", quality=84, alpha_quality=92, method=6)
    Image.fromarray(tall, "RGBA").save(OUT / "sunset-city-upright.webp", quality=84, alpha_quality=92, method=6)

    # All layers together, for the placeholder and for a look.
    B = fit(deep, W, H)
    rx, ry = SUN["rx"] * SUN_ROOM, SUN["ry"] * SUN_ROOM
    whole = gray(B).convert("RGBA")
    disc_im = Image.fromarray(sun, "RGBA").resize((round(2 * rx * W), round(2 * ry * H)), Image.LANCZOS)
    whole.alpha_composite(disc_im, (round((SUN["cx"] - rx) * W), round((SUN["cy"] - ry) * H)))
    whole.alpha_composite(Image.fromarray(wide, "RGBA"))
    whole = whole.convert("RGB")
    if len(sys.argv) > 1:
        whole.save(sys.argv[1], quality=92)
    tiny = io.BytesIO()
    whole.resize((24, 15), Image.BOX).save(tiny, "JPEG", quality=70)
    (ROOT / "components/marketing/cover/photo.ts").write_text(f"""// Written by scripts/build-cover.py. Do not edit by hand.

/** Width / height of the cover photo, and the part of it (x) that upright screens get. */
export const PHOTO = {{ width: {W}, height: {H}, cropX: [{CROP[0]}, {CROP[1]}] }} as const;

/** The sun with its glow (sunset-sun.webp), in shares of the photo: its middle and its size. */
export const SUN = {{ x: {SUN["cx"]}, y: {SUN["cy"]}, width: {2 * rx:.4f}, height: {2 * ry:.4f} }} as const;

/** The photo at 24 x 15 pixels, shown until it has loaded. */
export const PLACEHOLDER = "data:image/jpeg;base64,{base64.b64encode(tiny.getvalue()).decode()}";
""")
    print("size", W, H, *(f"{p.name} {p.stat().st_size // 1024} KB" for p in sorted(OUT.glob("sunset-*"))))


main()
