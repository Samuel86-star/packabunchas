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
BOARD = ROOT / "art/source/starport-convoy/approved-board.png"
YARD_SIZE = (1440, 3116)
EDGE_ATLAS = SOURCES / "yard-quay-edge.png"
NIGHT_ATLAS = SOURCES / "yard-night-details.png"
# Each crop is at native scale. Destinations use the full 1440×3116 painting.
NIGHT_PATCHES = [
    ("upper_quay", (0, 0, 540, 510), (0, 0)),
    ("loading_marks", (544, 0, 734, 191), (1220, 217)),
    ("ground_lantern", (544, 196, 824, 400), (45, 2405)),
    ("shelter_window", (760, 0, 850, 180), (1350, 2762)),
]
# Sources are native 1536x1024 paintings; crop at 1:1, never upscale.
# (file, source crop x, destination y, vertical seam center, left retouch width)
YARD_SECTIONS = [
    ("yard-north.png", 0, 0, 0, 552),
    ("yard-signal.png", 0, 780, 992, 336),
    ("yard-platform.png", 0, 1520, 1690, 320),
    ("yard-departure.png", 0, 2092, 2320, 328),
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
        json.dumps({"status": "生产切件", "assets": assets, **details}, ensure_ascii=False, indent=2) + "\n"
    )


def export_oops_faces(assets):
    source = "art/ui/starport-convoy/sources/oops-faces.png"
    atlas = Image.open(ROOT / source).convert("RGBA")
    for i, (cart, at) in enumerate([("mint", (30, 20)), ("coral", (49, 42)), ("nebula", (73, 22))]):
        base = Image.open(UI / f"convoy_cart_{cart}@2x.png").convert("RGBA")
        face = atlas.crop((256*i, 0, 256*(i+1), 160)).resize((64, 40), RESAMPLE)
        silhouette = base.getchannel("A")
        base.alpha_composite(face, at)
        base.putalpha(silhouette)
        save(base, UI, f"convoy_cart_{cart}_oops", assets, source)


def assemble_yard():
    width, height = YARD_SIZE
    painting = np.zeros((height, width, 3), dtype=np.float32)
    sources = []
    filled = 0
    edge_atlas = Image.open(EDGE_ATLAS).convert("RGB")
    if edge_atlas.size != (sum(section[-1] for section in YARD_SECTIONS), 1024):
        raise ValueError("Quay retouch strips must match the native section dimensions")
    strip_x = 0
    for filename, left, top, seam, strip_width in YARD_SECTIONS:
        path = SOURCES / filename
        source = Image.open(path).convert("RGB")
        if source.width < width or left < 0 or source.width < left + width:
            raise ValueError(f"{filename} cannot fill {width} native pixels from x={left}: {source.size}")
        end = min(height, top + source.height)
        if top > filled or end <= filled:
            raise ValueError(f"{filename} does not extend the continuous yard: {top}..{end} after {filled}")
        tile = np.asarray(source.crop((left, 0, left + width, end - top)), dtype=np.float32)
        strip = edge_atlas.crop((strip_x, 0, strip_x + strip_width, end - top))
        weight = np.clip((strip_width - 1 - np.arange(strip_width)) / 24, 0, 1)[None, :, None]
        tile[:, :strip_width] += (np.asarray(strip) - tile[:, :strip_width]) * weight
        strip_x += strip_width
        overlap = filled - top
        if overlap > 0:
            # Keep native detail outside a 24px transition. Broad overlap blending
            # would double stone joints and blur the 2x artwork.
            blend = np.clip((np.arange(overlap, dtype=np.float32) + top - seam + 12) / 24, 0, 1)
            blend = (blend * blend * (3 - 2 * blend))[:, None, None]
            painting[top:filled] = painting[top:filled] * (1 - blend) + tile[:overlap] * blend
        painting[filled:end] = tile[overlap:]
        sources.append({"file": path.relative_to(ROOT).as_posix(), "dimensions": list(source.size),
                        "sha256": sha256(path.read_bytes()).hexdigest(), "sourceCropX": left,
                        "destinationY": top, "overlapPx": overlap, "scale": 1,
                        "seamCenterY": seam, "blendWidthPx": 24 if overlap else 0,
                        "edgeAtlasX": strip_x - strip_width, "edgeWidth": strip_width})
        filled = end
    if filled != height:
        raise ValueError(f"Only {filled} of {height} rows are covered")
    # Cool the shadowed perimeter, retaining the painted joints in the open yard.
    yy, xx = np.ogrid[-1:1:complex(height), -1:1:complex(width)]
    shade = np.clip(.45 * xx**2 + .58 * yy**2, 0, 1)[:, :, None]
    painting *= .97 - shade * np.array([.16, .115, .085], dtype=np.float32)
    yard = Image.fromarray(np.rint(painting).astype("uint8"))
    detail = Image.open(NIGHT_ATLAS).convert("RGBA")
    for _, crop, position in NIGHT_PATCHES:
        panel = detail.crop(crop)
        yard.paste(panel, position, panel.getchannel("A"))
    return yard, sources


