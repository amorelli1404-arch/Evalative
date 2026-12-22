#!/usr/bin/env python3
"""Writes the giant word on the homepage cover: "Evalative" in Playfair Display Black.

    pip install fonttools brotli uharfbuzz skia-pathops mapbox-earcut
    python3 scripts/build-word.py path/to/playfair-display-latin-900-normal.woff2

The font is Playfair Display (SIL Open Font License 1.1), for example the file
in the npm package @fontsource/playfair-display. Nothing here runs in the
site's build. Two files come out of it:

  components/marketing/cover/word.ts       one outline per letter (the SVG)
  components/marketing/cover/wordMesh.ts   the same letters flattened to
                                           points and cut into triangles, for
                                           the solid letters SunsetStage draws

Drawn as outlines so the word never waits for, or shifts with, the web font.
"""
import base64
import sys
from io import BytesIO
from pathlib import Path

import mapbox_earcut as earcut
import numpy as np
import pathops
import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

OUT = Path(__file__).resolve().parent.parent / "components/marketing/cover"
TEXT = "Evalative"
TRACKING = -14  # units of 1000 per em
TOLERANCE = 0.45


def flatten(contour):
    """One closed contour (a list of path segments) as points, without the repeated last one."""
    points, at = [], None
    if any(a is None for a in contour[-1][1]):
        # A ring of curves without a point on the line (the dot of the i): start halfway between two controls.
        offs = [np.array(a, float) for a in contour[-1][1] if a is not None]
        start = (offs[-1] + offs[0]) / 2
        contour = [("moveTo", [start]), ("qCurveTo", offs + [start])]
    for op, args in contour:
        args = [np.array(a, float) for a in args]
        if op == "moveTo":
            at = args[0]
            points.append(at)
        elif op == "lineTo":
            at = args[0]
            points.append(at)
        elif op in ("qCurveTo", "curveTo"):
            if op == "qCurveTo":  # implied on-curve points
                steps = []
                for i, c in enumerate(args[:-1]):
                    end = args[-1] if i == len(args) - 2 else (c + args[i + 1]) / 2
                    steps.append((c, end))
                for c, end in steps:
                    bend = np.linalg.norm(at - 2 * c + end) / 4
                    n = max(1, int(np.ceil(np.sqrt(bend / TOLERANCE))))
                    start = at
                    for k in range(1, n + 1):
                        t = k / n
                        points.append((1 - t) ** 2 * start + 2 * t * (1 - t) * c + t * t * end)
                    at = end
            else:
                a, b, end = args
                bend = max(np.linalg.norm(at - 2 * a + b), np.linalg.norm(a - 2 * b + end)) * 0.75
                n = max(1, int(np.ceil(np.sqrt(bend / TOLERANCE))))
                start = at
                for k in range(1, n + 1):
                    t = k / n
                    points.append((1 - t) ** 3 * start + 3 * t * (1 - t) ** 2 * a + 3 * t * t * (1 - t) * b + t**3 * end)
                at = end
    clean = []
    for p in points:
        q = np.round(p)
        if not clean or not np.array_equal(q, clean[-1]):
            clean.append(q)
    if np.array_equal(clean[0], clean[-1]):
        clean.pop()
    return np.array(clean)


def area(p):
    q = np.roll(p, -1, 0)
    return float((p[:, 0] * q[:, 1] - q[:, 0] * p[:, 1]).sum() / 2)


def inside(point, ring):
    x, y = point
    hit = False
    for (x0, y0), (x1, y1) in zip(ring, np.roll(ring, -1, 0)):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


# Where the sun stands in a 16:10 window, in the word's own units, and how far the letters run back
# (SunsetStage has the exact numbers for every window; this is the still picture under it).
SUN = np.array([1064.0, 541.0])
DEPTH = 0.115


def sides(rings):
    """What one sees of the letters' sides, as three outlines: in shade, half lit, lit."""
    tones = [pathops.Path(), pathops.Path(), pathops.Path()]
    back = 1 / (1 + DEPTH)
    for ring in rings:
        for a, b in zip(ring, np.roll(ring, -1, 0)):
            d = b - a
            n = np.array([d[1], -d[0]]) / (np.hypot(*d) or 1)  # outward: solid parts and holes run opposite ways
            to = SUN - (a + b) / 2
            lit = float(n @ to) / (np.hypot(*to) or 1)
            if lit <= 0.02:
                continue  # behind the front
            grow = d / (np.hypot(*d) or 1) * 0.6
            a2, b2 = a - grow, b + grow
            quad = pathops.Path()
            pen = quad.getPen()
            points = [a2, b2, SUN + (b2 - SUN) * back, SUN + (a2 - SUN) * back]
            pen.moveTo(tuple(points[0]))
            for p in points[1:]:
                pen.lineTo(tuple(p))
            pen.closePath()
            tones[0 if lit < 0.38 else 1 if lit < 0.76 else 2].addPath(quad)
    out = []
    for tone in tones:
        tone = pathops.op(tone, pathops.Path(), pathops.PathOp.UNION, fix_winding=True)
        svg = SVGPathPen(None, ntos=lambda v: str(int(round(v))))
        tone.draw(svg)
        out.append(svg.getCommands())
    return out


