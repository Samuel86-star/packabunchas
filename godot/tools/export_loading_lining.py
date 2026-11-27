"""Export a 2× brass lining overlay from the locked loading aperture."""

import argparse
import sys
from math import hypot, sin
from pathlib import Path

from PIL import Image, ImageFilter


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "art/backgrounds/loading/arrival-surround.png"
OUTPUT = ROOT / "art/ui/loading/window-lining.png"
# In the 1440×3312 surround, including the upper extension.
CROP = (132, 434, 1306, 1692)


def smooth(low, high, value):
    t = max(0, min(1, (value - low) / (high - low)))
    return t * t * (3 - 2 * t)


def render(alpha):
    guide = alpha.filter(ImageFilter.GaussianBlur(13))
    source = alpha.load()
    edge = guide.load()
    layer = Image.new("RGBA", alpha.size)
    pixels = layer.load()
    for y in range(4, alpha.height - 4):
        for x in range(4, alpha.width - 4):
            level = edge[x, y] / 255
            # Keep the source antialiasing and window opening untouched.
            if source[x, y] != 255 or level >= 0.972:
                continue
            if level < 0.59:
                shadow = 1 - smooth(0.51, 0.59, level)
                pixels[x, y] = (30, 22, 16, round(147 * shadow))
                continue
            dx = edge[x + 4, y] - edge[x - 4, y]
            dy = edge[x, y + 4] - edge[x, y - 4]
            direction = (-0.76 * dx - 0.65 * dy) / max(1, hypot(dx, dy))
            lit = smooth(-0.8, 0.82, direction)
            glint = smooth(0.60, 0.69, level) * (1 - smooth(0.73, 0.85, level))
            taper = smooth(0.59, 0.67, level) * (1 - smooth(0.84, 0.972, level))
            grain = 2.4 * sin(0.91 * x + 1.71 * y) + 1.6 * sin(0.12 * x - 0.19 * y)
            shine = lit * (0.68 + 0.32 * glint)
            rgb = tuple(round(base + light * shine + grain)
                        for base, light in zip((116, 78, 43), (113, 106, 88)))
            pixels[x, y] = (*rgb, round(188 * taper))
    return layer


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compose", action="store_true", help="Write the runtime surround PNG to stdout")
    options = parser.parse_args()
    image = Image.open(SOURCE).convert("RGBA")
    if image.size != (1440, 3312):
        raise ValueError("The lining uses the approved 1440×3312 surround coordinates")
    alpha = image.getchannel("A").crop(CROP)
    if options.compose:
        lining = Image.open(OUTPUT).convert("RGBA")
        if lining.size != alpha.size:
            raise ValueError("The lining output does not match the aperture crop")
        image.alpha_composite(lining, CROP[:2])
        image.save(sys.stdout.buffer, format="PNG")
    else:
        render(alpha).save(OUTPUT, optimize=True)
