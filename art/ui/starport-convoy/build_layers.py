"""Export isolated Godot layers from the station paintings and approved material."""
from hashlib import sha256
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


ROOT = Path(__file__).resolve().parents[3]
UI = ROOT / "art/ui/starport-convoy"
BACK = ROOT / "art/backgrounds/starport-convoy"
SOURCES = UI / "sources"
RESAMPLE = Image.Resampling.LANCZOS
BOARD = ROOT / "docs/game-design/gameplay/starport-convoy/ui-art/board.png"
YARD_SIZE = (1440, 3116)
# Integer offsets are measured from the raw paintings for the continuous quay.
# Each seam uses the overlapped pixels at their original sampling density.
YARD_SECTIONS = [
    ("yard-north.png", 65, 0, 1232, 1289),
    ("yard-signal.png", 50, 720, 1238, 1283),
    ("yard-platform.png", 76, 1440, 1252, 1295),
    ("yard-departure.png", 71, 2320, 1241, 1281),
]
CUTS = [
    ("cart_mint", (13, 69, 313, 412), (165, 404)),
    ("cart_coral", (320, 135, 619, 412), (470, 404)),
    ("cart_nebula", (622, 72, 923, 412), (779, 404)),
    ("crate", (949, 113, 1234, 397), (1087, 368)),
    ("cart_mint_happy", (13, 448, 313, 797), (165, 788)),
    ("cart_coral_happy", (319, 517, 620, 797), (470, 788)),
    ("cart_nebula_happy", (622, 451, 923, 797), (779, 788)),
    ("exit_gate", (921, 436, 1245, 795), None),
    ("signal_post", (70, 816, 250, 1209), None),
    ("tool_rail", (302, 868, 622, 1193), None),
    ("tool_erase", (637, 894, 904, 1150), None),
    ("dispatch_seal", (921, 842, 1242, 1180), None),
]


def clean_alpha(image):
    r, g, b, alpha = image.split()
    # Drop stray subpixel matte residue while preserving the painterly edge.
    alpha = alpha.point(lambda value: 0 if value < 14 else min(255, round((value - 14) * 255 / 241)))
    return Image.merge("RGBA", (r, g, b, alpha))


def save(image, directory, name, assets, source):
    path = directory / (name + "@2x.png")
    image.save(path, optimize=True)
    assets.append({"id": name, "file": path.relative_to(ROOT).as_posix(),
                   "dimensions": list(image.size), "sha256": sha256(path.read_bytes()).hexdigest(),
                   "source": source})


def manifest(directory, assets, **details):
    (directory / "manifest.json").write_text(
        json.dumps({"status": "待主美复核", "assets": assets, **details}, ensure_ascii=False, indent=2) + "\n"
    )


def register_yard_section(source, left, rows, rail_left, rail_right):
    target_left, target_right, margin = 1170, 1210, 23
    target_start, target_end = target_left - margin, target_right + margin
    width = YARD_SIZE[0]
    tile = np.asarray(source.crop((left, 0, left + width, rows)), dtype=np.float32).copy()
    # Pick up the right side from the registered rail, across quiet stone.
    # The track's inset crop is at least as wide as the destination.
    blend_start = 930
    offset = rail_left - target_left
    matched_stone = np.asarray(source.crop((blend_start + offset, 0, rail_left - margin, rows)),
                               dtype=np.float32)
    blend = np.clip(np.arange(target_start - blend_start, dtype=np.float32) / 135, 0, 1)
    blend = (blend * blend * (3 - 2 * blend))[None, :, None]
    tile[:, blend_start:target_start] = tile[:, blend_start:target_start] * (1 - blend) + matched_stone * blend
    rail = source.crop((rail_left - margin, 0, rail_right + margin, rows))
    if rail.width < target_end - target_start:
        raise ValueError("Rail registration would upscale the source")
    tile[:, target_start:target_end] = np.asarray(rail.resize((target_end - target_start, rows), RESAMPLE))
    edge = rail_right + margin
    tile[:, target_end:] = np.asarray(source.crop((edge, 0, edge + width - target_end, rows)))
    return tile


def assemble_yard():
    width, height = YARD_SIZE
    painting = np.zeros((height, width, 3), dtype=np.float32)
    sources = []
    filled = 0
    for filename, left, top, rail_left, rail_right in YARD_SECTIONS:
        path = SOURCES / filename
        source = Image.open(path).convert("RGB")
        if source.width < width or left < 0 or source.width < left + width:
            raise ValueError(f"{filename} cannot fill {width} native pixels from x={left}: {source.size}")
        end = min(height, top + source.height)
        if top > filled or end <= filled:
            raise ValueError(f"{filename} does not extend the continuous yard: {top}..{end} after {filled}")
        tile = register_yard_section(source, left, end - top, rail_left, rail_right)
        overlap = filled - top
        if overlap > 0:
            blend = np.linspace(0.0, 1.0, overlap, dtype=np.float32)
            blend = (blend * blend * (3 - 2 * blend))[:, None, None]
            painting[top:filled] = painting[top:filled] * (1 - blend) + tile[:overlap] * blend
        painting[filled:end] = tile[overlap:]
        sources.append({"file": path.relative_to(ROOT).as_posix(), "dimensions": list(source.size),
                        "sha256": sha256(path.read_bytes()).hexdigest(), "sourceCropX": left,
                        "destinationY": top, "overlapPx": overlap, "scale": 1,
                        "sourceRailCenters": [rail_left, rail_right], "destinationRailCenters": [1170, 1210]})
        filled = end
    if filled != height:
        raise ValueError(f"Only {filled} of {height} rows are covered")
    return Image.fromarray(np.rint(painting).astype("uint8")), sources


