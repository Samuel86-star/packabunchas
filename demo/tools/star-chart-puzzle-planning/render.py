#!/usr/bin/env python3
"""Reproducible planning low-fi renderer. Never reads or writes ui-art."""
import argparse
import hashlib
import json
import math
import os
import shutil
import subprocess
import tempfile
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
EXPORTER = ROOT / "demo/tools/star-chart-puzzle-planning/export-data.mjs"
INK = "#4c3b2a"
MUTED = "#81735f"
PAPER = "#fff7e7"
BOARD = "#ead9b9"
COPPER = "#9a6c36"
TEAL = "#356e68"
DISABLED = "#d2c8b7"
BG = "#e9e2d5"


def rect(x, y, w, h):
    return [float(x), float(y), float(w), float(h)]


def right(r): return r[0] + r[2]
def bottom(r): return r[1] + r[3]
def xy(r): return [r[0], r[1], right(r), bottom(r)]
def center(r): return [r[0] + r[2] / 2, r[1] + r[3] / 2]
def inset(r, n): return rect(r[0] + n, r[1] + n, r[2] - 2 * n, r[3] - 2 * n)


def layout(puzzle, width, height):
    if width == 320:
        cell = 38 if puzzle["id"] == "J21" else 58
        board = rect((width - cell * puzzle["cols"]) / 2, 110, cell * puzzle["cols"], cell * puzzle["rows"])
        note = rect(board[0], 347 if puzzle["id"] != "J21" else 305, board[2], 17 if puzzle["id"] != "J21" else 59)
        regions = {
            "goal": rect(12, 44, 296, 52), "board": board, "note": note,
            "hint": rect(258 if puzzle["id"] != "J21" else 247, 110, 50 if puzzle["id"] != "J21" else 61, 228),
            "tray": rect(12, 372, 296, 76), "bottom": rect(12, 452, 296, 104), "capsule": rect(width - 108, 6, 96, 32),
            "touch:back": rect(12, 0, 44, 44), "touch:menu": rect(64, 0, 44, 44),
            "touch:tray-0": rect(65, 377, 54, 54), "touch:tray-1": rect(133, 377, 54, 54), "touch:tray-2": rect(201, 377, 54, 54),
            "touch:page-previous": rect(13, 404, 44, 44), "touch:page-next": rect(263, 404, 44, 44),
            "touch:hint-next": rect(258 if puzzle["id"] != "J21" else 247, 242, 50 if puzzle["id"] != "J21" else 61, 44),
            "touch:hint-hide": rect(258 if puzzle["id"] != "J21" else 247, 294, 50 if puzzle["id"] != "J21" else 61, 44),
            "touch:index": rect(12, 310, 61, 44),
        }
        safe, tool_y, reference_y, reference_w = 12, 456, 508, 192
    elif width == 390:
        cell = 99 if puzzle["id"] != "J21" else 79.2
        board = rect((width - cell * puzzle["cols"]) / 2, 142, cell * puzzle["cols"], cell * puzzle["rows"])
        regions = {
            "goal": rect(20, 70, 350, 60), "board": board, "note": rect(20, 549, 350, 56), "hint": rect(20, 549, 350, 56),
            "tray": rect(20, 621, 350, 91), "bottom": rect(20, 720, 350, 104), "capsule": rect(width - 108, 30, 96, 32),
            "touch:back": rect(20, 24, 44, 44), "touch:menu": rect(72, 24, 44, 44),
            "touch:tray-0": rect(73, 630, 72, 66), "touch:tray-1": rect(159, 630, 72, 66), "touch:tray-2": rect(245, 630, 72, 66),
            "touch:page-previous": rect(21, 668, 44, 44), "touch:page-next": rect(325, 668, 44, 44),
            "touch:hint-next": rect(202, 555, 96, 44), "touch:hint-hide": rect(306, 555, 56, 44),
            "touch:index": rect(20, 549, 61, 44),
        }
        safe, tool_y, reference_y, reference_w = 20, 724, 776, 240
    elif width == 430:
        cell = 111 if puzzle["id"] != "J21" else 88.8
        board = rect((width - cell * puzzle["cols"]) / 2, 142, cell * puzzle["cols"], cell * puzzle["rows"])
        regions = {
            "goal": rect(20, 70, 390, 60), "board": board, "note": rect(20, 597, 390, 56), "hint": rect(20, 597, 390, 56),
            "tray": rect(20, 678, 390, 120), "bottom": rect(20, 808, 390, 104), "capsule": rect(width - 108, 30, 96, 32),
            "touch:back": rect(20, 24, 44, 44), "touch:menu": rect(72, 24, 44, 44),
            "touch:tray-0": rect(73, 690, 76, 76), "touch:tray-1": rect(177, 690, 76, 76), "touch:tray-2": rect(281, 690, 76, 76),
            "touch:page-previous": rect(21, 754, 44, 44), "touch:page-next": rect(365, 754, 44, 44),
            "touch:hint-next": rect(242, 603, 96, 44), "touch:hint-hide": rect(346, 603, 56, 44),
            "touch:index": rect(20, 597, 61, 44),
        }
        safe, tool_y, reference_y, reference_w = 20, 812, 864, 270
    else:
        raise ValueError(f"unsupported viewport: {width}x{height}")
    bottom_rect = regions["bottom"]
    tool_w = int((bottom_rect[2] - 16) // 3)
    for index, name in enumerate(("rotate", "undo", "hint")):
        regions[f"touch:{name}"] = rect(bottom_rect[0] + index * (tool_w + 8), tool_y, tool_w, 44)
    regions["touch:reference"] = rect((width - reference_w) / 2, reference_y, reference_w, 44)
    if width != 320:
        # The independent index is a small-screen control; larger layouts do not draw or advertise it.
        regions.pop("touch:index", None)
    return {"regions": regions, "cell": cell, "safeBottom": safe, "small": width == 320}


def font_path(bold=False):
    override = os.environ.get("SC_LOFI_FONT_BOLD" if bold else "SC_LOFI_FONT")
    if override:
        if not Path(override).exists():
            raise RuntimeError(f"configured font is unavailable: {override}")
        return override
    candidates = ["C:/Windows/Fonts/msyhbd.ttc" if bold else "C:/Windows/Fonts/msyh.ttc", "C:/Windows/Fonts/simhei.ttf"]
    for candidate in candidates:
        if Path(candidate).exists():
            return candidate
    raise RuntimeError("no CJK font is available; install or configure SC_LOFI_FONT / SC_LOFI_FONT_BOLD")


@lru_cache(maxsize=32)
def font(size, bold=False):
    return ImageFont.truetype(font_path(bold), int(size))


def text(draw, value, box, size, checks, fill=INK, bold=False, align="center", max_lines=20, line_gap=3):
    value = str(value)
    f = font(size, bold)
    lines = []
    for paragraph in value.split("\n"):
        line = ""
        for char in paragraph:
            candidate = line + char
            if line and draw.textlength(candidate, font=f) > box[2]:
                lines.append(line)
                line = char
            else:
                line = candidate
        lines.append(line)
    line_h = int(size) + line_gap
    total = len(lines) * line_h - line_gap
    if len(lines) > max_lines or total > box[3] + 0.5:
        checks["overflows"].append(f"{value} @ {box}")
    y = box[1] + (box[3] - total) / 2
    for line in lines:
        width = draw.textlength(line, font=f)
        x = box[0] if align == "left" else box[0] + (box[2] - width) / 2
        draw.text((x, y), line, font=f, fill=fill)
        y += line_h


def panel(draw, box, fill=PAPER, outline=COPPER, radius=8, width=1):
    draw.rounded_rectangle(xy(box), radius=radius, fill=fill, outline=outline, width=width)


def dim(image):
    image.paste(Image.blend(image, Image.new("RGB", image.size, "#d8d2c7"), .55), (0, 0))
    image.draw = ImageDraw.Draw(image)
    return image.draw


def button(draw, box, label, checks, enabled=True, fill=None):
    checks.setdefault("controls", []).append({"label": label, "rect": list(box), "enabled": bool(enabled)})
    panel(draw, box, fill=fill or (PAPER if enabled else DISABLED), outline=COPPER if enabled else "#a99e8d", radius=7)
    text(draw, label, inset(box, 3), 11 if box[2] < 70 else 13, checks, fill=INK if enabled else MUTED, bold=enabled, max_lines=2)


def cubic(a, b, c, d, t):
    return (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d


def piece_path(piece):
    points = []
    def edge(x, y, dx, dy, sign):
        def at(t, n): return [x + dx * t + dy * n, y + dy * t - dx * n]
        def line(t, n): points.append(at(t, n))
        def curve(a, b, c, d, e, f):
            p0, p1, p2, p3 = points[-1], at(a, b), at(c, d), at(e, f)
            for i in range(1, 9):
                t = i / 8
                points.append([cubic(p0[0], p1[0], p2[0], p3[0], t), cubic(p0[1], p1[1], p2[1], p3[1], t)])
        line(.35, 0)
        if sign:
            curve(.44, 0, .39, .04 * sign, .39, .10 * sign)
            curve(.39, .23 * sign, .61, .23 * sign, .61, .10 * sign)
            curve(.61, .04 * sign, .56, 0, .65, 0)
        else:
            line(.65, 0)
        line(1, 0)
    points.append([0, 0])
    edge(0, 0, 1, 0, piece["edges"]["top"])
    edge(1, 0, 0, 1, piece["edges"]["right"])
    edge(1, 1, -1, 0, piece["edges"]["bottom"])
    edge(0, 1, 0, -1, piece["edges"]["left"])
    return points


class SceneRenderer:
    def __init__(self, data):
        self.data = data
        self.images = {}
        self.resized = {}

    def source(self, puzzle_id):
        if puzzle_id not in self.images:
            self.images[puzzle_id] = Image.open(ROOT / self.data["sources"][puzzle_id]["file"]).convert("RGBA")
        return self.images[puzzle_id]

    def full(self, puzzle, unit):
        key = (puzzle["id"], unit)
        if key not in self.resized:
            image = self.source(puzzle["id"]).resize((unit * puzzle["cols"], unit * puzzle["rows"]), Image.Resampling.LANCZOS)
            self.resized[key] = image
        return self.resized[key]

    def draw_piece(self, image, puzzle, piece, cx, cy, unit, turn=0, fill=None, outline=COPPER, width=1):
        unit = int(round(unit))
        points = piece_path(piece)
        if fill:
            transformed = self.outline(points, cx, cy, unit, turn)
            image.draw.polygon(transformed, fill=fill)
        else:
            pad = unit
            tile = Image.new("RGBA", (unit * 3, unit * 3), (0, 0, 0, 0))
            full = self.full(puzzle, unit)
            tile.paste(full, (pad - piece["col"] * unit, pad - piece["row"] * unit))
            mask = Image.new("L", tile.size, 0)
            md = ImageDraw.Draw(mask)
            md.polygon([(pad + x * unit, pad + y * unit) for x, y in points], fill=255)
            tile.putalpha(mask)
            if turn:
                tile = tile.rotate(-90 * turn, resample=Image.Resampling.BICUBIC, expand=False)
            image.paste(tile, (int(round(cx - tile.width / 2)), int(round(cy - tile.height / 2))), tile)
        transformed = self.outline(points, cx, cy, unit, turn)
        image.draw.line(transformed + [transformed[0]], fill=outline, width=width, joint="curve")

    @staticmethod
    def outline(points, cx, cy, unit, turn):
        result = []
        for x, y in points:
            x, y = (x - .5) * unit, (y - .5) * unit
            for _ in range(turn % 4): x, y = -y, x
            result.append((cx + x, cy + y))
        return result

    def draw_scene(self, state, viewport, frame=None):
        width, height = viewport
        puzzle = self.data["puzzles"][state["puzzle"]]
        L = layout(puzzle, width, height)
        regions = L["regions"]
        checks = {"overflows": [], "safeBottom": L["safeBottom"], "hostCapabilityClaimed": False}
        image = Image.new("RGB", (width, height), BG)
        draw = ImageDraw.Draw(image)
        image.draw = draw
        small = L["small"]
        button(draw, regions["touch:back"], "返回", checks, enabled=not state.get("drag"))
        button(draw, regions["touch:menu"], "菜单", checks, enabled=not state.get("drag"))
        panel(draw, regions["capsule"], fill="#63737a", outline="#829198", radius=16)
        text(draw, "•••  ○", regions["capsule"], 13, checks, fill="#f6f0df")
        goal = regions["goal"]
        panel(draw, goal)
        title = f"第{puzzle['globalNo']}关 · {puzzle['title']}"
        title_box = rect(goal[0] + 8, goal[1] + 4, goal[2] - 78, 23)
        text(draw, title, title_box, 11 if small else 15, checks, bold=True, align="left", max_lines=1)
        subtitle = state["derived"].get("saveText") or state.get("goalCopy") or "拼合星图 · 拼完这幅航图"
        text(draw, subtitle, rect(goal[0] + 8, goal[1] + 27, goal[2] - 78, goal[3] - 30), 9 if small else 12, checks, fill=MUTED, align="left", max_lines=2)
        text(draw, f"{state['derived']['count']}/{state['derived']['total']}", rect(right(goal) - 68, goal[1] + 7, 60, goal[3] - 14), 16 if small else 22, checks, bold=True)
        self.draw_board(image, state, puzzle, regions["board"], L["cell"], checks)
        self.draw_tray(image, state, puzzle, regions, L, checks)
        self.draw_hint(image, state, puzzle, regions, L, checks)
        self.draw_bottom(image, state, regions, checks)
        if state.get("overlay"):
            self.draw_modal(image, state, puzzle, regions, checks)
        return image, {"regions": regions, "checks": checks}

    def draw_board(self, image, state, puzzle, board, unit, checks):
        draw = image.draw
        panel(draw, inset(board, -4), fill="#f3e5c9", radius=5)
        if state["phase"] != "playing":
            complete = self.source(puzzle["id"]).resize((int(board[2]), int(board[3])), Image.Resampling.LANCZOS)
            image.paste(complete, (int(board[0]), int(board[1])))
            draw.rectangle(xy(board), outline=COPPER, width=2)
            return
        for piece in puzzle["pieces"]:
            placed = piece["id"] in state["placed"]
            cx = board[0] + (piece["col"] + .5) * unit
            cy = board[1] + (piece["row"] + .5) * unit
            self.draw_piece(image, puzzle, piece, cx, cy, unit, 0, fill=None if placed else BOARD, outline="#b49770", width=1)
        if state["derived"].get("answerVisible") and state["derived"].get("answerSlot"):
            slot = state["derived"]["answerSlot"]
            target = rect(board[0] + slot["col"] * unit + 2, board[1] + slot["row"] * unit + 2, unit - 4, unit - 4)
            self.dashed(draw, target, TEAL)
        drag = state.get("drag")
        if drag:
            targets = drag.get("candidateTargets") or ([drag["target"]] if drag.get("target") else [])
            for target in targets:
                if target:
                    self.dashed(draw, rect(board[0] + target["col"] * unit + 2, board[1] + target["row"] * unit + 2, unit - 4, unit - 4), MUTED)
            piece = next(p for p in puzzle["pieces"] if p["id"] == drag["id"])
            if drag.get("target"):
                cx = board[0] + (drag["target"]["col"] + .5) * unit
                cy = board[1] + (drag["target"]["row"] + .5) * unit
            elif drag.get("anchor"):
                cx, cy = board[0] + drag["anchor"]["x"] * board[2], board[1] + drag["anchor"]["y"] * board[3]
            else:
                cx, cy = center(board)
            self.draw_piece(image, puzzle, piece, cx, cy, unit, state["turns"][piece["id"]], outline=MUTED, width=2)
            draw.ellipse([cx + unit * .12 - 6, cy + unit * .26 - 6, cx + unit * .12 + 6, cy + unit * .26 + 6], fill="#fff4db", outline=MUTED)

    def dashed(self, draw, box, color):
        # The same neutral treatment is used before legal and illegal releases.
        draw.rounded_rectangle(xy(box), radius=4, outline=color, width=2)

    def draw_tray(self, image, state, puzzle, regions, L, checks):
        draw = image.draw
        tray = regions["tray"]
        panel(draw, tray, fill="#dfcfb2")
        regions["trayTitle"] = rect(tray[0] + 4, tray[1] + 2, 44, 14)
        tray_label = f"待拼{len(state['derived']['candidateIds'])}片" if state["phase"] == "playing" else "已完成"
        text(draw, tray_label, regions["trayTitle"], 8 if L["small"] else 10, checks, max_lines=1)
        unit = 36 if L["small"] else (44 if tray[2] == 350 else 50)
        checks.setdefault("trayImageIds", [])
        checks.setdefault("placeholderIds", [])
        for index, pid in enumerate(state["derived"]["pageIds"]):
            piece = next(p for p in puzzle["pieces"] if p["id"] == pid)
            cx, cy = center(regions[f"touch:tray-{index}"])
            dragged = state.get("drag") and state["drag"]["id"] == pid
            if dragged:
                # The original slot is a neutral placeholder, not a second full candidate image.
                checks["placeholderIds"].append(pid)
                self.draw_piece(image, puzzle, piece, cx, cy, unit, state["turns"][pid], fill="#e6d0ab", outline="#92764e")
                text(draw, "拿起中", rect(cx - 26, cy - 8, 52, 16), 8 if L["small"] else 10, checks, fill=MUTED, max_lines=1)
            else:
                checks["trayImageIds"].append(pid)
                self.draw_piece(image, puzzle, piece, cx, cy, unit, state["turns"][pid], outline=COPPER)
            if state.get("selected") == pid and not dragged:
                draw.rounded_rectangle(xy(inset(regions[f"touch:tray-{index}"], 2)), radius=5, outline=COPPER, width=2)
            if state["derived"].get("hintMarkerId") == pid and not dragged:
                self.dashed(draw, inset(regions[f"touch:tray-{index}"], 1), TEAL)
        for index in range(3):
            if index >= len(state["derived"]["pageIds"]):
                draw.rounded_rectangle(xy(inset(regions[f"touch:tray-{index}"], 5)), radius=4, outline="#c2b298", width=1)
        button(draw, regions["touch:page-previous"], "前页", checks, enabled=state["derived"]["pagePrevious"])
        button(draw, regions["touch:page-next"], "后页", checks, enabled=state["derived"]["pageNext"])
        if state["derived"]["pageCount"]:
            text(draw, f"{state['page']}/{state['derived']['pageCount']}", rect(tray[0] + tray[2] / 2 - 30, bottom(tray) - 20, 60, 18), 10 if L["small"] else 12, checks, max_lines=1)
        if L["small"] and state["derived"].get("indexAvailable"):
            button(draw, regions["touch:index"], "索引", checks)

    def draw_bottom(self, image, state, regions, checks):
        draw = image.draw
        panel(draw, regions["bottom"], fill="#d9c5a4")
        for name, label in (("rotate", "旋转"), ("undo", "撤销"), ("hint", "提示")):
            button(draw, regions[f"touch:{name}"], label, checks, enabled=state["derived"]["tools"][name])
        button(draw, regions["touch:reference"], "查看全图", checks, enabled=state["derived"]["tools"]["reference"])

    def draw_hint(self, image, state, puzzle, regions, L, checks):
        draw = image.draw
        hint = state.get("hint")
        teaching = state.get("teachingMode") == "open" and state["derived"].get("teachingCopy")
        checks["teachingVisible"] = bool(teaching)
        box = regions["hint"] if teaching or (hint and state["derived"]["hintPaperVisible"]) else regions["note"]
        panel(draw, box, fill=PAPER)
        if teaching:
            if L["small"]:
                text(draw, teaching["title"], rect(box[0] + 4, box[1] + 6, box[2] - 8, 28), 12, checks, bold=True, max_lines=2)
                text(draw, teaching["text"], rect(box[0] + 4, box[1] + 36, box[2] - 8, regions["touch:hint-next"][1] - box[1] - 42), 10, checks, align="left", max_lines=8)
            else:
                content = rect(box[0] + 8, box[1] + 4, regions["touch:hint-next"][0] - box[0] - 16, box[3] - 8)
                text(draw, f"{teaching['title']}\n{teaching['text']}", content, 13, checks, align="left", max_lines=3)
            button(draw, regions["touch:hint-next"], "跳过", checks)
            button(draw, regions["touch:hint-hide"], "收起", checks)
            return
        if hint and state["derived"]["hintPaperVisible"]:
            checks["hintFontSize"] = 10 if L["small"] else 13
            answer = state["derived"].get("answerVisible")
            if not L["small"]:
                content_x = box[0] + (52 if answer else 8)
                content = rect(content_x, box[1] + 4, regions["touch:hint-next"][0] - content_x - 8, box[3] - 8)
                text(draw, state["derived"]["hintText"] or "提示", content, 13, checks, align="left", max_lines=3)
            else:
                content_y = box[1] + (48 if answer else 6)
                content = rect(box[0] + 4, content_y, box[2] - 8, regions["touch:hint-next"][1] - content_y - 6)
                text(draw, state["derived"]["hintText"] or "提示", content, 10, checks, align="left", max_lines=12, line_gap=2)
            if hint["layer"] < 3:
                label = "下一层"
            elif state["derived"]["hintNeedsLocate"]:
                label = "显示一步" if state["derived"]["hintTargetPage"] == state["page"] else f"去第{state['derived']['hintTargetPage']}页"
            else:
                label = None
            if label:
                button(draw, regions["touch:hint-next"], label, checks)
            button(draw, regions["touch:hint-hide"], "收起", checks)
            if answer:
                piece = next(p for p in puzzle["pieces"] if p["id"] == hint["target"])
                sample_x = box[0] + box[2] / 2 if L["small"] else box[0] + 26
                self.draw_piece(image, puzzle, piece, sample_x, box[1] + 25, 22, 0, outline=TEAL)
        else:
            note = state.get("error") or ("选中一片 · 可旋转或拖放" if state.get("selected") else "看图案与边缘。")
            if state.get("drag"):
                note = "中性预览 · 松手后才判定"
            if state["phase"] != "playing":
                note = "航图已拼完整"
            if os.environ.get("SC_LOFI_TEST_LONG_COPY") == "1":
                note = "用于验证溢出必须拒绝的长文案" * 20
            text(draw, note, inset(box, 3), 9 if L["small"] else 13, checks, max_lines=3, line_gap=2)

    def draw_modal(self, image, state, puzzle, regions, checks):
        draw = dim(image)
        checks["modalKeepsContext"] = True
        width, height = image.size
        kind = state["overlay"]
        m = rect(18, 54, width - 36, height - 108)
        panel(draw, m)
        close = rect(right(m) - 52, m[1] + 8, 44, 44)
        regions["touch:modal-close"] = close
        button(draw, close, "收起", checks)
        if kind == "reference":
            text(draw, "查看全图", rect(m[0] + 12, m[1] + 12, m[2] - 76, 36), 18, checks, bold=True)
            area = rect(m[0] + 16, m[1] + 62, m[2] - 32, m[3] - 122)
            source = self.source(puzzle["id"])
            scale = min(area[2] / source.width, area[3] / source.height)
            size = (int(source.width * scale), int(source.height * scale))
            resized = source.resize(size, Image.Resampling.LANCZOS)
            image.paste(resized, (int(area[0] + (area[2] - size[0]) / 2), int(area[1] + (area[3] - size[1]) / 2)))
            text(draw, "免费 · 不限次数", rect(m[0] + 12, bottom(m) - 48, m[2] - 24, 32), 12, checks)
            return
        if kind == "index":
            text(draw, "候选索引", rect(m[0] + 12, m[1] + 12, m[2] - 76, 36), 18, checks, bold=True)
            remaining = state["derived"]["candidateIds"]
            count = state["derived"]["pageCount"]
            start_y = m[1] + 68
            for page in range(1, count + 1):
                col = (page - 1) % 2
                row = (page - 1) // 2
                card = rect(m[0] + 6 + col * 140, start_y + row * 64, 132, 56)
                regions[f"touch:index-page-{page}"] = card
                checks.setdefault("controls", []).append({"label": f"第{page}页", "rect": card, "enabled": True, "action": {"type": "index-page", "page": page}})
                panel(draw, card, fill="#efe0c3", radius=5)
                text(draw, f"{page}页", rect(card[0] + 3, card[1] + 3, 30, 18), 10, checks)
                ids = remaining[(page - 1) * 3:page * 3]
                for index, pid in enumerate(ids):
                    piece = next(p for p in puzzle["pieces"] if p["id"] == pid)
                    self.draw_piece(image, puzzle, piece, card[0] + 43 + index * 42, card[1] + 32, 18, state["turns"][pid], outline=COPPER)
            return
        titles = {"menu": "旅途小憩", "rules": "玩法", "settings": "设置", "restart": "重玩本关"}
        text(draw, titles.get(kind, "旅途小憩"), rect(m[0] + 12, m[1] + 12, m[2] - 76, 36), 18, checks, bold=True)
        if kind == "menu":
            labels = ["继续", "玩法", "设置", "重玩"]
        elif kind == "settings":
            labels = ["音乐", "音效", "重玩"]
        elif kind == "restart":
            text(draw, "回到本关开局；保存失败也可回旧局。", rect(m[0] + 22, m[1] + 68, m[2] - 44, 72), 14, checks, max_lines=3)
            labels = ["取消", "重玩"]
        else:
            text(draw, "五步图文说明可从菜单打开。关闭后回到当前拼图。", rect(m[0] + 22, m[1] + 68, m[2] - 44, 72), 14, checks, max_lines=3)
            labels = ["继续"]
        for index, label in enumerate(labels):
            box = rect(m[0] + 26, m[1] + 150 + index * 56, m[2] - 52, 44)
            regions[f"touch:modal-{index}"] = box
            button(draw, box, label, checks)

    def guide_source(self, state, viewport):
        image, _ = self.draw_scene(state, viewport)
        w, h = viewport
        return image.crop((12, 96, w - 12, min(h - 116, 452)))

    def draw_guide(self, image, state, frame, regions, checks):
        draw = dim(image)
        checks["modalKeepsContext"] = True
        w, h = image.size
        m = rect(14, 24, w - 28, h - 48)
        panel(draw, m)
        text(draw, "玩法", rect(m[0] + 14, m[1] + 10, m[2] - 76, 36), 18, checks, bold=True)
        close = rect(right(m) - 54, m[1] + 8, 44, 44)
        regions["touch:guide-close"] = close
        button(draw, close, "收起", checks)
        source = self.guide_source(state, image.size)
        area = rect(m[0] + 14, m[1] + 58, m[2] - 28, 250)
        source.thumbnail((int(area[2]), int(area[3])), Image.Resampling.LANCZOS)
        image.paste(source, (int(area[0] + (area[2] - source.width) / 2), int(area[1] + (area[3] - source.height) / 2)))
        copies = [
            "免费查看完整航图，关闭回到原局。",
            "点选拼片；翻页找片，朝向会保留。",
            "选中待拼片，顺时针转90°。",
            "拖到原槽；放错回原位，可撤销。",
            "先看观察与关系，再请求具体一步。",
        ]
        page = frame["guide"]["page"]
        text(draw, frame["caption"], rect(m[0] + 16, m[1] + 316, m[2] - 32, 28), 16, checks, bold=True)
        text(draw, copies[page - 1], rect(m[0] + 18, m[1] + 350, m[2] - 36, 64), 13, checks, max_lines=3)
        dots = frame["guide"]["dots"]
        for index, active in enumerate(dots):
            box = rect(m[0] + 24 + index * 52, bottom(m) - 64, 44, 44)
            page_number = index + 1
            regions[f"touch:guide-page-{page_number}"] = box
            checks.setdefault("controls", []).append({"label": f"第{page_number}页", "rect": box, "enabled": True, "action": {"type": "guide-page", "page": page_number}})
            cx, cy = center(box)
            draw.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=COPPER if active else "#c6b8a2")
        text(draw, frame["guide"]["pageLabel"], rect(w / 2 - 30, bottom(m) - 42, 60, 26), 12, checks)

    def draw_transaction(self, image, scene, base_state, regions, checks):
        draw = dim(image)
        checks["modalKeepsContext"] = True
        w, h = image.size
        m = rect(18, 92, w - 36, h - 184)
        panel(draw, m)
        close = rect(right(m) - 52, m[1] + 8, 44, 44)
        regions["touch:transaction-close"] = close
        button(draw, close, "收起", checks)
        if scene["kind"] == "hint":
            titles = {"free": "首次免费", "share": "分享解锁", "ad": "激励广告", "pending": "奖励待领取", "reissued": "奖励已补发", "cancelled": "未计次", "host-unavailable": "宿主不可用", "review": "免费回看", "changed-board-review": "免费复核", "no-valid-step": "暂无有效一步"}
            copies = {"free": "本关第一次具体一步免费。", "share": "第二次具体一步需分享；取消不计次。", "ad": "第三次起需完成激励广告。", "pending": "奖励已记录，答案尚未展示。", "reissued": "中断后恢复权益，不重复计次。", "cancelled": "未解锁答案，也没有扣除次数。", "host-unavailable": "无法确认宿主能力；可继续免费观察与关系。", "review": "同盘面同条提示已解锁，可直接回看。", "changed-board-review": "奖励后改盘只复核有效一步，不再次收费。", "no-valid-step": "没有有效一步，不发起分享或广告。"}
            title = titles[scene["status"]]
            copy = copies[scene["status"]]
            labels = {"free": "显示一步", "share": "分享", "ad": "看广告", "pending": "显示一步", "reissued": "显示一步", "cancelled": "重试", "host-unavailable": "查看全图", "review": "显示一步", "changed-board-review": "显示一步", "no-valid-step": "查看全图"}
            label = labels[scene["status"]]
            extra = f"已展示 {len(scene['ledger']['revealedKeys'])} 条 · 未接入宿主"
        else:
            flow = scene["flow"]
            titles = {"session-restarted": "新局已开始", "session-restart-failed": "保存失败", "session-restored-old": "已回旧局", "session-leave": "离开本关", "session-corrupt": "存档需恢复", "completion-pending": "保存确认中", "completion-unknown": "结果待确认", "completion-failed": "保存失败", "completion-confirmed": "成果已确认", "completion-exit-unknown": "可以离开", "completion-late": "回执已确认"}
            title = titles[scene["status"]]
            if scene["status"] == "session-restart-failed": copy, label = "新局保留在内存，可继续、重试或回旧局。", "回旧局"
            elif scene["status"] == "session-restored-old": copy, label = "已恢复最近确认的旧局。", "继续"
            elif scene["status"] == "session-leave": copy, label = f"离开后可回到最近确认的{scene['boardLabel']}。", "离开"
            elif scene["status"] == "session-corrupt": copy, label = "原始坏档已保留；以独立新尝试恢复，不覆盖原档。", "重玩"
            elif scene["status"] == "completion-exit-unknown": copy, label = f"保存结果未知；离开将回到{scene['boardLabel']}。", "离开"
            elif scene["status"] == "completion-confirmed" or scene["status"] == "completion-late": copy, label = "同一成果只登记一次。", "返回航线"
            elif scene["status"] == "completion-failed": copy, label = "完整画保留；保存失败不阻断离开。", "重试"
            elif scene["status"] == "session-restarted": copy, label = "确认后立即显示内存新局，保存继续进行。", "继续"
            else: copy, label = "完整画已显示；尚未宣称保存、解锁或收藏。", "离开"
            extra = "目标规格 · 真实存储IO未接入"
        text(draw, title, rect(m[0] + 14, m[1] + 16, m[2] - 76, 40), 19, checks, bold=True)
        text(draw, copy, rect(m[0] + 22, m[1] + 82, m[2] - 44, 110), 14, checks, max_lines=5)
        if scene.get("shareCard"):
            card = rect(m[0] + 24, m[1] + 202, m[2] - 48, 82)
            panel(draw, card, fill="#efe0c3")
            text(draw, scene["shareCard"]["title"], rect(card[0] + 8, card[1] + 6, card[2] - 16, 24), 14, checks, bold=True)
            text(draw, scene["shareCard"]["text"], rect(card[0] + 8, card[1] + 34, card[2] - 16, 38), 12, checks)
        action = rect(m[0] + 26, bottom(m) - 116, m[2] - 52, 44)
        regions["touch:transaction-action"] = action
        button(draw, action, label, checks)
        text(draw, extra, rect(m[0] + 14, bottom(m) - 58, m[2] - 28, 36), 10, checks, fill=MUTED, max_lines=2)

    def render_frame(self, frame):
        if frame.get("stateId"):
            state = self.data["states"][frame["stateId"]]
        else:
            scene = self.data["transactions"][frame["transactionId"]]
            state = self.data["states"][scene["stateId"]]
            if scene["kind"] == "session":
                board = scene["flow"]["board"]
                if board == "initial": state = self.data["states"]["j04-initial"]
                elif board == "7/12": state = self.data["states"]["system-before"]
                elif board == "11/12": state = self.data["states"]["complete-before"]
                elif board == "12/12": state = self.data["states"]["complete-reveal"]
        image, evidence = self.draw_scene(state, frame["viewport"], frame)
        if frame.get("transactionId"):
            self.draw_transaction(image, self.data["transactions"][frame["transactionId"]], state, evidence["regions"], evidence["checks"])
        elif frame["region"] == "guide":
            self.draw_guide(image, state, frame, evidence["regions"], evidence["checks"])
        evidence["checks"]["textOverflow"] = len(evidence["checks"]["overflows"])
        return image, state, evidence


def action_chains(states):
    chains, queue = {}, []
    for state_id, state in states.items():
        if "setup" in state:
            chains[state_id] = state["setup"]
            queue.append(state_id)
    while queue:
        source = queue.pop(0)
        for edge in states[source]["transitions"]:
            if edge["to"] not in chains:
                chains[edge["to"]] = chains[source] + [edge["input"]]
                queue.append(edge["to"])
    return chains


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def clean_rects(regions):
    return {name: [round(value, 3) for value in box] for name, box in regions.items()}


def sheet(renderer, panel_data, output):
    frames = []
    for frame in panel_data["frames"]:
        image, state, evidence = renderer.render_frame(frame)
        frames.append((frame, image, state, evidence))
    columns = 3 if len(frames) > 1 else 1
    rows = [frames[i:i + columns] for i in range(0, len(frames), columns)]
    col_widths = [max(item[1].width for item in frames[index::columns]) for index in range(columns)]
    gap, margin, header, caption = 18, 18, 64, 32
    row_heights = [max(item[1].height for item in row) + caption for row in rows]
    width = margin * 2 + sum(col_widths) + gap * (columns - 1)
    height = header + margin + sum(row_heights) + gap * (len(rows) - 1) + margin
    result = Image.new("RGB", (width, height), "#f5f0e7")
    draw = ImageDraw.Draw(result)
    checks = {"overflows": []}
    text(draw, panel_data["title"], (margin, 10, width - margin * 2 - 240, 30), 21, checks, bold=True, align="left", max_lines=1)
    text(draw, "目标设计 · 非运行截图 · 宿主与真机待验", (width - 390, 16, 372, 24), 12, checks, fill=MUTED, align="left", max_lines=1)
    records = []
    y = header
    for row, row_h in zip(rows, row_heights):
        x = margin
        for column, (frame, image, state, evidence) in enumerate(row):
            cell_w = col_widths[column]
            text(draw, frame["caption"], (x, y, cell_w, 26), 13, checks, align="left", max_lines=1)
            px = int(x + (cell_w - image.width) / 2)
            result.paste(image, (px, int(y + caption)))
            draw.rectangle([px - 1, y + caption - 1, px + image.width, y + caption + image.height], outline="#9a8b78", width=1)
            puzzle_id = state["puzzle"]
            state_actions = renderer.chains[state["id"]]
            transaction_actions = []
            if frame.get("transactionId"):
                scene = renderer.data["transactions"][frame["transactionId"]]
                transaction_actions = scene["actions"]
            if frame["region"] == "guide":
                transaction_actions = frame["guide"]["returnActions"]
            records.append({
                "id": frame["id"], "stateId": state["id"],
                **({"transactionId": frame["transactionId"]} if frame.get("transactionId") else {}),
                **({"guide": frame["guide"]} if frame["region"] == "guide" else {}),
                "viewport": frame["viewport"], "sourceSha256": renderer.data["sources"][puzzle_id]["sha256"],
                "stateActions": state_actions, "transactionActions": transaction_actions,
                "actions": state_actions + transaction_actions,
                "regions": clean_rects(evidence["regions"]),
                "checks": {**evidence["checks"], "hostCapabilityClaimed": False},
            })
            x += cell_w + gap
        y += row_h + gap
    frame_overflows = [(frame["id"], evidence["checks"]["overflows"]) for frame, _, _, evidence in frames if evidence["checks"]["overflows"]]
    if frame_overflows:
        raise RuntimeError(f"frame text overflow: {frame_overflows}")
    if checks["overflows"]:
        raise RuntimeError(f"sheet text overflow: {checks['overflows']}")
    destination = output / panel_data["file"]
    destination.parent.mkdir(parents=True, exist_ok=True)
    result.save(destination, format="PNG")
    return {"file": panel_data["file"], "width": width, "height": height, "sha256": sha256(destination), "frames": records}


PLANNING_OUTPUT = (ROOT / "docs/game-design/gameplay/star-chart-puzzle/planning").resolve()


def validate_output(output):
    output = Path(output).resolve()
    if output.is_relative_to(ROOT) and output != PLANNING_OUTPUT:
        raise ValueError(f"repository output must be the planning directory: {output}")
    protected = [
        ROOT / "docs/game-design/gameplay/star-chart-puzzle/ui-art",
        ROOT / "demo/phase-one", ROOT / "docs/review",
        ROOT / "docs/game-design/gameplay/bridge-workshop", ROOT / "spikes/wechat-minigame",
    ]
    if any(output.is_relative_to(path) for path in protected):
        raise ValueError(f"protected output directory: {output}")
    if output.exists() and not output.is_dir():
        raise ValueError(f"output is not a directory: {output}")
    return output


def publish(staging, output, artifacts):
    """Replace only generated artifacts; never move or delete planning documents."""
    backup = Path(tempfile.mkdtemp(prefix=".sc-planning-backup-", dir=output.parent))
    moved = []
    try:
        for relative in artifacts:
            target = output / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            preserved = backup / relative
            preserved.parent.mkdir(parents=True, exist_ok=True)
            if target.exists():
                os.replace(target, preserved)
                moved.append((target, preserved))
            else:
                moved.append((target, None))
        for relative in artifacts:
            os.replace(staging / relative, output / relative)
    except Exception:
        for target, preserved in moved:
            if preserved and preserved.exists():
                os.replace(preserved, target)
            elif not preserved and target.exists():
                target.unlink()
        raise
    finally:
        shutil.rmtree(backup, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    output = validate_output(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix=".sc-planning-stage-", dir=output.parent))
    try:
        result = subprocess.run(["node", str(EXPORTER)], cwd=ROOT, capture_output=True, encoding="utf-8")
        if result.returncode:
            raise RuntimeError(f"data export failed: {result.stderr}")
        data = json.loads(result.stdout)
        renderer = SceneRenderer(data)
        renderer.chains = action_chains(data["states"])
        missing = [state_id for state_id in data["states"] if state_id not in renderer.chains]
        if missing: raise RuntimeError(f"missing action chains: {missing}")
        files = []
        for index, panel in enumerate(data["panels"]):
            if os.environ.get("SC_LOFI_TEST_FAIL_AFTER") == str(index):
                raise RuntimeError(f"injected render failure after {index} panels")
            files.append(sheet(renderer, panel, staging))
        manifest = {
            "kind": "star-chart-planning-lowfi", "version": data["version"], "designOnly": True,
            "deviceRun": False, "hostVerified": False, "userArtApproval": False,
            "scope": "五道代表题目标低保真；不是22关生产包、真实运行、宿主或真机验收。",
            "sourceContracts": data["sources"]["_contracts"],
            "fonts": [{"path": font_path(bold), "sha256": sha256(font_path(bold))} for bold in (False, True)],
            "files": files,
        }
        (staging / "lowfi-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        publish(staging, output, [file["file"] for file in files] + ["lowfi-manifest.json"])
    finally:
        if staging.exists():
            shutil.rmtree(staging, ignore_errors=True)
    print(json.dumps({"output": str(output), "files": len(files), "frames": sum(len(file["frames"]) for file in files)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
