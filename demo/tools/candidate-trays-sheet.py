"""Build the four-station comparison from planning figures or 2× native captures."""
import argparse
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2] / "docs/game-design"
GAMEPLAY = ROOT / "gameplay"
OUTPUT = ROOT / "shared/gameplay-ui-master/candidate-trays.png"
FONT = os.environ.get("PACKABUNCHAS_WIREFRAME_FONT", "/System/Library/Fonts/STHeiti Medium.ttc")
INK, MUTED = "#392d22", "#6b5543"
SCALE = 2

# Each box is in original PNG pixels. The density keeps both columns at phone scale.
signal = GAMEPLAY / "star-letter-weaving/planning/board-states"
chart = GAMEPLAY / "star-chart-puzzle/planning/godot-board-draft/interaction-lowfi.png"
bridge = GAMEPLAY / "bridge-workshop/planning/board-states/candidate-tray-states.png"
packing = GAMEPLAY / "packing/planning/board-states/mobile-controls-lowfi.png"
ROWS = [
    ("星讯编织", "同样五张纸卡 · 小屏有页点，标准屏全部摆下",
     [(signal / "s01-4of7-320.png", (38, 683, 602, 938), 2),
      (signal / "s01-4of7-390.png", (22, 1158, 758, 1466), 2)]),
    ("拼合星图", "七页中的第 2 页 · 两端露出相邻拼片",
     [(chart, (28, 2248, 329, 2411), 1), (chart, (376, 2498, 731, 2695), 1)]),
    ("陨石立交", "单件待装 · 构件本体居中，字母列在下方",
     [(bridge, (68, 287, 664, 526), 2), (bridge, (788, 265, 1493, 580), 2)]),
    ("船舱拼装", "多页首页 · 右侧露出下一位伙伴",
     [(packing, (40, 1436, 337, 1638), 1), (packing, (382, 1680, 749, 1886), 1)]),
]


def write(draw, xy, copy, size, color=INK, anchor="lm"):
    face = ImageFont.truetype(FONT, size*SCALE)
    draw.text(tuple(value*SCALE for value in xy), copy, fill=color, font=face, anchor=anchor)


def render(rows, output, title):
    heights = [max((box[3]-box[1])/density for _,box,density in panels) for _,_,panels in rows]
    height = 108 + sum(60 + h for h in heights)
    image = Image.new("RGB", (812*SCALE, round(height*SCALE)), "#faf7f0")
    draw = ImageDraw.Draw(image)
    write(draw, (28, 36), title, 25)
    for cx, label in [(197, "320 × 568"), (591, "390 × 844")]:
        write(draw, (cx, 85), label, 15, MUTED, "mm")
    y = 108
    for (title, caption, panels), row_h in zip(rows, heights):
        draw.line((28*SCALE, y*SCALE, 784*SCALE, y*SCALE), fill="#d4c9b9", width=2)
        write(draw, (28, y+23), title, 17)
        write(draw, (132, y+24), caption, 13, MUTED)
        for cx, (path, box, density) in zip((197, 591), panels):
            with Image.open(path) as source:
                assert 0 <= box[0] < box[2] <= source.width and 0 <= box[1] < box[3] <= source.height, path
                crop = source.crop(box).convert("RGB")
            if density != SCALE:
                crop = crop.resize((crop.width*SCALE//density, crop.height*SCALE//density),
                                   Image.Resampling.LANCZOS)
            at = (round(cx*SCALE-crop.width/2), round((y+44+row_h/2)*SCALE-crop.height/2))
            image.paste(crop, at)
        y += 60+row_h
    image.save(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--runtime", nargs=6, type=Path, metavar=("SIGNAL","CHART320","CHART390","BRIDGE320","BRIDGE390","PACKING"))
    mode.add_argument("--bridge-rotation", nargs=2, type=Path, metavar=("BRIDGE320", "BRIDGE390"))
    args = parser.parse_args()
    if args.bridge_rotation:
        small, large = args.bridge_rotation
        states = [
            ("常态", "B29 · 三件待装", "01-b29-opening"),
            ("平转", "B02 · 再点 B 或旋钮绕 Z 轴顺转，保留单钮", "02-b02-planar"),
            ("中件 B", "B29 · 台上翻面后回槽，向右展开", "03-b29-b-flipped"),
            ("左件 A", "B29 · 第二次绕 X 翻面后回槽，向右展开", "04-b29-a-flipped"),
            ("右件 C", "B29 · 台上翻面后回槽，向左展开", "05-b29-c-flipped"),
            ("拖起 C", "B29 · 原槽留框，提示恢复，待装数仍为三件", "06-b29-c-lifted"),
        ]
        rows = []
        for title, caption, state in states:
            name = f"rotation-{state}.png"
            # The lift must show the ghost on the workbench as well as its empty slot.
            top_small, top_large = (290, 436) if state.endswith("lifted") else (711, 1162)
            rows.append((title, caption, [(small/name, (8, top_small, 632, 1076), 2),
                                          (large/name, (16, top_large, 764, 1640), 2)]))
        render(rows, ROOT.parent/"review/gameplay/bridge-workshop/godot/tray-rotation.png",
               "陨石立交 · 待装区旋转原生实采")
    elif args.runtime:
        sig, c320, c390, b320, b390, pack = args.runtime
        rows = [
            ("星讯编织","S01 · 五张待选纸卡",[
                (sig/"320-s01-normal@2x.png",(36,682,604,940),2),
                (sig/"390-s01-normal@2x.png",(20,1154,760,1468),2)]),
            ("拼合星图","J29 · 第 2 页，选中中间拼片",[
                (c320/"j29-selected-1.png",(22,650,618,976),2),
                (c390/"j29-selected-1.png",(52,1104,728,1482),2)]),
            ("陨石立交","B01 · 一件待装构件",[
                (b320/"b01-single.png",(20,726,620,962),2),
                (b390/"b01-single.png",(36,1176,744,1496),2)]),
            ("船舱拼装","P09 · 四位候船伙伴",[
                (pack/"p09-opening-320.png",(20,618,620,946),2),
                (pack/"p09-opening-390.png",(24,1084,756,1472),2)]),
        ]
        render(rows,ROOT.parent/"review/gameplay/candidate-trays.png","四站待选区 · Godot 实采")
    else:
        render(ROWS,OUTPUT,"四个玩法的待选区")
