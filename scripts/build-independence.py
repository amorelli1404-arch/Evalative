#!/usr/bin/env python3
"""Builds the photo of chapter 05 (public/photos/long-beach-dusk-*) from one original.

Photo: Logan Voss, Long Beach, Unsplash pd_sOWFYvnA (Unsplash License), the same
frame as the dawn photo of build-photos.mjs. Save the full-size original as
assets-src/photos/P-long-beach-dawn.jpg (git-ignored), then:

    python3 scripts/build-independence.py [out-dir]

Needs numpy and Pillow; nothing here runs in the site's build.

Only light and colour change. The sky keeps its own clouds and gets a dusk ramp,
plum at the top and rose at the horizon; the city below it goes down with the
light, so that large letters can stand on the roofs.
"""
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageCms, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-src/photos/P-long-beach-dawn.jpg"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public/photos"

HORIZON = 0.553  # share of the original's height
# Sky colours, from the top of the original to the horizon (share of the height, r, g, b).
SKY = [(0.0, 62, 48, 68), (0.20, 84, 64, 84), (0.34, 125, 94, 107), (0.44, 172, 124, 119), (0.50, 210, 150, 130), (HORIZON, 206, 140, 131)]
# What is left of the light on the ground, from the horizon to the foot.
GROUND = [(HORIZON, 0.90, 0.72, 0.73), (0.60, 0.84, 0.66, 0.68), (0.74, 0.78, 0.60, 0.63), (1.0, 0.62, 0.47, 0.51)]

# Crops as shares of the original (x0, y0, x1, y1), and the sizes they are written at.
WIDE = dict(crop=(0.0, 0.20, 1.0, 1.0), size=(2400, 1440), name="long-beach-dusk-2400.jpg")
# On a phone the letters need more of the height: the horizon stands higher.
TALL = dict(crop=(0.2835, 0.30, 0.5788, 1.0), size=(1080, 1920), name="long-beach-dusk-mobile-1080x1920.jpg")


def ramp(stops, y):
    at = [s[0] for s in stops]
    return np.stack([np.interp(y, at, [s[c] for s in stops]) for c in (1, 2, 3)], -1)


def open_srgb(path):
    im = Image.open(path)
    icc = im.info.get("icc_profile")
    if icc:
        im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile("sRGB"), outputMode="RGB")
    return im.convert("RGB")


def quiet(im):
    """The even sky without the camera's noise, which the web formats turn into blocks. Clouds and edges stay."""
    soft = np.asarray(im.filter(ImageFilter.GaussianBlur(14)), np.float32)
    detail = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)), np.float32) - soft
    keep = np.clip((np.abs(detail).max(-1, keepdims=True) - 3.5) / 5, 0, 1)
    return soft + detail * keep


def dusk(im):
    a = np.asarray(im, np.float32)
    h = a.shape[0]
    y = (np.arange(h) + 0.5) / h
    # The sky's own colour per row, without clouds and noise: the brighter half of the row, smoothed.
    rows = np.percentile(a, 60, axis=1)
    k = max(3, h // 60) | 1
    pad = np.pad(rows, ((k // 2, k // 2), (0, 0)), mode="edge")
    rows = np.stack([np.convolve(pad[:, c], np.ones(k) / k, "valid") for c in range(3)], -1)
    edge = np.interp(y, [HORIZON - 0.018, HORIZON + 0.008], [0, 1])[:, None]
    hold = int((HORIZON - 0.02) * h)
    rows[hold:] = rows[hold]
    sky = ramp(SKY, y) / rows
    gain = sky * (1 - edge) + ramp(GROUND, y) * edge
    above = np.interp(y, [HORIZON - 0.05, HORIZON - 0.025], [1, 0]).astype(np.float32)[:, None, None]
    a = quiet(im) * above + a * (1 - above)
    out = a * gain[:, None, :].astype(np.float32)
    # A little less colour and a little more depth on the ground only.
    grey = out @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    e = edge[:, None, :].astype(np.float32)
    ground = grey[..., None] * 0.16 + out * 0.84
    ground = 255 * np.clip(ground / 255, 0, 1) ** 1.12
    out = out * (1 - e) + ground * e
    # A trace of grain, so that the long, even sky does not step from one value to the next.
    grain = np.random.default_rng(5).normal(0, 0.7, out.shape[:2]).astype(np.float32)
    return Image.fromarray(np.clip(out + grain[..., None] + 0.5, 0, 255).astype(np.uint8))


def build(im, crop, size, name):
    w, h = im.size
    box = (crop[0] * w, crop[1] * h, crop[2] * w, crop[3] * h)
    cut = im.resize(size, Image.LANCZOS, box=box)
    cut.save(OUT / name, quality=86, optimize=True, progressive=True, subsampling="4:2:0")
    print(name, cut.size, (OUT / name).stat().st_size // 1024, "KB")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    graded = dusk(open_srgb(SRC))
    build(graded, **WIDE)
    build(graded, **TALL)
