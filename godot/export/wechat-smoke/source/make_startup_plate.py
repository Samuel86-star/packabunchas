"""Encode the captured copper plate and eleven warm percentage glyphs."""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

here = Path(__file__).resolve().parent
plate = Image.open(sys.argv[1]).convert("RGB").resize((480, 1104), Image.Resampling.LANCZOS)
atlas = Image.new("RGB", (480, 1128))
atlas.paste(plate, (0, 0))
font = ImageFont.truetype(str(here.parents[2] / "assets/star-journal.ttf"), 19)
draw = ImageDraw.Draw(atlas)
for index, glyph in enumerate("0123456789%"):
    left, top, right, bottom = font.getbbox(glyph)
    draw.text((20 * index + (20 - right + left) / 2 - left, 1104 + (24 - bottom + top) / 2 - top),
              glyph, font=font, fill="white")
output = here.parent / "host/startup.jpg"
atlas.save(output, quality=86, subsampling=0, optimize=True)
if output.stat().st_size > 120_000:
    raise SystemExit("Startup JPEG exceeds 120 KB")