def main():
    scene, props = [], []
    yard, sources = assemble_yard()
    save(yard, BACK, "convoy_yard_workshop", scene, "原生宽幅分段原画，按像素裁切并在纵向接缝混合")
    pixels = np.asarray(yard, dtype=np.float32) / 255
    height, width = pixels.shape[:2]
    y, x = np.ogrid[:height, :width]
    x, y = x / width, y / height
    red, green, blue = np.moveaxis(pixels, 2, 0)
    warm = np.clip((red - blue) * 1.8, 0, 1) * np.clip((red - 0.42) * 1.6, 0, 1)
    lamps = np.zeros((height, width), dtype=np.float32)
    for cx, cy, sx, sy in [(.94,.175,.07,.038),(.95,.352,.07,.034),(.94,.655,.07,.032),(.23,.981,.06,.026)]:
        lamps += np.exp(-(((x-cx)/sx)**2 + ((y-cy)/sy)**2)*2.1)*32
    lamp_alpha = np.clip(lamps * (0.45 + warm * 0.55), 0, 52).astype("uint8")
    lamp = Image.new("RGBA", yard.size, (248, 159, 64, 0))
    lamp.putalpha(Image.fromarray(lamp_alpha))
    save(lamp, BACK, "convoy_lantern_glow", scene, "暖光区域遮罩与原画色度")
    # Broad teal ripples only. Thresholding warm pixels here turns highlights
    # into isolated orange specks when the finished plate is sampled in game.
    wave = np.clip((blue - red) * 2.5, 0, 1)
    exposure = np.clip((green - .16) * 4, 0, 1)
    edge = np.clip((.155 - x) / .06, 0, 1)
    water_alpha = np.clip(wave * exposure * edge * 15, 0, 15).astype("uint8")
    water = Image.new("RGBA", yard.size, (119, 181, 177, 0))
    water.putalpha(Image.fromarray(water_alpha).filter(ImageFilter.GaussianBlur(3)))
    save(water, BACK, "convoy_water_shimmer", scene, "左岸青蓝水面光罩")
    manifest(BACK, scene, nativeSources=sources)

    atlas = clean_alpha(Image.open(SOURCES / "props.png").convert("RGBA"))
    for name, crop, anchor in CUTS:
        cut = atlas.crop(crop)
        is_tool = name.startswith("tool_")
        size = 96 if is_tool else (256 if name == "dispatch_seal" else 160)
        if name.startswith("cart_"):
            # Shared axle and plate registration keeps every expression in place.
            stage = Image.new("RGBA", (352, 352))
            x0, y0, _, _ = crop
            ax, ay = anchor
            stage.alpha_composite(cut, (176 - ax + x0, 337 - ay + y0))
            cut = stage.resize((size, size), RESAMPLE)
        else:
            cut.thumbnail((size - 4, size - 4), RESAMPLE)
            stage = Image.new("RGBA", (size, size))
            stage.alpha_composite(cut, ((size-cut.width)//2, (size-cut.height)//2))
            cut = stage
        id = name if is_tool else "convoy_" + name
        save(cut, UI, id, props, "art/ui/starport-convoy/sources/props.png")
    viaduct = clean_alpha(Image.open(SOURCES / "viaduct.png").convert("RGBA"))
    save(viaduct.crop((0,230,2172,569)).resize((1440,224),RESAMPLE), UI,
         "convoy_dispatch_track", props, "art/ui/starport-convoy/sources/viaduct.png")

    # Only the unmarked teal pigment is sampled from the web master.
    sample = Image.open(BOARD).convert("RGB").crop((277, 396, 359, 480))
    grain = np.asarray(sample.resize((704,704), RESAMPLE), dtype=np.float32)
    grain -= grain.mean(axis=(0,1), keepdims=True)
    yy, xx = np.mgrid[-1:1:704j, -1:1:704j]
    vignette = (xx*xx+yy*yy)[:,:,None]*-3.0
    stone = Image.fromarray(np.clip(grain * .46 + [31,73,68] + vignette, 0, 255).astype("uint8"))
    save(stone, UI, "convoy_board_stone", props, BOARD.relative_to(ROOT).as_posix())
    blank = ROOT / "art/ui/star-chart-puzzle/goal_paper_card@2x.png"
    # Shared undecorated paper takes separate convoy receipt heights at runtime.
    save(Image.open(blank).convert("RGBA").crop((1, 0, 699, 120)), UI,
         "convoy_receipt_paper", props, blank.relative_to(ROOT).as_posix())
    manifest(UI, props)


if __name__ == "__main__":
    main()
