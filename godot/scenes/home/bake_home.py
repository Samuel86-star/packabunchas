#!/usr/bin/env python3
"""Bake approved HOME static color grading and plaque finishes.

No runtime viewport or screen copy is involved. Sources remain in godot/assets;
only reproducible runtime images under scenes/home/baked are written.
"""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image

PLAQUES = {
    "signal": ("star-letter.png", 0.72),
    "chart": ("star-chart.png", 0.72),
    "bridge": ("meteor-bridge.png", 1.0),
    "packing": ("cabin-packing.png", 1.0),
    "convoy": ("starport-convoy.png", 1.0),
}


def smoothstep(low, high, value):
    t = np.clip((value - low) / (high - low), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mix(a, b, amount):
    return a * (1.0 - amount) + b * amount


def area(point, center, extent):
    return 1.0 - smoothstep(0.15, 1.0, np.linalg.norm((point - center) / extent, axis=-1))


def bake_lobby(source):
    rgba = np.asarray(Image.open(source).convert("RGBA"), dtype=np.float32) / 255.0
    rgb = rgba[..., :3]
    height, width = rgb.shape[:2]
    yy, xx = np.meshgrid(np.arange(height, dtype=np.float32) + 0.5,
                         np.arange(width, dtype=np.float32) + 0.5, indexing="ij")
    point = np.stack((xx / 2.0, yy / 2.0 - 176.0), axis=-1)
    lightness = np.sum(rgb * np.array([0.2126, 0.7152, 0.0722], dtype=np.float32), axis=-1)
    blue = smoothstep(0.03, 0.30, rgb[..., 2] - rgb[..., 0])
    warm = smoothstep(0.06, 0.40, rgb[..., 0] - rgb[..., 2])
    foliage = smoothstep(0.08, 0.35, rgb[..., 1] - rgb[..., 2]) * (
        1.0 - smoothstep(0.015, 0.20, rgb[..., 0] - rgb[..., 1]))
    sky = blue * (1.0 - smoothstep(255.0, 424.0, point[..., 1]))
    stone = np.maximum(area(point, (356.0, 536.0), (432.0, 224.0)),
                       area(point, (319.0, 1270.0), (535.0, 214.0)))
    roof = np.maximum(area(point, (134.0, 313.0), (210.0, 116.0)),
                      area(point, (558.0, 278.0), (208.0, 151.0)))
    roof = np.maximum(roof, area(point, (187.0, 789.0), (274.0, 134.0)))
    roof = np.maximum(roof, area(point, (650.0, 886.0), (218.0, 124.0)))
    water = blue * smoothstep(582.0, 755.0, point[..., 1])
    harbor_light = area(point, (214.0, 965.0), (183.0, 139.0))
    harbor_light = np.maximum(harbor_light,
                              area(point, (592.0, 1035.0), (142.0, 113.0)) * 0.62)
    candle = warm * smoothstep(0.63, 0.92, lightness)
    preserve = np.clip(np.maximum(candle * 0.85, harbor_light * 0.57), 0.0, 1.0)
    light_reduction = (0.062 + 0.17 * sky + 0.10 * stone + 0.045 * roof
                       + 0.12 * foliage + 0.03 * water) * (1.0 - 0.88 * preserve)
    desaturation = (0.034 + 0.115 * sky + 0.10 * foliage + 0.045 * stone + 0.045 * water) * (
        1.0 - 0.75 * preserve)
    # PREMULT_ALPHA computes source_rgb + destination_rgb * (1 - source_alpha).
    # Encode the original grade exactly as factor/add without reading the screen.
    factor = (1.0 - desaturation) * (1.0 - light_reduction)
    additive = lightness[..., None] * desaturation[..., None] * (1.0 - light_reduction[..., None])
    additive = additive + np.array([-0.014, -0.004, 0.016], dtype=np.float32) * (
        (stone + sky * 0.30) * (1.0 - preserve))[..., None]
    result = np.concatenate((np.clip(additive, 0.0, 1.0), np.clip(1.0 - factor, 0.0, 1.0)[..., None]), axis=-1)
    return Image.fromarray(np.rint(result * 255.0).astype(np.uint8), "RGBA")


def sample(rgba, x, y):
    height, width = rgba.shape[:2]
    x0 = np.floor(x).astype(np.int32)
    y0 = np.floor(y).astype(np.int32)
    fx = (x - x0)[..., None]
    fy = (y - y0)[..., None]

    def fetch(ix, iy):
        valid = (ix >= 0) & (iy >= 0) & (ix < width) & (iy < height)
        value = rgba[np.clip(iy, 0, height - 1), np.clip(ix, 0, width - 1)]
        return value * valid[..., None]

    top = mix(fetch(x0, y0), fetch(x0 + 1, y0), fx)
    bottom = mix(fetch(x0, y0 + 1), fetch(x0 + 1, y0 + 1), fx)
    return mix(top, bottom, fy)


def bake_plaque(source, inset, amber):
    rgba = np.asarray(Image.open(source).convert("RGBA"), dtype=np.float32) / 255.0
    height, width = rgba.shape[:2]
    yy, xx = np.meshgrid(np.arange(height, dtype=np.float32),
                         np.arange(width, dtype=np.float32), indexing="ij")
    original = sample(rgba, xx, yy)
    rim = np.ones((height, width), dtype=np.float32)
    thin = np.ones_like(rim)
    face = np.ones_like(rim)
    for dx, dy in ((-1.0, 0.0), (1.0, 0.0), (0.0, -1.0), (0.0, 1.0)):
        rim = np.minimum(rim, sample(rgba, xx + dx * inset * 3.8, yy + dy * inset * 3.8)[..., 3])
        thin = np.minimum(thin, sample(rgba, xx + dx * inset * 7.2, yy + dy * inset * 7.2)[..., 3])
        face = np.minimum(face, sample(rgba, xx + dx * inset * 11.5, yy + dy * inset * 11.5)[..., 3])
    uv_y = (yy + 0.5) / height
    gradient = smoothstep(0.17, 0.85, uv_y)
    texture_value = np.sum(original[..., :3] * np.array([0.28, 0.61, 0.11], dtype=np.float32), axis=-1)

    def vertical(top, bottom):
        return mix(np.array(top, dtype=np.float32), np.array(bottom, dtype=np.float32), gradient[..., None])

    dark_brass = vertical((0.43, 0.32, 0.20), (0.24, 0.19, 0.14))
    face_brass = vertical((0.67, 0.54, 0.36), (0.46, 0.32, 0.20))
    face_brass += (texture_value - 0.55)[..., None] * 0.15
    inner_bevel = vertical((0.59, 0.46, 0.31), (0.79, 0.64, 0.44))
    porcelain = vertical((0.949, 0.863, 0.686), (0.789, 0.667, 0.47))
    amber_face = vertical((1.0, 0.807, 0.430), (0.87, 0.510, 0.187))
    field = mix(porcelain, amber_face, float(amber)) + (texture_value - 0.70)[..., None] * 0.33
    field = mix(field, field * 0.53, (1.0 - smoothstep(0.21, 0.48, texture_value))[..., None])
    face_brass = mix(face_brass, vertical((0.76, 0.48, 0.23), (0.45, 0.27, 0.13)), float(amber) * 0.6)
    metal = mix(dark_brass, face_brass, rim[..., None])
    metal = mix(metal, inner_bevel, thin[..., None])
    metal = mix(metal, field, face[..., None])
    anchor = ((1.0 - smoothstep(0.05, 0.26, uv_y)) * (1.0 - face))[..., None]
    metal = mix(metal, original[..., :3] * np.array([0.94, 0.89, 0.83], dtype=np.float32), anchor * 0.88)
    shadow = sample(rgba, xx - 1.5, yy - 6.0)[..., 3] * 0.25
    shadow += sample(rgba, xx - 5.5, yy - 10.0)[..., 3] * 0.13
    shadow += sample(rgba, xx + 2.5, yy - 10.0)[..., 3] * 0.13
    opacity = original[..., 3] + (1.0 - original[..., 3]) * shadow
    color = mix(np.array([0.14, 0.085, 0.048], dtype=np.float32), metal,
                (original[..., 3] / np.maximum(0.001, opacity))[..., None])
    result = np.concatenate((np.clip(color, 0.0, 1.0), np.clip(opacity, 0.0, 1.0)[..., None]), axis=-1)
    plaque = Image.fromarray(np.rint(result * 255.0).astype(np.uint8), "RGBA")
    mask = Image.fromarray(np.rint(np.clip(face, 0.0, 1.0) * 255.0).astype(np.uint8), "L")
    return plaque, mask


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--godot", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    godot = args.godot.resolve()
    output = godot / "scenes/home/baked"
    expected = {}

    def produce(name, image):
        target = output / name
        if args.check:
            if not target.is_file():
                raise RuntimeError(f"Missing baked image: {target}")
            expected[name] = hashlib.sha256(image.tobytes()).hexdigest()
            actual = Image.open(target).convert("RGBA" if image.mode == "RGBA" else "L")
            if actual.size != image.size or actual.tobytes() != image.tobytes():
                raise RuntimeError(f"Stale baked image: {target}; rerun bake_home.py")
        else:
            output.mkdir(parents=True, exist_ok=True)
            image.save(target, optimize=True)
            expected[name] = sha256(target)

    produce("lobby-grade-premult.png", bake_lobby(godot / "assets/dock.png"))
    sources = {"assets/dock.png": sha256(godot / "assets/dock.png")}
    for name, (filename, inset) in PLAQUES.items():
        source = godot / "assets" / filename
        sources["assets/" + filename] = sha256(source)
        for suffix, amber in (("", False), ("-amber", True)):
            if amber and name != "packing":
                continue
            plaque, mask = bake_plaque(source, inset, amber)
            produce(name + suffix + ".png", plaque)
            if not amber:
                produce(name + "-face.png", mask)
    manifest_path = output / "manifest.json"
    manifest = {
        "generator": "godot/scenes/home/bake_home.py",
        "sources": sources,
        "images": expected if not args.check else {name: sha256(output / name) for name in expected},
    }
    encoded = (json.dumps(manifest, indent=2, sort_keys=True) + "\n").encode()
    if args.check:
        if not manifest_path.is_file() or manifest_path.read_bytes() != encoded:
            raise RuntimeError("Stale baked manifest; rerun bake_home.py")
    else:
        manifest_path.write_bytes(encoded)
    print(f"HOME bake {'checked' if args.check else 'generated'}: {len(expected)} images")


if __name__ == "__main__":
    main()
