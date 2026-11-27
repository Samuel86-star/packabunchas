"""Export 2× wide-berth and separated foreground assets from the approved route art."""

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
WIDE_SIZE = (358, 1068)
WINDOW_OFFSET = (57, 452)
WINDOW_SIZE = (256, 116)
GLASS = (25, 24, 232, 73)


def source(name):
    return Image.open(ROOT / (name + ".png")).convert("RGBA")


def save(image, name):
    clean = Image.new("RGBA", image.size)
    clean.alpha_composite(image)
    clean.save(ROOT / (name + ".png"), optimize=True)


def wide_berth():
    original = source("paint_rocket_fixed_body")
    # Replace the embedded center bezel with the shell's own lower ivory panel.
    patch_bounds = (70, 415, 263, 610)
    skin = original.crop((70, 618, 263, 800)).resize((193, 195), Image.Resampling.BICUBIC)
    soft_border = Image.new("L", skin.size)
    ImageDraw.Draw(soft_border).ellipse((4, 4, 188, 191), fill=255)
    original.paste(skin, patch_bounds[:2], soft_border.filter(ImageFilter.GaussianBlur(4)))
    shell = original.resize(WIDE_SIZE, Image.Resampling.LANCZOS)
    # The continuous observation window sits to the right of the fixed boarding hatch.
    frame = Image.new("RGBA", WINDOW_SIZE)
    bezel = ImageDraw.Draw(frame)
    bezel.rounded_rectangle((8, 12, 249, 92), radius=24, fill="#362e28aa")
    bezel.rounded_rectangle((8, 8, 249, 87), radius=23, fill="#806143", outline="#48372a", width=3)
    bezel.rounded_rectangle((13, 12, 244, 83), radius=20, fill="#526b60", outline="#b79a70", width=2)
    bezel.rounded_rectangle((20, 19, 237, 78), radius=16, fill="#2c3832", outline="#6c7b65", width=2)
    bezel.line((33, 15, 224, 15), fill="#b3ad86", width=2)
    bezel.line((32, 80, 226, 80), fill="#344d47", width=2)
    for x, y in ((24, 18), (234, 18), (24, 77), (234, 77)):
        bezel.ellipse((x - 3, y - 3, x + 3, y + 3), fill="#bc9563", outline="#554531")
    # Reuse the aged glass grain and faint amber reflection from the painted original.
    pane = Image.new("L", WINDOW_SIZE)
    ImageDraw.Draw(pane).rounded_rectangle(GLASS, radius=13, fill=255)
    pane = pane.filter(ImageFilter.GaussianBlur(0.75))
    glass = Image.new("RGBA", WINDOW_SIZE)
    texture = source("paint_rocket_porthole_glass").crop((27, 27, 105, 102))
    texture = texture.resize((GLASS[2] - GLASS[0] + 1, GLASS[3] - GLASS[1] + 1), Image.Resampling.LANCZOS)
    glass.paste(texture, GLASS[:2])
    glass.putalpha(ImageChops.multiply(pane, glass.getchannel("A")))
    frame.alpha_composite(glass)
    shell.alpha_composite(frame, WINDOW_OFFSET)
    save(shell, "berth_wide_ship")

    # Light leaks softly along one pane, with the glazing mask keeping the frame matte.
    glow = Image.new("RGBA", WINDOW_SIZE, "#ffc278")
    warm = Image.new("L", WINDOW_SIZE)
    ImageDraw.Draw(warm).rounded_rectangle((38, 31, 220, 69), radius=11, fill=203)
    glow.putalpha(ImageChops.multiply(warm.filter(ImageFilter.GaussianBlur(9)), pane))
    save(glow, "wide_window_warm")


def split_foreground():
    tile = source("scene_tile")
    bounds = (24, 1840, 402, 2210)
    sprite = tile.crop(bounds)
    mask = Image.new("L", sprite.size)
    silhouette = ImageDraw.Draw(mask)
    silhouette.polygon([(46, 307), (75, 245), (100, 156), (118, 105), (302, 89), (304, 97),
                        (294, 127), (278, 157), (266, 211), (245, 232), (216, 252),
                        (171, 275), (119, 298), (52, 325)], fill=255)
    # The small lantern is on the same overhang, including the hook and mounting bracket.
    silhouette.polygon([(236, 218), (271, 218), (276, 226), (271, 253), (261, 260),
                        (265, 279), (285, 295), (284, 309), (278, 336), (257, 348),
                        (234, 336), (228, 303), (231, 291), (245, 279), (245, 256), (235, 252)], fill=255)
    sprite.putalpha(mask.filter(ImageFilter.GaussianBlur(0.65)))
    # Keep the berth, waterline and floor in the original full tile. Only the old awning and
    # lantern silhouettes need a local stone backfill when the foreground is displaced.
    fill = tile.crop((24, 1098, 402, 1468))
    # Continue the same paver edge beneath the chimney without duplicating a vent.
    wall = fill.crop((245, 132, 324, 221)).resize((79, 120), Image.Resampling.BICUBIC)
    feather = Image.new("L", wall.size)
    ImageDraw.Draw(feather).rectangle((4, 4, 74, 115), fill=255)
    fill.paste(wall, (245, 20), feather.filter(ImageFilter.GaussianBlur(2.5)))
    filled_area = mask.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2.0))
    fill.putalpha(filled_area)
    save(sprite, "near_quay_awning")
    save(fill, "near_quay_backfill")


if __name__ == "__main__":
    wide_berth()
    split_foreground()
