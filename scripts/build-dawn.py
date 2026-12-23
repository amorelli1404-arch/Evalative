#!/usr/bin/env python3
"""Builds the photo of the homepage's cover and of the top of /faq
(public/photos/la-dawn-*.jpg): Los Angeles at first light, with enough open sky
above the city for the name.

Photo: Martin Adams, Los Angeles at sunrise, Unsplash pTCcJSBOTxY (Unsplash
License). Save the full-size original as assets-src/photos/Q-la-sunrise.jpg
(git-ignored), then:

    python3 scripts/build-dawn.py

Needs numpy and Pillow; nothing here runs in the site's build.

  la-dawn-3000.jpg           the whole photo
  la-dawn-upright-1200.jpg   the towers, for upright screens

The photo ends a little above the towers. Its sky goes on upwards in its own
colours: what is seen in the lowest third is mirrored at the old edge, drawn
wider and softer the higher it lies, and all of it runs out into one colour,
ZENITH. The page behind the photo has the same colour (cover/dawn-photo.css --zenith), so
the picture has no upper edge. The city itself is untouched; two distant
airliners, which looked like dust, are painted out.

It also writes components/marketing/cover/photo.ts: both pictures at a few
pixels, shown until the photo has loaded.
"""
import base64
import io
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-src/photos/Q-la-sunrise.jpg"
OUT = ROOT / "public/photos"

ZENITH = np.array([240, 220, 213], np.float32)  # cover/dawn-photo.css --zenith
WIND = 2.6  # the mirrored clouds lean by this much, so that they go on in the direction they came from
ROOM = 0.32  # new sky, as a share of the width
UPRIGHT = (0.3455, 0.7455)  # share of the width kept for upright screens
PLANES = [(0.4349, 0.2185), (0.9512, 0.2735)]  # shares of width / height
rng = np.random.default_rng(7)


def resize(a, w, h, how=Image.BICUBIC):
    return np.stack([np.asarray(Image.fromarray(a[..., c]).resize((w, h), how)) for c in range(a.shape[2])], -1)


def soft(a, by):
    """A blur by about `by` pixels: down and up again."""
    h, w, _ = a.shape
    return resize(resize(a, max(2, round(w / by)), max(2, round(h / by)), Image.BOX), w, h)


def ease(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def without_planes(photo):
    h, w, _ = photo.shape
    for x, y in PLANES:
        cx, cy, rx, ry = round(x * w), round(y * h), 26, 11
        box = np.s_[cy - ry : cy + ry, cx - rx : cx + rx]
        above, below = photo[cy - 3 * ry : cy - ry, cx - rx : cx + rx], photo[cy + ry : cy + 3 * ry, cx - rx : cx + rx]
        down = np.linspace(0, 1, 2 * ry, dtype=np.float32)[:, None, None]
        fill = above[::-1] * (1 - down) + below[::-1] * down
        yy, xx = np.mgrid[-ry:ry, -rx:rx]
        keep = ease((np.hypot(xx / rx, yy / ry) - 0.6) / 0.4).astype(np.float32)[..., None]
        photo[box] = photo[box] * keep + fill * (1 - keep)
    return photo


def sky_above(photo):
    h, w, _ = photo.shape
    room = round(w * ROOM)
    seen = round(h * 0.3)  # the part of the sky that is mirrored
    sky = photo[:seen]
    broad = soft(sky, w / 9)
    edge = broad[0]  # the sky's broad colours along the old edge
    layers = [sky - broad] + [soft(sky - broad, by) for by in (6, 14, 34)]  # its clouds, softer and softer

    up = (room - np.arange(room, dtype=np.float32)) / room  # 1 at the new top, 0 at the old edge
    row = np.clip(up * room / 3.1, 0, seen - 1.001)
    column = np.arange(w, dtype=np.float32)
    clouds = np.empty((room, w, 3), np.float32)
    for y in range(room):
        x = (column - w / 2) / (1 + 0.9 * up[y]) + w / 2 + WIND * (room - y)
        x = np.clip(np.abs((x + w) % (2 * w) - w), 0, w - 1.001)
        level = min(3 - 1e-3, up[y] * 7)
        near, far = layers[int(level)], layers[int(level) + 1]
        r, x0 = int(row[y]), x.astype(int)
        fr, fx = row[y] - r, (x - x0)[:, None]
        pick = lambda a: (a[r, x0] * (1 - fx) + a[r, x0 + 1] * fx) * (1 - fr) + (a[r + 1, x0] * (1 - fx) + a[r + 1, x0 + 1] * fx) * fr
        clouds[y] = pick(near) * (1 - level % 1) + pick(far) * (level % 1)
    run_out = ease(up / 0.96)[:, None, None]
    out = edge[None] * (1 - run_out) + ZENITH * run_out + clouds * (1 - ease(up / 0.8))[:, None, None]
    # The grain of the photo, so that the new sky does not fall into bands.
    return out + rng.normal(0, 0.75, (room, w, 1)).astype(np.float32) + rng.normal(0, 0.45, (room, w, 3)).astype(np.float32)


def save(a, name, w):
    h = round(a.shape[0] * w / a.shape[1])
    img = resize(a, w, h, Image.LANCZOS)
    img += rng.uniform(-0.5, 0.5, img.shape)
    Image.fromarray(np.clip(np.rint(img), 0, 255).astype(np.uint8)).save(OUT / name, quality=86, subsampling=0, optimize=True, progressive=True)
    print(name, w, h, f"{(OUT / name).stat().st_size // 1024} KB")


def tiny(a, size):
    data = io.BytesIO()
    Image.fromarray(np.clip(np.rint(a), 0, 255).astype(np.uint8)).resize(size, Image.BOX).save(data, "JPEG", quality=70)
    return "data:image/jpeg;base64," + base64.b64encode(data.getvalue()).decode()


def main():
    photo = without_planes(np.asarray(Image.open(SRC).convert("RGB"), np.float32).copy())
    whole = np.concatenate([sky_above(photo), photo])
    w = whole.shape[1]
    save(whole, "la-dawn-3000.jpg", 3000)
    upright = whole[:, round(w * UPRIGHT[0]) : round(w * UPRIGHT[1])]
    save(upright, "la-dawn-upright-1200.jpg", 1200)
    (ROOT / "components/marketing/cover/photo.ts").write_text(f"""// Written by scripts/build-dawn.py: the photo at a few pixels. It stands in its own place until it has
// loaded, so the light words at the foot of the cover are never on a bright ground.

export const PLACEHOLDER = "{tiny(whole, (24, 17))}";
export const PLACEHOLDER_UPRIGHT = "{tiny(upright, (12, 21))}";
""")
    room = whole.shape[0] - photo.shape[0]
    print(f"the city stands on {(room + 0.478 * photo.shape[0]) / whole.shape[0]:.4f} of the height, the tallest tower ends at {(room + 0.326 * photo.shape[0]) / whole.shape[0]:.4f}")


if __name__ == "__main__":
    main()