def main():
    font = TTFont(sys.argv[1])
    plain = BytesIO()
    font.flavor = None
    font.save(plain)
    face = hb.Face(plain.getvalue())
    shaper = hb.Font(face)
    buf = hb.Buffer()
    buf.add_str(TEXT)
    buf.guess_segment_properties()
    hb.shape(shaper, buf, {"kern": True, "liga": False})
    glyphs, order = font.getGlyphSet(), font.getGlyphOrder()
    scale = 1000 / font["head"].unitsPerEm

    letters, x = [], 0.0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        path = pathops.Path()
        glyphs[order[info.codepoint]].draw(path.getPen(glyphSet=glyphs))
        path.simplify(fix_winding=True, keep_starting_points=False)
        dx = x + pos.x_offset * scale
        moved = pathops.Path()
        pen = moved.getPen()
        from fontTools.pens.transformPen import TransformPen
        path.draw(TransformPen(pen, (scale, 0, 0, -scale, dx, 0)))
        letters.append(moved)
        x += pos.x_advance * scale + TRACKING

    outlines, meshes, walls = [], [], []
    lo, hi = np.array([1e9, 1e9]), np.array([-1e9, -1e9])
    for path in letters:
        svg = SVGPathPen(None, ntos=lambda v: str(int(round(v))))
        path.draw(svg)
        outlines.append(svg.getCommands())
        contours, current = [], []
        for op, args in path.segments:
            if op == "moveTo":
                current = []
            if op in ("closePath", "endPath"):
                contours.append(flatten(current))
            else:
                current.append((op, args))
        rings = [c for c in contours if len(c) > 2]
        # Solid parts first, each followed by its holes; solid runs one way round, holes the other.
        solid = [r for r in rings if sum(inside(r[0], o) for o in rings if o is not r) % 2 == 0]
        holes = [r for r in rings if not any(r is s for s in solid)]
        points, lengths, triangles, base = [], [], [], 0
        for s in solid:
            s = s if area(s) > 0 else s[::-1]
            group = [s] + [h if area(h) < 0 else h[::-1] for h in holes if inside(h[0], s)]
            flat = np.concatenate(group)
            ends = np.cumsum([len(g) for g in group])
            tri = earcut.triangulate_float64(flat, ends.astype(np.uint32)).reshape(-1, 3)
            # All triangles the same way round.
            a, b, c = flat[tri[:, 0]], flat[tri[:, 1]], flat[tri[:, 2]]
            turn = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
            tri[turn < 0] = tri[turn < 0][:, ::-1]
            triangles.append(tri + base)
            points.append(flat)
            lengths += [len(g) for g in group]
            base += len(flat)
        flat = np.concatenate(points)
        lo, hi = np.minimum(lo, flat.min(0)), np.maximum(hi, flat.max(0))
        meshes.append((flat, lengths, np.concatenate(triangles)))
        cuts = np.cumsum(lengths)[:-1]
        walls.append(sides(np.split(flat, cuts)))

    b64 = lambda a, t: base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode()
    left, top, right, bottom = lo[0], lo[1], hi[0], hi[1]
    note = "// Written by scripts/build-word.py. Do not edit by hand.\n"
    word = note + (
        '// "Evalative" in Playfair Display Black (SIL Open Font License), one outline per letter.\n'
        "// Units: 1000 per em, y down, baseline at 0.\n"
        "export const WORD = {\n"
        f"  x: {left:.0f},\n  y: {top:.0f},\n  width: {right - left:.0f},\n  height: {bottom - top:.0f},\n  ascent: {-top:.0f},\n"
        "  letters: [\n" + "".join(f'    "{d}",\n' for d in outlines) + "  ],\n"
        "  /** The sides of each letter that show: in shade, half lit, lit. */\n"
        "  sides: [\n" + "".join("    [" + ", ".join(f'"{d}"' for d in w) + "],\n" for w in walls) + "  ],\n} as const;\n"
    )
    (OUT / "word.ts").write_text(word)
    count = sum(len(m[0]) for m in meshes)
    mesh = note + (
        "// The same letters as points (Int16 x, y), rings (points in each) and triangles (Uint16), little-endian.\n"
        "export const MESH = [\n"
        + "".join(f'  {{ rings: {m[1]}, points: "{b64(m[0], "<i2")}", triangles: "{b64(m[2], "<u2")}" }},\n' for m in meshes)
        + "] as const;\n"
    )
    (OUT / "wordMesh.ts").write_text(mesh)
    print(f"{count} points, {sum(len(m[2]) for m in meshes)} triangles, box {left} {top} {right} {bottom}")


main()
