#!/usr/bin/env python3
"""Verify the 2:1 short cabin shell against the runtime slice table.

Usage: python3 demo/assets/linked-materials/check-short-shell.py [path]
Default path: demo/assets/linked-materials/hull-wide-short.png

The runtime (demo/linked-materials.js, HULL_SHELLS['hull-wide-short']) cuts the
source with fixed rectangles, so the art has to land on those coordinates.
Exit code 1 means the sheet cannot be used as is.
"""
import sys
from PIL import Image

SIZE = (1284, 1225)
TOP = (69, 440)
APERTURE = (440, 876)
BOTTOM = (876, 1188)
RAIL_X = ((0, 229), (1054, 1284))
RAIL_SPLIT = 740
OPENING_X = (229, 1054)


def coverage(alpha, box):
    data = alpha.crop(box).tobytes()
    opaque = sum(1 for v in data if v > 8)
    return opaque / max(1, len(data))


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "demo/assets/linked-materials/hull-wide-short.png"
    im = Image.open(path).convert("RGBA")
    alpha = im.getchannel("A")
    problems = []

    print(f"file   {path}")
    print(f"size   {im.size[0]}x{im.size[1]}  (expected {SIZE[0]}x{SIZE[1]})")
    if im.size != SIZE:
        problems.append(f"canvas is {im.size[0]}x{im.size[1]}, runtime expects {SIZE[0]}x{SIZE[1]}")

    open_box = (OPENING_X[0], APERTURE[0], OPENING_X[1], APERTURE[1])
    inner = (open_box[0] + 10, open_box[1] + 10, open_box[2] - 10, open_box[3] - 10)
    inner_cov = coverage(alpha, inner)
    open_cov = coverage(alpha, open_box)
    print(f"open   {open_box} alpha coverage {open_cov:.4f} (edge fringe)")
    print(f"open   {inner} alpha coverage {inner_cov:.4f} (must be 0)")
    if inner_cov > 0.0001:
        problems.append("the cargo opening is not transparent")
    if open_cov > 0.02:
        problems.append("the cargo opening edge is not a clean cut")

    for name, box in (
        ("crown", (402, TOP[0], 882, TOP[1])),
        ("bottom", (422, BOTTOM[0], 862, BOTTOM[1])),
        ("left rail", (0, APERTURE[0], 229, RAIL_SPLIT)),
        ("left rail low", (0, RAIL_SPLIT, 229, APERTURE[1])),
        ("right rail", (1054, APERTURE[0], 1284, RAIL_SPLIT)),
        ("right rail low", (1054, RAIL_SPLIT, 1284, APERTURE[1])),
    ):
        cov = coverage(alpha, box)
        print(f"{name:15s} {box} alpha coverage {cov:.3f}")
        if cov < 0.05:
            problems.append(f"{name} region is empty")

    if problems:
        print("\nFAIL")
        for p in problems:
            print(" -", p)
        return 1
    print("\nPASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