def main():
    scene, props = [], []
    yard, sources = assemble_yard()
    save(yard, BACK, "convoy_yard_workshop", scene, "暮夜码头分段原画与四处边景修绘，原像素合成")
    # The painted lamp already lights the stone. Limit animated light to its wick
    # and the glass behind the shelter's mullions.
    lamp = Image.new("RGBA", yard.size, (217, 173, 106, 0))
    lamp_alpha = Image.new("L", yard.size)
    for box, peak in [((120, 2500, 142, 2523), 16), ((1382, 2790, 1440, 2916), 8)]:
        light = np.asarray(yard.crop(box), dtype=np.float32)
        warmth = np.clip((light[:, :, 0] - light[:, :, 2] - 22) / 68, 0, 1)
        lamp_alpha.paste(Image.fromarray(np.rint(warmth * peak).astype("uint8")), box[:2])
    lamp.putalpha(lamp_alpha)
    save(lamp, BACK, "convoy_lantern_glow", scene, "地灯灯芯与站棚窗格微光，沿原画玻璃取形")
    # Leave 12 source pixels of shore clearance for the native ±2.2px drift.
    corner_image = yard.crop((0, 0, 552, 420))
    corner = np.asarray(corner_image, dtype=np.float32)
    red, green, blue = np.moveaxis(corner, 2, 0)
    wet = (green - red > 3) & (blue - red > 3)
    interior = Image.fromarray(wet.astype("uint8") * 255).filter(ImageFilter.MinFilter(25))
    average = np.asarray(corner_image.getchannel("G").filter(ImageFilter.GaussianBlur(7)))
    ripples = np.clip((green - average) * 2, 0, 15)
    corner_alpha = (np.asarray(interior) / 255 * ripples).astype("uint8")
    water = Image.new("RGBA", yard.size, (119, 181, 177, 0))
    alpha = Image.new("L", yard.size)
    alpha.paste(Image.fromarray(corner_alpha), (0, 0))
    water.putalpha(alpha)
    save(water, BACK, "convoy_water_shimmer", scene, "左上弧岸内的碎水纹，为水平漂移预留石沿净空")
    manifest(BACK, scene, nativeSources=sources,
             edgeAtlas={"file": EDGE_ATLAS.relative_to(ROOT).as_posix(),
                        "sha256": sha256(EDGE_ATLAS.read_bytes()).hexdigest()},
             nightAtlas={"file": NIGHT_ATLAS.relative_to(ROOT).as_posix(),
                         "sha256": sha256(NIGHT_ATLAS.read_bytes()).hexdigest(),
                         "patches": [{"id": name, "crop": crop, "at": at} for name, crop, at in NIGHT_PATCHES]},
             reference="assets/art/journal-source/starport-convoy/interaction-redesign/dispatch-quay.png",
             coreFrame={"x": 0, "y": 278, "width": 1440, "height": 2560},
             extension={"top": 278, "bottom": 278},
             provenance="四张原生1536×1024分段重绘；原像素裁切，24px接缝混合；无上采样")

    atlas = clean_alpha(Image.open(SOURCES / "props.png").convert("RGBA"))
    for name, crop, anchor in CUTS:
        cut = atlas.crop(crop)
        size = 256 if name == "dispatch_seal" else 160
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
        id = "convoy_" + name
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
    export_oops_faces(props)
    manifest(UI, props)


if __name__ == "__main__":
    main()
