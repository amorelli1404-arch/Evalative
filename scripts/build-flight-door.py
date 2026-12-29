"""The front door of the homepage's 3D flight chapter (components/marketing/flight/FlightStage.tsx).

Cuts the porch out of the shingle house photo so that the door can open: the porch with a hole where the door was
(the lamp in front of the door stays), and the door itself without the lamp. Both get the photo's own grade
(scripts/build-photos.mjs, "facade").

  python3 scripts/build-flight-door.py <porch4x.png> <room.png>

  porch4x.png  x 1430-1910, y 1110-1430 of the original photo (assets-src/photos/M-shingle-dusk.jpg), enlarged four times
  room.png     the first picture of the flight's film (public/flight/media/lap-v1.mp4), 2560x1440

Writes public/flight/stage/. Needs Pillow and numpy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "public" / "flight" / "stage"
DOOR = [(805, 291), (850, 284), (890, 279), (925, 277), (965, 278), (1000, 281), (1043, 288), (1047, 829), (811, 831)]
BOX = (800, 272, 1052, 836)  # the door's picture
LAMP = (931, 317, 47, 43)  # the globe: middle and radii


def grade(rgb):
    """lift {brightness 1.12, gamma 1.08} and the shared finish {saturation .92, linear [1.02, 1, .97]}."""
    a = np.clip(rgb.astype(np.float32) * 1.12, 0, 255) / 255
    a = a ** (1 / 1.08)
    grey = (a * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    a = grey + (a - grey) * 0.92
    return np.clip(a * [1.02, 1.0, 0.97] * 255, 0, 255).astype(np.uint8)


def soft(size, draw, blur):
    mask = Image.new("L", (size[0] * 2, size[1] * 2), 0)
    draw(ImageDraw.Draw(mask))
    return mask.resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur))


def main(porch_file, room_file):
    OUT.mkdir(parents=True, exist_ok=True)
    porch = Image.open(porch_file).convert("RGB")
    assert porch.size == (1920, 1280)
    # Fifty pixels of the photo fill a window here. The camera's focus lies on the room behind the door, so the porch is
    # out of focus: that also takes the enlargement's hard edges away.
    porch = porch.filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(3.2))
    a = np.asarray(porch).astype(np.float32)
    grey = (a * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    porch = Image.fromarray(np.clip(grey + (a - grey) * 0.8, 0, 255).astype(np.uint8))
    x, y, rx, ry = LAMP

    hole = soft(porch.size, lambda d: d.polygon([(a * 2, b * 2) for a, b in DOOR], fill=255), 1.0)
    # The lamp and its chain hang in front of the door.
    lamp = soft(porch.size, lambda d: (d.ellipse([2 * (x - rx), 2 * (y - ry), 2 * (x + rx), 2 * (y + ry)], fill=255), d.rectangle([2 * (x - 5), 2 * 268, 2 * (x + 7), 2 * y], fill=255)), 2.5)
    alpha = np.clip(255 - np.asarray(hole, np.int16) + np.asarray(lamp, np.int16) * (np.asarray(hole, np.int16) > 0), 0, 255).astype(np.uint8)
    graded = grade(np.asarray(porch))
    Image.fromarray(np.dstack([graded, alpha]), "RGBA").save(OUT / "porch.webp", quality=84, method=6)

    # The door without the lamp: the wood above the window goes on, from the left and right of the lamp.
    a = np.asarray(porch).astype(np.float32).copy()
    left, right, foot = x - rx - 14, x + rx + 14, y + ry + 2
    before = a.copy()
    for row in range(BOX[1], foot):
        l, r = a[row, left - 8 : left].mean(0), a[row, right : right + 8].mean(0)
        k = np.linspace(0, 1, right - left)[:, None]
        a[row, left:right] = l * (1 - k) + r * k
    grain = np.random.default_rng(3).normal(0, 3.0, a.shape[:2])[..., None]
    patch = np.zeros(a.shape[:2], bool)
    patch[BOX[1] : foot, left:right] = True
    a[patch] += np.repeat(grain, 3, 2)[patch]
    blend = np.asarray(Image.fromarray((patch * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(7)), np.float32)[..., None] / 255
    a = before * (1 - blend) + a * blend
    door = Image.fromarray(np.dstack([grade(np.clip(a, 0, 255)), np.asarray(hole)]), "RGBA").crop(BOX)
    door.save(OUT / "door.webp", quality=84, method=6)

    room = Image.open(room_file).convert("RGB")
    room.resize((1920, 1080), Image.LANCZOS).save(OUT / "room-1920.jpg", quality=78, optimize=True, progressive=True)
    for f in sorted(OUT.iterdir()):
        print(f.name, f.stat().st_size)


if __name__ == "__main__":
    main(*sys.argv[1:3])
