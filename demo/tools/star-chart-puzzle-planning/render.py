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

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[3]
EXPORTER = ROOT / "demo/tools/star-chart-puzzle-planning/export-data.mjs"
COUNT_FONT = ROOT / "assets/fonts/storybook-display.ttf"
JOURNAL_FONT = ROOT / "assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf"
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
    profiles = {
        320: ((12,44,296,52), (12,400,296,72), (12,479,296,53), 108, (84,70,55), 34),
        390: ((20,70,350,60), (20,621,350,121), (20,753,350,54), 149, (148,113,87), 0),
        430: ((20,75,390,60), (20,691,390,124), (20,827,390,54), 158, (168,125,98), 20),
    }
    goal, tray, bottom_rect, board_y, cells, safe = profiles[width]
    cell = cells[0 if puzzle["cols"] == 2 else 2 if puzzle["cols"] == 4 else 1]
    board_w, board_h = puzzle["cols"]*cell, puzzle["rows"]*cell
    board = rect((width-board_w)/2, board_y, board_w, board_h)
    small = width == 320
    close = rect(right(goal)-(48 if small else 55),goal[1]+(goal[3]-44)/2,44,44)
    action_w = 44 if small else 62
    regions = {
        "goal": goal, "board": board, "hint": goal, "tray": tray, "bottom": bottom_rect,
        "note": rect(tray[0]+10,bottom(tray)-21,tray[2]-20,18),
        "capsule": rect(width-89,9 if small else 28,67,26),
        "touch:back": rect(4 if small else 12,0 if small else 19,44,44),
        "touch:menu": rect(56 if small else 64,0 if small else 19,44,44),
        "touch:hint-next": rect(close[0]-8-action_w,close[1],action_w,44),
        "touch:hint-hide": close,
        "touch:reference": rect(goal[0]+9,goal[1]+(goal[3]-(44 if small else 48))/2,44 if small else 48,44 if small else 48),
        "gesture:tray-swipe": tray,
    }
    step = 68 if small else 86
    grab = 52 if small else 78
    slot_y = tray[1] + (29 if small else 49)
    for index in range(3):
        regions[f"touch:tray-{index}"] = rect(width/2+(index-1)*step-grab/2,slot_y-grab/2,grab,grab)
    tool_w = (bottom_rect[2]-30)//3
    tool_x = (width-(3*tool_w+16))/2
    for index, name in enumerate(("rotate", "undo", "hint")):
        regions[f"touch:{name}"] = rect(tool_x+index*(tool_w+8),bottom_rect[1]+4,tool_w,44)
    return {"regions": regions, "cell": cell, "safeBottom": safe, "small": small}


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


@lru_cache(maxsize=24)
def bundled_font(path, size):
    return ImageFont.truetype(str(path), size)


def bundled_label(draw, value, box, size, path, checks, fill=INK):
    face = bundled_font(path, size)
    left, top, end, base = draw.textbbox((0, 0), value, font=face)
    cx, cy = center(box)
    if end - left > box[2] or base - top > box[3]:
        checks["overflows"].append(f"{value} @ {box}")
    draw.text((cx - (left + end)/2, cy - (top + base)/2), value, font=face, fill=fill)


