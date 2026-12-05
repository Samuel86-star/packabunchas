"""Compose the Packing guide's 2× illustrations from the live P01 art and data."""

import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
ART = ROOT / "art/source/packing/exports"
level = json.loads(subprocess.check_output(
    ["node", "--input-type=module", "-e",
     "import {PACKING_CAMPAIGN} from './godot/source/packing-campaign.js';"
     "console.log(JSON.stringify(PACKING_CAMPAIGN.levels[0]));"],
    cwd=ROOT, text=True,
))
SHELL_BOX = (95, 10, 438, 386)
POCKET_BOX = (80, 464, 468, 178)
CELL = min(64, 270 // level["width"], 226 // level["height"])
GRID = (314 - level["width"] * CELL // 2, 130)
SLOT_CELL = min(40, 132 // max(max(c[0] for c in p["cells"]) + 1 for p in level["pieces"]))
SLOTS = [(158 + index * 156 - (max(c[0] for c in piece["cells"]) + 1) * SLOT_CELL // 2,
          553 - (max(c[1] for c in piece["cells"]) + 1) * SLOT_CELL // 2)
         for index, piece in enumerate(level["pieces"])]
solution = json.loads((ROOT / "godot/tests/fixtures/stage1-packing.json").read_text())["levels"][0]["solution"]
shell = Image.open(ART / "cabin/single-shell.png").convert("RGBA")
pocket = Image.open(ART / "ui/pocket-panel.png").convert("RGBA")
cloth = Image.open(ART / "partners/cloth.png").convert("RGBA")


def place(image, asset, box):
    x, y, width, height = box
    image.alpha_composite(asset.resize((width, height), Image.Resampling.LANCZOS), (x, y))


def dashed_box(draw, box, color):
    x, y, w, h = box
    for offset in range(6, w - 5, 13):
        for edge in (y, y + h):
            draw.line((x + offset, edge, x + min(offset + 8, w - 5), edge), fill=color, width=3)
    for offset in range(6, h - 5, 13):
        for edge in (x, x + w):
            draw.line((edge, y + offset, edge, y + min(offset + 8, h - 5)), fill=color, width=3)


def partner(image, index, x, y, unit, preview=False):
    piece = level["pieces"][index]
    w = (max(cell[0] for cell in piece["cells"]) + 1) * unit
    h = (max(cell[1] for cell in piece["cells"]) + 1) * unit
    body = Image.new("RGBA", (w, h))
    draw = ImageDraw.Draw(body)
    draw.rounded_rectangle((0, 0, w - 1, h - 1), radius=15, fill=piece["color"][0],
                           outline=piece["color"][1], width=4)
    cloth_face = cloth.resize((w - 22, h - 22), Image.Resampling.LANCZOS)
    cloth_face.putalpha(56)
    body.alpha_composite(cloth_face, (11, 11))
    draw.rounded_rectangle((7, 7, w - 8, h - 8), radius=9, outline="#fff1d1", width=2)
    cx, cy = w // 2, h // 2
    for dx in (-10, 10):
        draw.ellipse((cx + dx - 3, cy - 8, cx + dx + 3, cy - 2), fill="#344139")
    for dx in (-17, 17):
        draw.ellipse((cx + dx - 4, cy, cx + dx + 4, cy + 6), fill="#e99a89")
    draw.arc((cx - 6, cy - 1, cx + 6, cy + 9), 0, 180, fill="#344139", width=2)
    if preview:
        body.putalpha(body.getchannel("A").point(lambda alpha: round(alpha * 0.68)))
    image.alpha_composite(body, (x, y))


for step in (1, 2, 3):
    image = Image.new("RGBA", (628, 656))
    place(image, shell, SHELL_BOX)
    place(image, pocket, POCKET_BOX)
    draw = ImageDraw.Draw(image)
    x, y = GRID
    for col, row in level["board"]:
        left, top = x + col * CELL, y + row * CELL
        draw.rectangle((left, top, left + CELL, top + CELL), outline="#7f9e8c", width=2)
    for index, (sx, sy) in enumerate(SLOTS):
        if step == 3 or (step == 2 and index == 0):
            piece = level["pieces"][index]
            dashed_box(draw, (sx, sy, (max(c[0] for c in piece["cells"]) + 1) * SLOT_CELL,
                              (max(c[1] for c in piece["cells"]) + 1) * SLOT_CELL), "#a18258")
        else:
            partner(image, index, sx, sy, SLOT_CELL)
    if step == 1:
        arrow = [(158, 526), (173, 489), (184, 440), (195, 385), (215, 326), (234, 275), (247, 241)]
        head = [(229, 252), (247, 241), (249, 263)]
        for points in (arrow, head):
            draw.line(points, fill="#604b33", width=9, joint="curve")
            draw.line(points, fill="#f1ce8a", width=5, joint="curve")
    elif step == 2:
        partner(image, 0, x, y, CELL, preview=True)
        dashed_box(draw, (x + 3, y + 3, CELL * 2 - 6, CELL * 2 - 6), "#ffe4a5")
    else:
        for index, piece in enumerate(level["pieces"]):
            pose = solution[piece["id"]]
            partner(image, index, x + pose["x"] * CELL, y + pose["y"] * CELL, CELL)
        draw.ellipse((387, 300, 440, 353), fill="#345b48", outline="#e2bc77", width=4)
        draw.line([(401, 327), (411, 336), (428, 316)], fill="#fff0c7", width=5, joint="curve")
    image.save(HERE / f"step-{step}.png", optimize=True)
