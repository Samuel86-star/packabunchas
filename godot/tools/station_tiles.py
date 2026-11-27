"""Compose original blank route artwork at its native pixel extent."""
from sys import argv, stdout

from PIL import Image


def clamp(value):
    return max(0, min(1, value))


station, path, *layers = argv[1:]
tile = Image.open(path).convert("RGB")
if station == "bridge":
    # Approved no-cable ore terrace is an original authored scene layer.
    tile.paste(Image.open(layers[0]).convert("RGB"), (579, 198))
elif station == "convoy":
    # Perimeter review color treatment: water only at left, paved lane only.
    # This is the starport proof's source grade, applied at export once.
    weights = [
        (clamp((52 - x) / 15), clamp((x - 256) / 36) * clamp((566 - x) / 37))
        for x in range(tile.width)
    ]
    pixels = tile.load()
    for x, (water, stone) in enumerate(weights):
        if not water and not stone:
            continue
        for y in range(tile.height):
            red, green, blue = pixels[x, y]
            water_lift = water * clamp((blue - red + 3) / 36)
            stone_lift = stone * (1 - 0.45 * clamp((red - 141) / 80))
            pixels[x, y] = tuple(min(255, round(value)) for value in (
                red - 3 * water_lift + 8 * stone_lift,
                green + 11 * water_lift + 12 * stone_lift,
                blue + 25 * water_lift + 6 * stone_lift,
            ))
else:
    raise ValueError(station)
tile.save(stdout.buffer, format="PNG")
