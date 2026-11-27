"""Normalize the painted bridge layers and export independently composited light."""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[4]
BACKGROUND = ROOT / "art/backgrounds/bridge-workshop"
UI = ROOT / "art/ui/bridge-workshop"
manifest = []


def export(folder, name, image, source):
    target = folder / (name + "@2x.png")
    image.save(target, optimize=True)
    manifest.append({
        "id": name,
        "file": target.relative_to(ROOT).as_posix(),
        "target_path": target.relative_to(ROOT).as_posix(),
        "raw_path": source.relative_to(ROOT).as_posix(),
        "dimensions": list(image.size),
        "format": "png",
        "transparent": image.mode == "RGBA",
        "alpha_strategy": "opaque" if image.mode == "RGB" else "native alpha",
        "sha256": hashlib.sha256(target.read_bytes()).hexdigest(),
        "promptFile": source.with_name(source.stem.replace("generation", "prompt") + ".txt").relative_to(ROOT).as_posix()
        if "controls-generation" in source.name else (source.parent / "prompt.txt").relative_to(ROOT).as_posix(),
    })


def cut(image, area, size):
    piece = image.crop(area)
    bbox = piece.getchannel("A").point(lambda a: 255 if a > 64 else 0).getbbox()
    if bbox is None:
        raise ValueError("Empty painted sprite")
    left, top, right, bottom = bbox
    piece = piece.crop((max(0,left-2),max(0,top-2),right+2,bottom+2))
    piece.thumbnail((size[0]-4,size[1]-4),Image.Resampling.LANCZOS)
    output = Image.new("RGBA",size)
    output.alpha_composite(piece,((size[0]-piece.width)//2,(size[1]-piece.height)//2))
    return output


canyon = BACKGROUND / "source/canyon-generation.png"
master = ImageOps.fit(Image.open(canyon).convert("RGB"),(1440,3116),Image.Resampling.LANCZOS)
export(BACKGROUND,"bridge_canyon_workshop",master,canyon)
x, y = np.meshgrid(np.linspace(0,1,720),np.linspace(0,1,1558))
lamps = np.zeros_like(x)
for px in (0.066,0.935):
    for py in (0.520,0.647):
        d = ((x-px)/0.045)**2 + ((y-py)/0.029)**2
        lamps += np.exp(-2.6*d)*0.67 + np.exp(-10.0*d)*0.16
lamps = np.clip(lamps,0.0,0.8)
glow = Image.new("RGBA",(720,1558),(237,162,74,0))
glow.putalpha(Image.fromarray((lamps*255).astype(np.uint8)))
export(BACKGROUND,"bridge_lantern_glow",glow.resize(master.size,Image.Resampling.BICUBIC),canyon)
streams = np.zeros_like(x)
for px,py in ((0.265,0.29),(0.737,0.259),(0.261,0.655),(0.737,0.655)):
    r = ((x-px)/0.045)**2 + ((y-py)/0.083)**2
    ripples = (0.5 + 0.5*np.sin(y*1650 + x*53 + np.sin(y*413)*1.4))**7
    streams += np.exp(-1.9*r) * ripples * (0.53+0.47*np.sin(x*133+y*179)**2) * 0.36
water = Image.new("RGBA",glow.size,(208,161,97,0))
water.putalpha(Image.fromarray((np.clip(streams,0,.56)*255).astype(np.uint8)))
export(BACKGROUND,"canal_water_shimmer",water.resize(master.size,Image.Resampling.BICUBIC),canyon)

props = UI / "source/props-generation.png"
painted = Image.open(props).convert("RGBA")
for name,bounds,size in (
        ("bridge_truck_iso",(0,0,627,627),(256,216)),
        ("bridge_skiff_iso",(627,0,1254,627),(256,216)),
        ("bridge_pass_seal",(0,627,627,1254),(256,256)),
        ("bridge_emblem",(627,627,1254,1254),(128,128)),
):
    export(UI,name,cut(painted,bounds,size),props)
controls = UI / "source/controls-generation.png"
atlas = Image.open(controls).convert("RGBA")
for name,bounds,size in (
    ("straighten_enamel_idle",(0,115,627,383),(176,72)),
    ("straighten_enamel_pressed",(627,115,1254,383),(176,72)),
    ("observation_thumb",(627,490,1254,844),(64,64)),
    ("feedback_paper",(0,993,627,1148),(600,120)),
):
    export(UI,name,cut(atlas,bounds,size),controls)
# Compact play mark drawn at four samples per physical pixel. Its highlight
# follows the left bevel and uses the same ivory/bronze range as the tool glyphs.
samples = 4
side = 60
triangle = Image.new("RGBA", (side*samples,side*samples))
def polygon(points):
    return [(round(x*samples),round(y*samples)) for x,y in points]
draw = ImageDraw.Draw(triangle)
silhouette = [(12,6),(16,7),(49,27),(51,30),(49,33),(16,53),(12,54),(9,50),(9,10)]
draw.polygon(polygon(silhouette), fill="#75452b")
bevel = [(12,8),(16,9),(47,28),(49,30),(47,32),(16,51),(12,51),(11,49),(11,11)]
draw.polygon(polygon(bevel), fill="#ba814b")
face = [(14,10),(17,11),(46,29),(47,30),(15,49),(13,48),(13,12)]
mask = Image.new("L",triangle.size)
ImageDraw.Draw(mask).polygon(polygon(face),fill=255)
wash = Image.new("RGBA",triangle.size)
paint = ImageDraw.Draw(wash)
for row in range(triangle.height):
    progress = row/(triangle.height-1)
    color = tuple(round(start*(1-progress)+end*progress) for start,end in
                  zip((246,222,171),(219,165,98)))
    paint.line((0,row,triangle.width,row),fill=color+(255,))
triangle.paste(wash,(0,0),mask)
draw.line(polygon([(13.8,46),(13.8,11.6),(16.7,11.7),(45.3,29.1)]),fill="#fbebc6",width=round(1.2*samples))
export(UI,"trial_triangle",triangle.resize((side,side),Image.Resampling.LANCZOS),Path(__file__).resolve())
manifest[-1].pop("promptFile",None)
manifest[-1]["production"] = "Hand-drawn ivory-gold triangle, bronze bevel and directional wash"
# Resizable antique-brass rail uses a vertically lit cross section.
rail = Image.new("RGBA",(308,16))
draw = ImageDraw.Draw(rail)
for y,shade in enumerate(["#4e3622","#745337","#9e754a","#c49861","#e1bd84","#f0cd99",
                 "#dbb278","#c3985d","#aa7e4b","#87613c","#6a4d34","#503825"]):
    draw.line((5,y+2,302,y+2),fill=shade,width=1)
rail = rail.filter(ImageFilter.GaussianBlur(0.45))
export(UI,"observation_rail",rail,controls)
for folder in (BACKGROUND,UI):
    key = folder.relative_to(ROOT).as_posix() + "/"
    rows = [row for row in manifest if row["file"].startswith(key)]
    (folder / "manifest.json").write_text(json.dumps({
        "styleAnchor": "art/concepts/bridge-workshop/board/style-anchor-concept.png",
        "production": "ImageGen painted sources with deterministic layer and cutout exports",
        "assets": rows,
    },ensure_ascii=False,indent=2)+"\n")
    (folder / "SHA256SUMS").write_text("".join(f"{r['sha256']}  {Path(r['file']).name}\n" for r in rows))