def draw_progress(draw, goal, progress, regions, checks):
    small = goal[2] == 296
    offset, width = (64, 54) if small else (69, 65)
    x, y = right(goal)-offset, goal[1]
    label_size, count_size = (9, 20) if small else (10, 24)
    regions["progressLabel"] = rect(x, y+(9 if small else 10), width, 13 if small else 16)
    regions["progressValue"] = rect(x, y+(21 if small else 24), width, 28 if small else 31)
    bundled_label(draw, "已拼合", regions["progressLabel"], label_size, COUNT_FONT, checks, fill=MUTED)
    bundled_label(draw, progress, regions["progressValue"], count_size, COUNT_FONT, checks)
    checks["topProgress"] = {"font": COUNT_FONT.name, "labelSize": label_size, "countSize": count_size, "value": progress}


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

    def draw_scene(self, state, viewport, frame=None, session=None):
        width, height = viewport
        puzzle = self.data["puzzles"][state["puzzle"]]
        L = layout(puzzle, width, height)
        regions = L["regions"]
        checks = {"overflows": [], "safeBottom": L["safeBottom"], "hostCapabilityClaimed": False}
        image = Image.new("RGB", (width, height), BG)
        draw = ImageDraw.Draw(image)
        image.draw = draw
        small = L["small"]
        if (frame or {}).get("region") == "route":
            self.draw_preview_route(image, puzzle, regions, checks)
            return image, {"regions": regions, "checks": checks}
        if small:
            for key, copy in (("back", "返回"), ("menu", "菜单")):
                bounds = regions[f"touch:{key}"]
                checks.setdefault("controls", []).append({"label": copy, "rect": bounds, "enabled": not state.get("drag")})
                x, y = center(bounds)
                if key == "back":
                    draw.line([(x+3, y-6.5), (x-4, y), (x+3, y+6.5)], fill=INK, width=2)
                else:
                    for dy in (-5, 0, 5):
                        draw.line([(x-7, y+dy), (x+7, y+dy)], fill=INK, width=2)
        else:
            button(draw, regions["touch:back"], "返回", checks, enabled=not state.get("drag"))
            button(draw, regions["touch:menu"], "菜单", checks, enabled=not state.get("drag"))
        panel(draw, regions["capsule"], fill="#63737a", outline="#829198", radius=16)
        text(draw, "•••  ○", regions["capsule"], 13, checks, fill="#f6f0df")
        goal = regions["goal"]
        panel(draw, goal)
        title = f"第{puzzle['globalNo']}关 · {puzzle['title']}"
        thumb = regions["touch:reference"]
        face = ImageOps.fit(self.source(puzzle["id"]),(int(thumb[2]),int(thumb[3])),Image.Resampling.LANCZOS,centering=(.66,.30))
        image.paste(face,(int(thumb[0]),int(thumb[1])))
        tag = rect(thumb[0]+3,bottom(thumb)-15,thumb[2]-6,13)
        panel(draw,tag,fill=TEAL,radius=3)
        text(draw,"查看",tag,9,checks,fill="#fff5e0")
        checks.setdefault("controls", []).append({"label":"查看", "rect":thumb, "enabled":state["derived"]["tools"]["reference"], "action":{"type":"open","overlay":"reference"}})
        left = right(thumb)+8
        title_box = rect(left,goal[1]+4,right(goal)-76-left,23)
        text(draw,title,title_box,12 if small else 16,checks,bold=True,align="left",max_lines=1)
        subtitle = state.get("goalCopy") or "拼合星图 · 拼完这幅航图"
        text(draw,subtitle,rect(left,goal[1]+25,title_box[2],goal[3]-28),9 if small else 11,checks,fill=MUTED,align="left",max_lines=2)
        progress = f"{state['derived']['count']}/{state['derived']['total']}"
        draw_progress(draw, goal, progress, regions, checks)
        self.draw_board(image,state,puzzle,regions["board"],L["cell"],checks)
        if state["phase"] == "playing":
            restart_failed = session == "session-restart-failed"
            failed = restart_failed or state.get("save") == "failed"
            notice = failed or session == "session-restarted"
            self.draw_tray(image,state,puzzle,regions,L,checks)
            self.draw_hint(image,state,puzzle,regions,L,checks,top_enabled=not notice)
            self.draw_bottom(image,state,regions,checks,restart_available=session in ("session-restarted","session-restart-failed"))
            if notice:
                self.draw_restart_notice(draw, goal, progress, regions, checks, failed=failed, restore_old=restart_failed)
        else:
            for key in ("touch:reference","touch:rotate","touch:undo","touch:hint","touch:tray-0","touch:tray-1","touch:tray-2","gesture:tray-swipe"):
                regions.pop(key,None)
            checks["toolsRetired"] = True
            self.draw_completion(draw, puzzle, width, progress, session or state["id"], regions, checks)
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
        unit = 34 if L["small"] else 51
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
        sign_w, sign_h = (110,17) if L["small"] else (134,20)
        sign = rect((image.width-sign_w)/2,tray[1]-7,sign_w,sign_h)
        regions["trayTitle"] = sign
        panel(draw,sign,fill=PAPER,radius=6)
        text(draw,f"待拼{len(state['derived']['candidateIds'])}片",sign,11 if L["small"] else 13,checks,max_lines=1)
        for x in (sign[0]+8,right(sign)-8):
            draw.ellipse((x-2,sign[1]+6,x+2,sign[1]+10),fill=COPPER)
        count = state["derived"]["pageCount"]
        checks["trayPage"] = {"page":state["page"],"count":count,"dots":count if count>1 else 0,"input":"horizontal-swipe"}
        if count>1:
            for i in range(count):
                x=right(tray)-24-(count-1-i)*8
                y=tray[1]+12
                draw.ellipse((x-2,y-2,x+2,y+2),fill=TEAL if i+1==state["page"] else MUTED)

    def draw_bottom(self, image, state, regions, checks, restart_available=False):
        draw = image.draw
        panel(draw, regions["bottom"], fill="#d9c5a4")
        for name, label in (("rotate", "旋转"), ("undo", "撤销"), ("hint", "提示")):
            button(draw, regions[f"touch:{name}"], label, checks, enabled=state["derived"]["tools"][name] or (name == "undo" and restart_available))

    def draw_hint(self, image, state, puzzle, regions, L, checks, *, top_enabled=True):
        draw = image.draw
        derived = state["derived"]
        hint = state.get("hint")
        teaching = state.get("teachingMode") == "open" and derived.get("teachingCopy")
        checks["teachingVisible"] = bool(teaching)
        note = state.get("error") or ("选中一片 · 可旋转或拖放" if state.get("selected") else
            "看图案与边缘 · 横滑切换" if derived["pageCount"]>1 else "看图案与边缘。")
        if state.get("drag"):
            note = "中性预览 · 松手后才判定"
        if os.environ.get("SC_LOFI_TEST_LONG_COPY") == "1":
            note = "用于验证溢出必须拒绝的长文案"*20
        size = 10 if L["small"] else 11
        quiet = note.startswith("看图案与边缘")
        text(draw, note, regions["note"], size, checks, fill="#9a8569" if quiet else MUTED, max_lines=1)
        if quiet:
            x, y = center(regions["note"])
            x_span = draw.textlength(note, font=font(size))/2 + 7
            length = 14 if L["small"] else 18
            for side in (-1, 1):
                draw.line([(x+side*x_span, y), (x+side*(x_span+length), y)], fill="#b7a68f")
        if not top_enabled or not (teaching or (hint and derived["hintPaperVisible"])):
            return
        box = regions["goal"]
        assert box == regions["hint"]
        panel(draw,box)
        regions.pop("touch:reference",None)
        for key in ("progressLabel", "progressValue"):
            regions.pop(key, None)
        checks.pop("topProgress", None)
        checks["controls"] = [control for control in checks["controls"] if control.get("action",{}).get("overlay")!="reference"]
        answer = bool(derived.get("answerVisible") and not teaching)
        label = None
        if teaching:
            title,copy,label = teaching["title"],teaching["text"],"跳过"
        else:
            title = ("观察","关系","具体一步")[hint["layer"]-1]
            copy = derived["hintText"] or "提示"
            if hint["layer"]<3:
                label = "下一层"
            elif derived["hintNeedsLocate"]:
                label = "显示一步" if derived["hintTargetPage"]==state["page"] else f"去第{derived['hintTargetPage']}页"
        left = box[0]+10
        if answer:
            piece = next(p for p in puzzle["pieces"] if p["id"]==hint["target"])
            self.draw_piece(image,puzzle,piece,left+13,box[1]+box[3]/2,22,0,outline=TEAL)
            left += 33
        checks["hintFontSize"] = 10 if L["small"] else 12
        control = regions["touch:hint-next" if label else "touch:hint-hide"]
        width = control[0]-left-8
        progress = f"{derived['count']}/{derived['total']}"
        text(draw,f"{title} · {progress}",rect(left,box[1]+3,width,23),12 if L["small"] else 15,checks,bold=True,align="left",max_lines=1)
        text(draw,copy,rect(left,box[1]+25,width,box[3]-26),checks["hintFontSize"],checks,align="left",max_lines=2,line_gap=1)
        if label:
            button(draw,regions["touch:hint-next"],label,checks)
        button(draw,regions["touch:hint-hide"],"收起",checks)
        checks["topHint"] = True

    def draw_restart_notice(self, draw, goal, progress, regions, checks, *, failed, restore_old):
        panel(draw, goal)
        x, y, w, _ = goal
        small = w == 296
        regions.pop("touch:reference", None)
        regions.pop("touch:hint-next", None)
        regions.pop("touch:hint-hide", None)
        checks["controls"] = [control for control in checks["controls"] if control["label"] != "查看"]
        failed_title_size, restart_title_size = (12, 14) if small else (14, 17)
        text(draw, "保存失败" if failed else "已重开", rect(x+10, y+2, 116, 21),
             failed_title_size if failed else restart_title_size, checks, align="left")
        text(draw, "新局仍可继续" if failed else "撤销可回上局", rect(x+10, y+23, 116, 21),
             10 if small else 12, checks, fill=MUTED, align="left")
        if failed:
            for key in ("progressLabel", "progressValue"):
                regions.pop(key, None)
            checks.pop("topProgress", None)
            retry, old = ((197,48,44,44), (249,48,54,44)) if small else ((230,75,50,44), (292,75,66,44))
            actions = [("retry", "重试", retry)]
            if restore_old:
                actions.append(("previous", "回旧局", old))
            for key, label, bounds in actions:
                box = rect(*bounds)
                regions[f"touch:restart-{key}"] = box
                button(draw, box, label, checks)
        else:
            draw_progress(draw, goal, progress, regions, checks)

    def draw_completion(self, draw, puzzle, width, progress, status, regions, checks):
        small = width == 320
        if status == "complete-reveal":
            box = rect(*((107,469,106,44) if small else (135,737,120,48)))
            regions["touch:skip-animation"] = box
            title = rect(60, 424 if small else 638, width-120, 32)
            bundled_label(draw, "航图已拼完整", title, 15 if small else 19, JOURNAL_FONT, checks)
            button(draw, box, "跳过", checks)
            return
        confirmed = status in ("completion-confirmed", "completion-late")
        title, copy = {
            "completion-unknown": ("结果待确认", "完整航图已拼好"),
            "completion-failed": ("尚未保存", "完整航图已拼好 · 可以离开"),
        }.get(status, ("保存确认中", "完整航图已拼好"))
        if confirmed:
            title, copy = "成果已确认", f"{puzzle['title']} · 已拼合 {progress}"
        receipt = rect(*((22,405,276,68) if small else (37,632,316,83)))
        exit_box = rect(*((57,481,206,44) if small else (75,737,240,48)))
        regions["completionReceipt"] = receipt
        regions["touch:completion-exit"] = exit_box
        panel(draw, receipt, fill="#f3dfbe", outline="#c9a877", radius=8)
        x, y, w, _ = receipt
        bundled_label(draw, title, rect(x+10, y+(6 if small else 8), w-20, 26 if small else 34),
                      16 if small else 21, JOURNAL_FONT, checks)
        bundled_label(draw, copy, rect(x+10, y+(33 if small else 41), w-20, 22 if small else 28),
                      12 if small else 14, JOURNAL_FONT, checks, fill=MUTED)
        label = "返回航线" if confirmed else "离开"
        panel(draw, exit_box, fill="#8b502c", outline="#9b663e", radius=round(exit_box[3]*.34))
        bundled_label(draw, label, exit_box, 13, JOURNAL_FONT, checks, fill="#fff5e0")
        checks["controls"].append({"label": label, "rect": exit_box, "enabled": True, "action": {"type": "leave"}})
        checks["completionReceipt"] = {"title": title, "copy": copy, "exit": label}

    def draw_preview_route(self, image, puzzle, regions, checks):
        small = image.width == 320
        frame = rect(*((18,72,284,424) if small else (28,128,334,570)))
        x, y, w, h = frame
        regions.clear()
        regions["previewRoute"] = frame
        checks["standaloneRoute"] = True
        draw = image.draw
        panel(draw, frame)
        text(draw, "试玩航线", rect(x+20,y+20,w-40,40), 20 if small else 25, checks)
        text(draw, "J01 · J04 · J07 · J21", rect(x+20,y+64,w-40,24), 11 if small else 14, checks, fill=MUTED)
        for index, level_id in enumerate(("J01", "J04", "J07", "J21")):
            box = rect(x+28, y+(108 if small else 126)+index*(66 if small else 86), w-56, 44 if small else 48)
            regions[f"touch:enter-{level_id}"] = box
            button(draw, box, f"{level_id} · {self.data['puzzles'][level_id]['title']}", checks)
        text(draw, f"{puzzle['id']} 已退出到试玩航线", rect(x+20,y+h-42,w-40,24), 10 if small else 12, checks, fill=MUTED)

    def draw_session_menu(self, draw, width, regions, checks):
        small = width == 320
        x, y, w, h = (36, 118, 248, 306) if small else (44, 241, 302, 346)
        padding = 15 if small else 18
        panel(draw, rect(x, y, w, h))
        text(draw, "菜单", rect(x, y+10, w, 32), 20, checks, bold=True)
        row_h = 44 if small else 50
        for index, (key, label, enabled) in enumerate((("music", "音乐", True), ("sound", "音效", True), ("reduce-motion", "减少动态效果", False))):
            row_y = y+(46 if small else 58)+index*row_h
            row = rect(x+padding, row_y, w-2*padding, 44)
            regions[f"touch:menu-{key}"] = row
            text(draw, label, inset(row, 5), 13 if small else 15, checks, align="left")
            draw.line((row[0], row_y, right(row), row_y), fill=COPPER)
            switch = rect(right(row)-52, row_y+12, 44, 20)
            panel(draw, switch, fill="#babf9b" if enabled else "#e8ddc7", radius=10)
            knob_x = right(switch)-18 if enabled else switch[0]+2
            draw.ellipse(xy(rect(knob_x, switch[1]+2, 16, 16)), fill="#fff3dc", outline=COPPER)
        actions_y = y+(191 if small else 223)
        button_h = 44 if small else 48
        inner_w = w-2*padding
        column = (inner_w-10)/2
        for key, label, box in (
            ("guide", "玩法说明", rect(x+padding, actions_y, column, button_h)),
            ("restart", "重玩本关", rect(x+padding+column+10, actions_y, column, button_h)),
            ("continue", "继续游戏", rect(x+padding, actions_y+button_h+12, inner_w, button_h)),
        ):
            regions[f"touch:menu-{key}"] = box
            button(draw, box, label, checks, fill="#d8bf97" if key == "continue" else None)

    def draw_modal(self, image, state, puzzle, regions, checks):
        draw = dim(image)
        checks["modalKeepsContext"] = True
        width, height = image.size
        kind = state["overlay"]
        if kind == "menu":
            self.draw_session_menu(draw, width, regions, checks)
            return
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
        text(draw, "玩法", rect(m[0] + 12, m[1] + 12, m[2] - 76, 36), 18, checks, bold=True)
        text(draw, "五步图文说明可从菜单打开。关闭后回到当前拼图。", rect(m[0] + 22, m[1] + 68, m[2] - 44, 72), 14, checks, max_lines=3)

    def guide_source(self, state, viewport, page):
        if page == 1:
            return self.source(state["puzzle"]).copy()
        image, evidence = self.draw_scene(state, viewport)
        regions = evidence["regions"]
        if page in (2, 3):
            return image.crop(tuple(map(int, (regions["tray"][0],regions["tray"][1]-7,right(regions["tray"]),bottom(regions["bottom"])))))
        board = regions["board"]
        top = regions["goal"][1] if page == 5 else board[1]
        return image.crop(tuple(map(int, (regions["goal"][0],top,right(regions["goal"]),bottom(board)+5))))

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
        source = self.guide_source(state, image.size, frame["guide"]["page"])
        area = rect(m[0] + 14, m[1] + 58, m[2] - 28, 250)
        source.thumbnail((int(area[2]), int(area[3])), Image.Resampling.LANCZOS)
        image.paste(source, (int(area[0] + (area[2] - source.width) / 2), int(area[1] + (area[3] - source.height) / 2)))
        copies = [
            "免费查看完整航图，关闭回到原局。",
            "点选拼片；横滑找片，朝向会保留。",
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
            assert scene["status"] == "session-corrupt"
            title = "存档需恢复"
            copy, label = "原始坏档已保留；以独立新尝试恢复，不覆盖原档。", "重玩"
            extra = "产品目标 · 试玩使用恢复入口"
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
        status = frame.get("transactionId")
        restart_states = ("session-restarted", "session-restart-undone", "session-restart-failed", "session-restored-old")
        image, evidence = self.draw_scene(state, frame["viewport"], frame, session=status)
        if status in restart_states:
            evidence["checks"]["nonBlockingSession"] = True
        elif status and frame["region"] == "modal":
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
            "scope": "五道代表题低保真；两档现行画面按独立试玩同步，未接入状态为产品目标；宿主与真机另验。",
            "sourceContracts": data["sources"]["_contracts"],
            "fonts": [{"role": role, "path": str(path), "sha256": sha256(ROOT / path)}
                      for role, path in (("diagram", font_path()), ("diagram-bold", font_path(True)),
                                         ("top-progress", COUNT_FONT.relative_to(ROOT)),
                                         ("completion-receipt", JOURNAL_FONT.relative_to(ROOT)))],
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
