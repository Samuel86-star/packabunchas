"""Lift the baked settings glyph, matching the host's existing static export."""
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFilter

source, destination = map(Path, sys.argv[1:])
foreground = Image.open(source).convert('RGBA')
patch = foreground.crop((8, 112, 113, 143)).resize((105, 102), Image.Resampling.BICUBIC)
mask = Image.new('L', patch.size)
ImageDraw.Draw(mask).rounded_rectangle((4, 4, 100, 97), radius=16, fill=255)
foreground.paste(patch, (13, 17), mask.filter(ImageFilter.GaussianBlur(3)))
foreground.save(destination, optimize=True)
