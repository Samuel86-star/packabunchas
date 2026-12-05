#!/usr/bin/env python3
"""Export the generated desk, registered brass lamp, wick, and reflected light."""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

SOURCE = Path(__file__).resolve().parent
OUT = SOURCE.parent
ROOT = OUT.parents[2]
SIZE = (1440, 3116)
CORE = (0, 278, 1440, 2838)
LAMP_SIZE = (240, 154)
SOCKET = (.283, .869)
FONT = ROOT / "art/fonts/star-chart-puzzle/journal.ttf"
RESAMPLE = Image.Resampling.LANCZOS


def info(path):
    entry = {"file": str(path.relative_to(ROOT)), "bytes": path.stat().st_size,
             "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    if path.suffix == ".png":
        with Image.open(path) as image:
            entry["pixelSize"] = list(image.size)
    return entry


def copper():
    body = Image.open(SOURCE/"lamp-brass.png").convert("RGBA")
    alpha=body.getchannel("A").point(lambda a: 0 if a<24 else a)
    body.putalpha(alpha)
    return body.crop(alpha.getbbox()).resize(LAMP_SIZE,RESAMPLE)


def wick():
    # The oval follows the plate opening of the generated housing; the
    # separable small emitter leaves the dark mouth and its bevel intact.
    w,h=LAMP_SIZE
    y,x=np.mgrid[0:h,0:w]
    x,y=x/w-SOCKET[0],y/h-SOCKET[1]
    t=(x/.258)**2+((y-.072*x)/.086)**2
    bounced=.96*np.maximum(1-t,0)**1.15
    bulb=np.maximum(1-(x/.10)**2-((y+.020)/.067)**2,0)**1.15
    a=np.clip(bounced+.85*bulb,0,1)
    rgba=np.dstack((np.full_like(x,255),181+68*bulb,62+146*bulb,255*a))
    return Image.fromarray(rgba.round().astype("uint8"))


def reflected_light():
    w,h=388,278
    y,x=np.mgrid[0:h,0:w]
    sx,sy=271,72
    dx,dy=x-sx,y-sy
    down = dy*.92 - dx*.39
    across = dx*.92 + dy*.39
    surround=np.maximum(0,1-(dx/130)**2-(dy/117)**2)**2.4
    cone=np.exp(-((across/(35+np.maximum(down,0)*.55))**2)
                -(np.maximum(down,0)/114)**1.5)*np.clip(1+down/27,0,1)
    fade=np.clip((w-1-x)/45,0,1)*np.clip(x/54,0,1)*np.clip(y/52,0,1)*np.clip((h-1-y)/75,0,1)
    a=np.clip((.41*cone+.35*surround)*fade,0,.58)
    rgba=np.dstack((255-.13*abs(dy),171-.18*abs(dy),65+8*surround,255*a))
    return Image.fromarray(rgba.round().astype("uint8"))


def crop_guide(desk):
    sheet = ImageOps.expand(desk.resize((720,1558), RESAMPLE), (30,78,30,36), "#141e21")
    draw = ImageDraw.Draw(sheet)
    small = ImageFont.truetype(str(FONT), 16)
    large = ImageFont.truetype(str(FONT), 25)
    draw.text((30,11),"OBSERVATORY DESK  /  2× CROP GUIDE",fill="#f3e5c8",font=large)
    draw.text((30,49),"Full plate  1440 × 3116   |   Logical core  720 × 1280",fill="#b7c4bd",font=small)
    for y,label in [(278,"y = 278  /  9:16 CORE TOP"),(2838,"y = 2838  /  9:16 CORE BOTTOM")]:
        y = 78 + y // 2
        draw.line((30,y,750,y),fill="#d9ba80",width=2)
        draw.rectangle((42,y+6,356,y+33),fill="#15272a")
        draw.text((52,y+8),label,fill="#f4dfb3",font=small)
    draw.rectangle((30,78,749,1635),outline="#71958f",width=1)
    draw.text((30,1642),"320 × 568  preserves braced header   /   390 × 844  full plate",fill="#cad0c8",font=small)
    return sheet


def main():
    master = OUT/"observatory_desk_clean@2x.png"
    source = SOURCE/"desk-ambient.png"
    desk = ImageOps.fit(Image.open(source).convert("RGB"),SIZE,RESAMPLE)
    desk.save(master,optimize=True)
    guide=OUT/"crop-guide.png"
    crop_guide(desk).save(guide,optimize=True)
    body=OUT/"lamp_body@2x.png"
    light=OUT/"desk_lamp_glow@2x.png"
    emitter=OUT/"lamp_wick@2x.png"
    for path,image in ((body,copper()),(light,reflected_light()),(emitter,wick())):
        image.save(path,optimize=True)
    # Preserve the original generation-time visual references. They are not
    # pixel inputs to this offline builder and must not be re-signed as current.
    direction_path=SOURCE/"visual-direction.json"
    direction=json.loads(direction_path.read_text())
    placements={
        "320x568":{"visibleWidthLogical":69,"topLogical":1,"rightInsetLogical":8,"capsuleClearanceLogical":7},
        "390x844":{"visibleWidthLogical":92,"topLogical":5,"rightInsetLogical":9,"capsuleClearanceLogical":7},
    }
    result={
        "kind":"star-chart-godot-2x-braced-desk-and-registered-lamp",
        "pixelRatio":2,
        "master":info(master), "masterSource":info(source), "lampSource":info(SOURCE/"lamp-brass.png"),
        "sourceRecipe":info(Path(__file__).resolve()),"prompt":info(SOURCE/"prompts.md"),
        "visualDirectionRecord":info(direction_path),
        "historicalStyleReferences":direction["references"],"cropGuide":info(guide),
        "coreLTRB2x":list(CORE),"coreLogicalXYWH":[0,139,720,1280],"extensionHeights2x":[278,278],
        "viewportCrop":{
            "320x568":{"nominalCoreLTRB":[0,280,1440,2836],"headerSourceYOffsetPx":0,
                       "transitionRowsAt2x":[156,392],"bodySourceYOffsetPx":280,
                       "strategy":"Horizontal scale remains uniform. Pin the top brace, then smoothly rejoin the core over bare boards."},
            "390x844":{"strategy":"uniform-cover-center","sourceLTRB":[.07109,0,1439.92891,3116]},
        },
        "lamp": {
            "body":info(body),"wick":info(emitter),"woodLight":info(light),
            "bodyAndWickTexelSize":list(LAMP_SIZE),"socketNormalized":list(SOCKET),"woodLightSocketPx":[271,72],
            "drawOrder":["woodLight","body","wick"],"alphaParked":.85,"cycleOpacityRange":[.76,.94],
            "placementLogical":placements,
            "capsuleHostRule":"Shift the fixture left of the native host rectangle by the declared clearance. Mask reflected light in native capsule rect.",
        },
    }
    manifest=OUT/"manifest.json"
    manifest.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n")
    tracked = [master, guide, body, light, emitter, source, SOURCE/"lamp-brass.png",
               Path(__file__).resolve(), SOURCE/"prompts.md", direction_path,manifest]
    (OUT/"SHA256SUMS").write_text("".join(f"{info(path)['sha256']}  {path.relative_to(OUT)}\n" for path in tracked))


if __name__=="__main__":
    main()
