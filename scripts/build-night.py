#!/usr/bin/env python3
"""Builds the photo of the homepage's last page (public/photos/marsh-house-*):
one lit house at night, its windows in the still water before it.

Photo: Keith Polischuk, Essex, Massachusetts, Unsplash 15RpelTxDls (Unsplash
License). Save the full-size original as assets-src/photos/R-marsh-house.jpg
(git-ignored), then:

    python3 scripts/build-night.py

Needs numpy and Pillow; nothing here runs in the site's build.

  marsh-house-2580.jpg          the whole height, the house right of the middle
  marsh-house-upright-1080.jpg  the house, for upright screens
  marsh-house-dark.webp         a see-through shadow over the windows, the porch
                                and their light on the grass and the water:
                                lifted, the lights are on (closing/LastPage.tsx)

The sky and the water run out into one colour each, ZENITH and DEEP, the
colours of the page above and below (closing/last-page.css), so the picture has
no edges. The water goes on a little further than in the original: its lowest,
empty part is drawn longer. The few stars mirrored in it are taken out, because
the footer's small print stands there. Nothing else is added, moved or taken
out; the crop leaves out a utility pole on the right.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-src/photos/R-marsh-house.jpg"
OUT = ROOT / "public/photos"

ZENITH = np.array([4, 18, 44], np.float32)  # last-page.css --zenith
DEEP = np.array([4, 10, 20], np.float32)  # last-page.css --deep
WIDE = (600, 3180)  # columns of the original
UPRIGHT = (1900, 2980)
LONGER = 430  # rows of new water
LIGHTS = (1890, 1700, 2860, 2110)  # left, top, right, bottom of the lit part
rng = np.random.default_rng(11)


def ease(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def longer_water(a):
    """The lowest tenth of the photo is empty water: it is drawn LONGER rows longer, more and more so towards the foot."""
    h, w, _ = a.shape
    top = round(h * 0.9)
    old = h - top
    new = old + LONGER
    t = np.arange(new, dtype=np.float32) / (new - 1)
    # Starts at the photo's own scale, so there is no seam.
    k = old / new
    row = (k * 0 + t * (new / old) * (1 - t) ** 3 * k + t * (1 - (1 - t) ** 3)) * (old - 1)
    row = np.maximum.accumulate(np.clip(row, 0, old - 1.001))
    r = row.astype(int)
    f = (row - r)[:, None, None]
    water = a[top:]
    out = water[r] * (1 - f) + water[np.minimum(r + 1, old - 1)] * f
    return np.concatenate([a[:top], out])


def no_stars_in_the_water(a):
    """Small bright points on the water left of the house become the water around them."""
    x1, y0 = 2160, 2010
    part = a[y0:, :x1]
    calm = np.asarray(Image.fromarray(np.clip(part, 0, 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(21)), np.float32)
    points = ((part - calm).max(-1) > 11).astype(np.uint8) * 255
    points = Image.fromarray(points).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))
    m = np.asarray(points, np.float32)[..., None] / 255
    a[y0:, :x1] = part * (1 - m) + calm * m
    return a


def main():
    img = Image.open(SRC).convert("RGB")
    # A long exposure of 2008: its colour noise goes, its grain stays.
    y, cb, cr = img.convert("YCbCr").split()
    img = Image.merge("YCbCr", (y, *(c.filter(ImageFilter.GaussianBlur(3)) for c in (cb, cr)))).convert("RGB")
    photo = np.asarray(img, np.float32).copy()
    grey = photo @ np.array([0.299, 0.587, 0.114], np.float32)
    photo = grey[..., None] + (photo - grey[..., None]) * 0.88  # a calmer blue,
    photo *= np.array([1.04, 0.95, 1.0], np.float32)  # a little nearer to the navy of the name
    lit = photo.copy()
    photo = no_stars_in_the_water(photo)

    photo = longer_water(photo)
    h = photo.shape[0]
    at = np.arange(h, dtype=np.float32) / h
    sky = ease(1 - at / 0.4)[:, None, None]
    deep = ease((at - 0.84) / 0.16)[:, None, None]
    photo = photo * (1 - sky) + ZENITH * sky
    photo = photo * (1 - deep) + DEEP * deep
    photo += rng.normal(0, 0.8, (h, photo.shape[1], 1)).astype(np.float32)
    print("height", h, "of the original's", lit.shape[0])

    for name, (x0, x1) in {"marsh-house-2580.jpg": WIDE, "marsh-house-upright-1080.jpg": UPRIGHT}.items():
        Image.fromarray(np.clip(np.rint(photo[:, x0:x1]), 0, 255).astype(np.uint8)).save(
            OUT / name, quality=86, subsampling=0, optimize=True, progressive=True
        )
        x = [(LIGHTS[i] - x0) / (x1 - x0) for i in (0, 2)]
        print(f"{name} {x1 - x0} x {h}, {(OUT / name).stat().st_size // 1024} KB; lights: left {x[0]:.4%} width {x[1] - x[0]:.4%} top {LIGHTS[1] / h:.4%}")
    for what, row in {"ridge": 1544, "treeline": 1666, "shore": 1966, "reflection": 2190}.items():
        print(f"  {what} {row / h:.4f}")

    # The shadow: over everything that is warm and brighter than the night around it.
    x0, y0, x1, y1 = LIGHTS
    part = lit[y0:y1, x0:x1]
    warm = np.clip(part[..., 0] - part[..., 2] * 0.8, 0, None)
    bright = part.max(-1)
    amount = ease((warm - 14) / 70) * 0.93
    amount = np.maximum(amount, ease((bright - 150) / 60) * 0.93)
    mask = Image.fromarray(np.uint8(amount * 255)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(3.2))
    a = np.asarray(mask, np.float32)
    # Out to nothing at the edges of the piece.
    yy, xx = np.mgrid[0 : y1 - y0, 0 : x1 - x0].astype(np.float32)
    border = np.minimum.reduce([xx, yy, x1 - x0 - 1 - xx, y1 - y0 - 1 - yy])
    a *= ease(border / 50)
    dark = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
    dark[..., :3] = (14, 17, 24)
    dark[..., 3] = np.uint8(a)
    piece = Image.fromarray(dark, "RGBA").resize((dark.shape[1] // 2, dark.shape[0] // 2), Image.BOX)
    piece.save(OUT / "marsh-house-dark.webp", quality=70, alpha_quality=80, method=6, exact=True)
    print("marsh-house-dark.webp", *piece.size, f"{(OUT / 'marsh-house-dark.webp').stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
