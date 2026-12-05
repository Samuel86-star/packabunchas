#!/usr/bin/env python3
"""Render the revised Godot star-chart-puzzle low-fi design drafts (320x568 & 390x844).

Uses real puzzle images, real cut-config piece paths, and real state snapshots from
godot/source/tools/star-chart-puzzle-planning/export-data.mjs, while asserting all touch-zone
dimensions (>=44x44), inter-control gaps (>=8px), safe areas, and tab clearances.
"""
import argparse
import json
import math
import subprocess
import tempfile
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[2]
EXPORTER = ROOT / "godot/source/tools/star-chart-puzzle-planning/export-data.mjs"

FONT_REG = Path("/System/Library/Fonts/STHeiti Light.ttc")
FONT_BOLD = Path("/System/Library/Fonts/STHeiti Medium.ttc")
COUNT_FONT = ROOT / "art/fonts/storybook-display.ttf"
JOURNAL_FONT = ROOT / "art/fonts/star-chart-puzzle/journal.ttf"

# Low-fi palette encoding the observatory drafting-table value hierarchy
SHEET_BG = "#f2efe7"
SHEET_INK = "#253438"
SHEET_MUTED = "#5e6c6e"

DESK_DARK = (34, 52, 59)       # Deep matte observatory teal-slate
DESK_LIT = (66, 82, 74)        # Subtle top-left warm goose-neck light falloff
NAV_BADGE = "#1f353c"
NAV_EDGE = "#7d8d8c"
CAPSULE_FILL = "#1b2e35"
CAPSULE_EDGE = "#6a7d80"

PAPER = "#f3ede0"              # Goal strip / receipt warm paper
PAPER_EDGE = "#a88f68"
PAPER_INK = "#2d2822"
PAPER_MUTED = "#6d6355"

WELL_FILL = "#cbc4b5"          # Recessed warm-grey empty puzzle well (darker than cloud pieces)
WELL_LINE = "#928979"
BRASS_LIT = "#cfa96d"          # Top-left lit brass rim edge
BRASS_MID = "#9d7a47"
BRASS_DARK = "#594429"         # Bottom-right shaded brass edge

TRAY_INLAY = "#dad3c4"         # Matte warm-grey linen/paper inlay for crisp light-piece contrast
TRAY_RIM = "#6f533a"
PLAQUE_FILL = "#efe7d6"

LEATHER_BASE = "#4b3628"
LEATHER_BTN = "#634634"
LEATHER_BTN_DIS = "#3e332c"
LEATHER_EDGE = "#8e6a49"
LEATHER_TEXT = "#f5ecd9"
LEATHER_TEXT_DIS = "#9a8f82"

ENAMEL_TEAL = "#1e4b4f"        # Rotate button (matches packing enamel language)
ENAMEL_BRASS = "#d2ad6d"
ENAMEL_ICON = "#faf4e6"

SELECT_COPPER = "#c88a36"
TOUCH_GUIDE = "#58a6a0"        # Subtle dashed touch-zone indicator in low-fi annotations

J04_ROUTE = [
    (0.242, 0.514), (0.196, 0.494), (0.172, 0.466), (0.191, 0.437),
    (0.248, 0.408), (0.325, 0.384), (0.418, 0.361), (0.511, 0.339),
    (0.566, 0.316), (0.571, 0.285), (0.548, 0.259), (0.489, 0.232),
    (0.435, 0.210), (0.413, 0.188), (0.443, 0.169), (0.497, 0.161),
    (0.555, 0.163), (0.609, 0.173), (0.637, 0.181),
]
J04_LIGHTS = [
    (0.786, 0.186, 0.045), (0.714, 0.193, 0.015), (0.744, 0.193, 0.015),
    (0.796, 0.193, 0.015), (0.835, 0.193, 0.015), (0.869, 0.193, 0.015),
    (0.855, 0.607, 0.036), (0.262, 0.764, 0.024), (0.320, 0.763, 0.024),
    (0.380, 0.766, 0.024),
]


def rect(x, y, w, h):
    return (float(x), float(y), float(w), float(h))


def xy(r):
    return (r[0], r[1], r[0] + r[2], r[1] + r[3])


def right(r):
    return r[0] + r[2]


def bottom(r):
    return r[1] + r[3]


def center(r):
    return (r[0] + r[2] / 2.0, r[1] + r[3] / 2.0)


def inset(r, n):
    return rect(r[0] + n, r[1] + n, r[2] - 2 * n, r[3] - 2 * n)


def rects_gap_y(top_r, bot_r):
    return bot_r[1] - bottom(top_r)


def rects_gap_x(left_r, right_r):
    return right_r[0] - right(left_r)


@lru_cache(maxsize=64)
def get_font(size, bold=False, kind="ui"):
    path = COUNT_FONT if kind == "count" else JOURNAL_FONT if kind == "journal" else (FONT_BOLD if bold else FONT_REG)
    return ImageFont.truetype(str(path), int(size))


def draw_text(draw, value, box, size, fill=PAPER_INK, bold=False, align="center", kind="ui", line_gap=2):
    f = get_font(size, bold=bold, kind=kind)
    lines = str(value).split("\n")
    metrics = []
    max_w = 0
    total_h = 0
    for idx, line in enumerate(lines):
        l, t, r, b = draw.textbbox((0, 0), line, font=f)
        lw, lh = r - l, b - t
        metrics.append((line, l, t, lw, lh))
        max_w = max(max_w, lw)
        total_h += lh + (line_gap if idx else 0)
    if max_w > box[2] + 1.5 or total_h > box[3] + 2.0:
        raise AssertionError(f"Text overflow: {value!r} ({max_w:.1f}x{total_h:.1f}) in {box}")
    y = box[1] + (box[3] - total_h) / 2.0
    for line, l, t, lw, lh in metrics:
        x = box[0] - l if align == "left" else box[0] + (box[2] - lw) / 2.0 - l
        draw.text((x, y - t), line, font=f, fill=fill)
        y += lh + line_gap


def draw_dashed_rect(draw, box, color, width=1, dash=4, gap=3):
    x0, y0, x1, y1 = xy(box)
    for (ax, ay, bx, by) in ((x0, y0, x1, y0), (x1, y0, x1, y1), (x1, y1, x0, y1), (x0, y1, x0, y0)):
        length = math.hypot(bx - ax, by - ay)
        if length <= 0:
            continue
        dx, dy = (bx - ax) / length, (by - ay) / length
        pos = 0.0
        while pos < length:
            end = min(pos + dash, length)
            draw.line((ax + dx * pos, ay + dy * pos, ax + dx * end, ay + dy * end), fill=color, width=width)
            pos += dash + gap


def cubic(a, b, c, d, t):
    return (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d


def piece_path(piece):
    points = []

    def edge(x, y, dx, dy, sign):
        def at(t, n):
            return (x + dx * t + dy * n, y + dy * t - dx * n)

        def line(t, n):
            points.append(at(t, n))

        def curve(a, b, c, d, e, f):
            p0, p1, p2, p3 = points[-1], at(a, b), at(c, d), at(e, f)
            for i in range(1, 9):
                t = i / 8.0
                points.append((cubic(p0[0], p1[0], p2[0], p3[0], t), cubic(p0[1], p1[1], p2[1], p3[1], t)))

        line(0.35, 0)
        if sign:
            curve(0.44, 0, 0.39, 0.04 * sign, 0.39, 0.10 * sign)
            curve(0.39, 0.23 * sign, 0.61, 0.23 * sign, 0.61, 0.10 * sign)
            curve(0.61, 0.04 * sign, 0.56, 0, 0.65, 0)
        else:
            line(0.65, 0)
        line(1, 0)

    points.append((0, 0))
    edge(0, 0, 1, 0, piece["edges"]["top"])
    edge(1, 0, 0, 1, piece["edges"]["right"])
    edge(1, 1, -1, 0, piece["edges"]["bottom"])
    edge(0, 1, 0, -1, piece["edges"]["left"])
    return points


def build_layout(puzzle, width, height, *, safe_bottom=34, signed_proof=False):
    small = width == 320
    if small:
        safe_bottom = 34 if signed_proof else min(34, max(0, safe_bottom))
        released = 34 - safe_bottom
        nav_y = 0
        back_touch = rect(4, nav_y, 44, 44)
        menu_touch = rect(56, nav_y, 44, 44)
        capsule = rect(231, 9, 67, 26)
        goal = rect(12, 44, 296, 44)
        thumb = rect(20, 44, 44, 44)
        teach_skip = rect(208, 44, 44, 44)
        teach_hide = rect(260, 44, 44, 44)

        board_y = 99
        rim_pad = 5
        cells = {}

        tray = rect(12, 344 + released, 296, 142)
        plaque = rect(108, 328 + released, 104, 14)
        page_box = rect(248, 363 + released, 45, 6)
        slot_xs = (92, 160, 228)
        slot_y = center(tray)[1]
        piece_unit = 41
        grab_w, grab_h = 56, 44
        rot_cy = 458 + released
        rot_visual_cy = rot_cy
        rot_d = 28
        note_box = rect(24, 424 + released, 272, 10)

        bottom_bar = rect(12, 489 + released, 296, 45)
        undo_btn = rect(20, 490 + released, 135, 44)
        hint_btn = rect(165, 490 + released, 135, 44)

        reveal_title = rect(22, 368 + released, 276, 30)
        skip_btn = rect(107, 416 + released, 106, 44)
        receipt = rect(22, 364 + released, 276, 86)
        exit_btn = rect(57, 468 + released, 206, 46)
    else:
        safe_bottom = 0
        nav_y = 19
        back_touch = rect(12, nav_y, 44, 44)
        menu_touch = rect(64, nav_y, 44, 44)
        capsule = rect(301, 28, 67, 26)
        goal = rect(20, 70, 350, 60)
        thumb = rect(28, 76, 48, 48)
        teach_skip = rect(246, 78, 56, 44)
        teach_hide = rect(310, 78, 52, 44)

        board_y = 153
        rim_pad = 13
        cells = {2: 139, 3: 104, 4: 82}

        tray = rect(20, 598, 350, 172)
        plaque = rect(128, 578, 134, 20)
        page_box = rect(310, 617, 45, 6)
        slot_xs = (104, 195, 286)
        slot_y = center(tray)[1]
        piece_unit = 62
        grab_w, grab_h = 78, 68
        rot_cy = 750
        rot_visual_cy = rot_cy
        rot_d = 32
        note_box = rect(36, 711, 318, 12)

        bottom_bar = rect(20, 776, 350, 56)
        undo_btn = rect(30, 782, 159, 44)
        hint_btn = rect(201, 782, 159, 44)

        reveal_title = rect(34, 624, 322, 34)
        skip_btn = rect(135, 678, 120, 44)
        receipt = rect(34, 616, 322, 92)
        exit_btn = rect(75, 730, 240, 48)

    if signed_proof:
        # Keep the signed static plates reproducible after runtime geometry revisions.
        if small:
            goal, thumb = rect(12, 46, 296, 52), rect(20, 50, 44, 44)
            teach_skip, teach_hide = rect(208, 50, 44, 44), rect(260, 50, 44, 44)
            board_y, rim_pad, cells = 112, 4, {2: 76, 3: 57, 4: 46}
            tray, plaque, page_box = rect(12, 365, 296, 93), rect(108, 357, 104, 16), rect(266, 369, 36, 13)
            slot_xs, slot_y, piece_unit, grab_w, grab_h = (84, 160, 236), 402, 32, 56, 44
            note_box = rect(24, 439, 272, 15)
            rot_cy = 454
            bottom_bar = rect(12, 480, 296, 52)
            undo_btn, hint_btn = rect(20, 484, 135, 44), rect(165, 484, 135, 44)
        else:
            board_y, rim_pad, cells = 148, 5, {2: 144, 3: 109, 4: 87}
            tray, plaque, page_box = rect(20, 612, 350, 118), rect(128, 602, 134, 20), rect(316, 618, 44, 15)
            slot_xs, slot_y, piece_unit, grab_w, grab_h = (103, 195, 287), 666, 48, 72, 64
            note_box = rect(36, 708, 318, 16)
            rot_cy = 728
            bottom_bar = rect(20, 756, 350, 56)
            undo_btn, hint_btn = rect(30, 762, 159, 44), rect(201, 762, 159, 44)
        rot_visual_cy = rot_cy
        cell = cells[puzzle["cols"]]
        plaque_gap = 10
    else:
        note_box = rect(tray[0] + 12, bottom(tray) - (29 if small else 30), tray[2] - 24, 14)
        plaque_gap = 4 if small else 10
        cell = min(cells.get(puzzle["cols"], (width - 42) // puzzle["cols"]),
                   (plaque[1] - plaque_gap - rim_pad - board_y) // puzzle["rows"])
    board_w = puzzle["cols"] * cell
    board_h = puzzle["rows"] * cell
    board = rect((width - board_w) / 2.0, board_y, board_w, board_h)
    board_outer = inset(board, -rim_pad)

    slots = []
    rot_touches = []
    grab_y = slot_y + (1 if small and not signed_proof else 0)
    if not signed_proof:
        rot_cy = grab_y - grab_h / 2 - 8 - 22
        rot_visual_cy = rot_cy + (6 if small else 1.5)
    for sx in slot_xs:
        slots.append(rect(sx - grab_w / 2.0, grab_y - grab_h / 2.0, grab_w, grab_h))
        rot_touches.append(rect(sx - 22.0, rot_cy - 22.0, 44.0, 44.0))

    # Hard layout assertions (guarantee zero overlap and spec compliance)
    usable_bottom = height - safe_bottom
    assert bottom(bottom_bar) <= usable_bottom, f"{width}: bottom bar crosses safe area"
    assert bottom(exit_btn) <= usable_bottom, f"{width}: exit button crosses safe area"
    assert rects_gap_x(back_touch, menu_touch) >= 8
    assert rects_gap_x(teach_skip, teach_hide) >= 8
    assert rects_gap_x(undo_btn, hint_btn) >= 8
    assert rects_gap_y(board_outer, plaque) >= plaque_gap, f"{width}: board too close to plaque"
    # The outer tab coordinate is 0.70 of the unit; runtime also tests the
    # actual authored outlines through the EaseInOutCubic spin at 0.88 scale.
    max_tab_half = 0.70 * piece_unit
    assert (slot_y - max_tab_half) - bottom(plaque) >= 2.5, f"{width}: top tab too close to plaque"
    if signed_proof:
        assert (rot_visual_cy - rot_d / 2.0) - (slot_y + max_tab_half) >= 4.5, f"{width}: bottom tab too close to rotate visual"
    for i in range(3):
        assert slots[i][2] >= 44 and slots[i][3] >= 44
        assert rot_touches[i][2] == 44 and rot_touches[i][3] == 44
        assert rot_visual_cy - rot_d / 2 >= rot_touches[i][1]
        assert rot_visual_cy + rot_d / 2 <= bottom(rot_touches[i])
        assert max(rects_gap_y(slots[i], rot_touches[i]), rects_gap_y(rot_touches[i], slots[i]), rects_gap_x(rot_touches[i], slots[i]), rects_gap_x(slots[i], rot_touches[i])) >= 8.0, f"{width}: slot {i} touch collides with rotate touch"
        assert rects_gap_y(rot_touches[i], undo_btn) >= 8.0, f"{width}: rotate touch collides with bottom buttons"
        if i < 2:
            assert rects_gap_x(slots[i], slots[i + 1]) >= 8.0
            if signed_proof:
                assert rects_gap_x(rot_touches[i], slots[i + 1]) >= 8.0
                assert rects_gap_x(slots[i], rot_touches[i + 1]) >= 8.0
    # Skip vs exit vertical separation (no same-spot misclick, >=8px gap!)
    assert rects_gap_y(skip_btn, exit_btn) >= 8.0, f"{width}: skip too close to exit button"

    return {
        "small": small,
        "width": width,
        "height": height,
        "safe_bottom": safe_bottom,
        "back": back_touch,
        "menu": menu_touch,
        "capsule": capsule,
        "goal": goal,
        "thumb": thumb,
        "teach_skip": teach_skip,
        "teach_hide": teach_hide,
        "board": board,
        "board_outer": board_outer,
        "cell": cell,
        "tray": tray,
        "plaque": plaque,
        "page_box": page_box,
        "slot_xs": slot_xs,
        "slot_y": slot_y,
        "piece_unit": piece_unit,
        "slots": slots,
        "rot_cy": rot_cy,
        "rot_visual_cy": rot_visual_cy,
        "rot_d": rot_d,
        "rot_touches": rot_touches,
        "note_box": note_box,
        "bottom_bar": bottom_bar,
        "undo": undo_btn,
        "hint": hint_btn,
        "reveal_title": reveal_title,
        "skip_btn": skip_btn,
        "receipt": receipt,
        "exit_btn": exit_btn,
    }


def rotate_visual_center_y(piece, layout):
    """Keep a piece-bound face close to the largest of its four resting outlines."""
    points = piece_path(piece)
    span = max(max(p[axis] for p in points) - min(p[axis] for p in points) for axis in (0, 1))
    upper_tip = center(layout["tray"])[1] - span * layout["piece_unit"] / 2
    lower_edge = min(upper_tip - 4, layout["rot_cy"] + 22 - 1)
    return lower_edge - layout["rot_d"] / 2


class DraftRenderer:
    def __init__(self, data):
        self.data = data
        self.sources = {}
        self.scaled = {}

    def source(self, puzzle_id):
        if puzzle_id not in self.sources:
            self.sources[puzzle_id] = Image.open(ROOT / self.data["sources"][puzzle_id]["file"]).convert("RGBA")
        return self.sources[puzzle_id]

    def full(self, puzzle, unit):
        key = (puzzle["id"], unit)
        if key not in self.scaled:
            self.scaled[key] = self.source(puzzle["id"]).resize(
                (unit * puzzle["cols"], unit * puzzle["rows"]), Image.Resampling.LANCZOS
            )
        return self.scaled[key]

    @staticmethod
    def transform_outline(points, cx, cy, unit, turn):
        out = []
        for x, y in points:
            dx, dy = (x - 0.5) * unit, (y - 0.5) * unit
            for _ in range(turn % 4):
                dx, dy = -dy, dx
            out.append((cx + dx, cy + dy))
        return out

    def paper_center_y(self, piece, unit, turn, tray):
        """Centre the real rotated silhouette, including tabs, in the whole paper."""
        outline = self.transform_outline(piece_path(piece), 0, 0, unit, turn)
        top = min(y for _, y in outline)
        bottom_edge = max(y for _, y in outline)
        cy = center(tray)[1] - (top + bottom_edge) / 2
        assert abs((top + cy + bottom_edge + cy) / 2 - center(tray)[1]) < .001
        return cy

    def draw_piece(self, image, puzzle, piece, cx, cy, unit, turn=0, fill=None, outline="#8d7654", width=1, shadow=False):
        unit = int(round(unit))
        points = piece_path(piece)
        transformed = self.transform_outline(points, cx, cy, unit, turn)
        if fill:
            image.draw.polygon(transformed, fill=fill)
            image.draw.line(transformed + [transformed[0]], fill=outline, width=width, joint="curve")
            return
        if shadow:
            sh = [(x + 1.5, y + 2.0) for x, y in transformed]
            image.draw.polygon(sh, fill="#9a9080")
        pad = unit
        tile = Image.new("RGBA", (unit * 3, unit * 3), (0, 0, 0, 0))
        tile.paste(self.full(puzzle, unit), (pad - piece["col"] * unit, pad - piece["row"] * unit))
        mask = Image.new("L", tile.size, 0)
        ImageDraw.Draw(mask).polygon([(pad + x * unit, pad + y * unit) for x, y in points], fill=255)
        tile.putalpha(mask)
        if turn:
            tile = tile.rotate(-90 * turn, resample=Image.Resampling.BICUBIC, expand=False)
        image.paste(tile, (int(round(cx - tile.width / 2)), int(round(cy - tile.height / 2))), tile)
        image.draw.line(transformed + [transformed[0]], fill=outline, width=width, joint="curve")

    def make_desk_bg(self, width, height, safe_bottom):
        """Full-screen matte observatory drafting desk with subtle top-left warm light."""
        img = Image.new("RGB", (width, height), DESK_DARK)
        px = img.load()
        light_x, light_y = width * 0.08, height * 0.08
        radius = width * 0.95
        for y in range(height):
            for x in range(width):
                dist = math.hypot((x - light_x) * 0.9, (y - light_y) * 0.72)
                t = max(0.0, 1.0 - dist / radius)
                t = t * t * 0.78
                r = int(DESK_DARK[0] + (DESK_LIT[0] - DESK_DARK[0]) * t)
                g = int(DESK_DARK[1] + (DESK_LIT[1] - DESK_DARK[1]) * t)
                b = int(DESK_DARK[2] + (DESK_LIT[2] - DESK_DARK[2]) * t)
                px[x, y] = (r, g, b)
        draw = ImageDraw.Draw(img)
        # Subtle drafting-table border bevel lines (low-fi structural cue)
        draw.rectangle((4, 4, width - 5, height - 5), outline="#2e444c", width=1)
        if safe_bottom > 0:
            sy = height - safe_bottom
            draw.line((10, sy, width - 10, sy), fill="#4a636b", width=1)
            draw_text(draw, "底部安全区 34px（延续深青制图台）", rect(12, sy + 7, width - 24, 18), 9, fill="#7c969d")
        img.draw = draw
        return img

    def draw_nav(self, draw, L):
        # Back & Settings with shared Godot dark leather square-rounded badge (38x38 visual in 44x44 touch)
        for key in ("back", "menu"):
            tb = L[key]
            cx, cy = center(tb)
            vis = rect(cx - 19, cy - 19, 38, 38)
            draw.rounded_rectangle(xy(vis), radius=9, fill=NAV_BADGE, outline=NAV_EDGE, width=1)
            if key == "back":
                draw.line([(cx + 3, cy - 7), (cx - 4, cy), (cx + 3, cy + 7)], fill=ENAMEL_ICON, width=2)
            else:
                # Gear icon (Settings) matching Loading / Home / Route / Packing / Signal Godot HUD
                r_out, r_in = 8.5, 4.0
                for deg in range(0, 360, 45):
                    rad = math.radians(deg)
                    draw.line(
                        (cx + math.cos(rad) * 5.5, cy + math.sin(rad) * 5.5, cx + math.cos(rad) * r_out, cy + math.sin(rad) * r_out),
                        fill=ENAMEL_ICON,
                        width=2,
                    )
                draw.ellipse((cx - 6, cy - 6, cx + 6, cy + 6), fill=ENAMEL_ICON)
                draw.ellipse((cx - r_in, cy - r_in, cx + r_in, cy + r_in), fill=NAV_BADGE)
        draw.rounded_rectangle(xy(L["capsule"]), radius=13, fill=CAPSULE_FILL, outline=CAPSULE_EDGE, width=1)
        draw_text(draw, "•••  ○", L["capsule"], 11, fill="#c9d6d8")

    def draw_goal(self, image, state, puzzle, L, teaching=False, feedback=None):
        draw = image.draw
        g = L["goal"]
        small = L["small"]
        draw.rounded_rectangle(xy(g), radius=8, fill=PAPER, outline=PAPER_EDGE, width=1)
        # Thumbnail ("查看全图" entry)
        th = L["thumb"]
        face = ImageOps.fit(self.source(puzzle["id"]), (int(th[2]), int(th[3])), Image.Resampling.LANCZOS, centering=(0.62, 0.30))
        image.paste(face, (int(th[0]), int(th[1])))
        draw.rectangle(xy(th), outline=BRASS_MID, width=1)
        tag = rect(th[0] + 2, bottom(th) - 14, th[2] - 4, 12)
        draw.rounded_rectangle(xy(tag), radius=2, fill=ENAMEL_TEAL)
        draw_text(draw, "查看", tag, 8 if small else 9, fill=ENAMEL_ICON)

        progress = f"{state['derived']['count']}/{state['derived']['total']}"
        left_x = right(th) + 8
        if teaching:
            # Keep gameplay title, brief rule, progress count, skip & hide cleanly separated
            prog_w = 46 if small else 54
            prog_x = L["teach_skip"][0] - prog_w - 6
            text_w = prog_x - left_x - 4
            draw_text(draw, "拼合星图", rect(left_x, g[1] + 5, text_w, 18), 12 if small else 15, fill=PAPER_INK, bold=True, align="left")
            draw_text(
                draw,
                "拖一片进图框\n放错回原位",
                rect(left_x, g[1] + 22, text_w, g[3] - 25),
                9 if small else 11,
                fill=PAPER_MUTED,
                align="left",
            )
            draw.line((prog_x - 2, g[1] + 8, prog_x - 2, bottom(g) - 8), fill="#d4c6ae", width=1)
            draw_text(draw, "已拼合", rect(prog_x, g[1] + 6, prog_w, 12), 8 if small else 9, fill=PAPER_MUTED, kind="count")
            draw_text(draw, progress, rect(prog_x, g[1] + 20, prog_w, 26), 16 if small else 20, fill=PAPER_INK, kind="count")
            for btn, label, fill in ((L["teach_skip"], "跳过", "#e5dac3"), (L["teach_hide"], "收起", "#e5dac3")):
                draw.rounded_rectangle(xy(btn), radius=6, fill=fill, outline=PAPER_EDGE, width=1)
                draw_text(draw, label, btn, 10 if small else 12, fill=PAPER_INK)
        else:
            prog_w = 56 if small else 68
            prog_x = right(g) - prog_w - 6
            text_w = prog_x - left_x - 6
            title = f"{puzzle['id']} · {puzzle['title']}"
            draw_text(draw, title, rect(left_x, g[1] + 6, text_w, 20), 13 if small else 16, fill=PAPER_INK, bold=True, align="left")
            draw_text(draw, feedback or "拼合星图", rect(left_x, g[1] + 28, text_w, 18), 10 if small else 12, fill=PAPER_MUTED, align="left")
            draw.line((prog_x - 3, g[1] + 8, prog_x - 3, bottom(g) - 8), fill="#d4c6ae", width=1)
            draw_text(draw, "已拼合", rect(prog_x, g[1] + 6, prog_w, 13), 9 if small else 10, fill=PAPER_MUTED, kind="count")
            draw_text(draw, progress, rect(prog_x, g[1] + 20, prog_w, 28), 18 if small else 22, fill=PAPER_INK, kind="count")

    def draw_brass_frame(self, draw, outer, inner):
        # Directional brass frame: top-left lit edge, bottom-right darker contact shadow
        draw.rounded_rectangle(xy(outer), radius=6, fill=BRASS_MID, outline=BRASS_DARK, width=1)
        x0, y0, x1, y1 = xy(outer)
        draw.line((x0 + 4, y0 + 1, x1 - 4, y0 + 1), fill=BRASS_LIT, width=2)
        draw.line((x0 + 1, y0 + 4, x0 + 1, y1 - 4), fill=BRASS_LIT, width=2)
        # Observatory corner tick rivets
        for cx, cy in ((x0 + 3, y0 + 3), (x1 - 3, y0 + 3), (x0 + 3, y1 - 3), (x1 - 3, y1 - 3)):
            draw.ellipse((cx - 1.5, cy - 1.5, cx + 1.5, cy + 1.5), fill=BRASS_LIT)
        draw.rectangle(xy(inner), outline=BRASS_DARK, width=1)

    def draw_board(self, image, state, puzzle, L, complete_glow=False):
        draw = image.draw
        board = L["board"]
        self.draw_brass_frame(draw, L["board_outer"], board)
        if state["phase"] != "playing":
            full_img = self.source(puzzle["id"]).resize((int(board[2]), int(board[3])), Image.Resampling.LANCZOS)
            image.paste(full_img, (int(board[0]), int(board[1])))
            if complete_glow and puzzle["id"] == "J04":
                # Subtle amber star-route & observatory lights preview clipped inside board
                pts = [(board[0] + nx * board[2], board[1] + ny * board[3]) for nx, ny in J04_ROUTE]
                draw.line(pts, fill="#f3c56b", width=4, joint="curve")
                draw.line(pts, fill="#fff4d2", width=2, joint="curve")
                for nx, ny, nr in J04_LIGHTS:
                    lx, ly, r = board[0] + nx * board[2], board[1] + ny * board[3], nr * board[2]
                    draw.ellipse((lx - r, ly - r, lx + r, ly + r), outline="#ffe6a8", width=2)
            draw.rectangle(xy(board), outline=BRASS_LIT if complete_glow else BRASS_DARK, width=1)
            return

        unit = L["cell"]
        for piece in puzzle["pieces"]:
            placed = piece["id"] in state["placed"]
            cx = board[0] + (piece["col"] + 0.5) * unit
            cy = board[1] + (piece["row"] + 0.5) * unit
            self.draw_piece(
                image,
                puzzle,
                piece,
                cx,
                cy,
                unit,
                0,
                fill=None if placed else WELL_FILL,
                outline="#6a5a44" if placed else WELL_LINE,
                width=1,
            )

    def draw_rotate_button(self, draw, cx, cy, d):
        r = d / 2.0
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=ENAMEL_TEAL, outline=ENAMEL_BRASS, width=2)
        # Crisp clockwise 90-deg arrow icon (arc sweeps clockwise from 140 deg via top to 30 deg)
        ar = r * 0.48
        draw.arc((cx - ar, cy - ar, cx + ar, cy + ar), start=135, end=25, fill=ENAMEL_ICON, width=2)
        ang = math.radians(25)
        hx, hy = cx + math.cos(ang) * ar, cy + math.sin(ang) * ar
        # Two crisp chevron barbs pointing clockwise-downward at the 25-deg tip
        draw.line((hx - 4.5, hy - 1.5, hx + 0.5, hy + 1.5), fill=ENAMEL_ICON, width=2)
        draw.line((hx + 1.5, hy - 4.5, hx + 0.5, hy + 1.5), fill=ENAMEL_ICON, width=2)

    def draw_tray(self, image, state, puzzle, L, selected_override=None, show_touch_guides=False):
        draw = image.draw
        tray = L["tray"]
        small = L["small"]
        # Embedded wooden/leather tray with matte warm-grey inlay
        draw.rounded_rectangle(xy(tray), radius=9, fill=TRAY_INLAY, outline=TRAY_RIM, width=2)
        # Top plaque
        pl = L["plaque"]
        draw.rounded_rectangle(xy(pl), radius=6, fill=PLAQUE_FILL, outline=BRASS_MID, width=1)
        count_left = len(state["derived"]["candidateIds"])
        draw_text(draw, f"待拼 {count_left} 片", pl, 10 if small else 12, fill=PAPER_INK)
        for rx in (pl[0] + 7, right(pl) - 7):
            ry = pl[1] + pl[3] / 2.0
            draw.ellipse((rx - 1.8, ry - 1.8, rx + 1.8, ry + 1.8), fill=BRASS_MID)

        candidates = state["derived"]["candidateIds"]
        page_ids = state["derived"]["pageIds"]
        page_count = state["derived"]["pageCount"]
        overflow = page_count > 1
        dots = []
        # All dots, including their full radius, sit on the light paper inset.
        # Multi-page trays show these from entry; there is no learned state.
        if overflow:
            header = L["page_box"]
            step, radius = 6, 2.25 if small else 2.65
            dots_w = (page_count - 1) * step + radius * 2
            assert dots_w <= header[2], "Maximum page count overflows the paper dot area"
            for idx in range(page_count):
                cx = right(tray) - (18 if small else 22) - (page_count - idx - 1) * step
                cy = center(header)[1]
                dot = rect(cx - radius, cy - radius, radius * 2, radius * 2)
                paper = inset(tray, 5)
                assert dot[0] >= paper[0] and dot[1] >= paper[1]
                assert right(dot) <= right(paper) and bottom(dot) <= bottom(paper)
                assert dot[0] - right(pl) >= 8, "Dot touches the title or its rivets"
                assert L["slot_y"] - .70 * L["piece_unit"] - bottom(dot) >= 2, "Dot touches a protruding piece tab"
                dots.append((cx, cy, radius))
                active = idx + 1 == state["page"]
                draw.ellipse(xy(dot), fill="#594429" if active else "#b09a77", outline="#594429" if active else "#8c7657", width=1)

        # A single fitting group is centred; overflowing pages keep stable slots.
        step = L["slot_xs"][1] - L["slot_xs"][0]
        slot_xs = L["slot_xs"] if overflow else tuple(
            center(tray)[0] + (idx - (len(page_ids) - 1) / 2) * step
            for idx in range(len(page_ids))
        )
        if not overflow and page_ids:
            assert abs((slot_xs[0] + slot_xs[-1]) / 2 - center(tray)[0]) < .01

        # Reveal only genuine adjacent candidates, clipped inside the tray rim.
        if overflow:
            first = candidates.index(page_ids[0])
            last = candidates.index(page_ids[-1])
            neighbours = []
            if first > 0:
                neighbours.append((candidates[first - 1], tray[0] - 4))
            if last + 1 < len(candidates):
                neighbours.append((candidates[last + 1], right(tray) + 4))
            layer = image.copy()
            layer.draw = ImageDraw.Draw(layer)
            visible_edges = []
            for idx, pid in enumerate(page_ids):
                piece = next(p for p in puzzle["pieces"] if p["id"] == pid)
                points = self.transform_outline(piece_path(piece), slot_xs[idx], L["slot_y"], L["piece_unit"], state["turns"][pid])
                visible_edges.extend(x for x, _ in points)
            for pid, cx in neighbours:
                piece = next(p for p in puzzle["pieces"] if p["id"] == pid)
                points = self.transform_outline(piece_path(piece), cx, L["slot_y"], L["piece_unit"], state["turns"][pid])
                left, right_edge = min(x for x, _ in points), max(x for x, _ in points)
                if cx < center(tray)[0]:
                    cx -= max(0, right_edge - (min(visible_edges) - 8))
                else:
                    cx += max(0, max(visible_edges) + 8 - left)
                points = self.transform_outline(piece_path(piece), cx, L["slot_y"], L["piece_unit"], state["turns"][pid])
                left, right_edge = min(x for x, _ in points), max(x for x, _ in points)
                assert min(right(tray) - 5, right_edge) - max(tray[0] + 5, left) >= 3, "Neighbour must visibly peek inside the rim"
                self.draw_piece(layer, puzzle, piece, cx, self.paper_center_y(piece, L["piece_unit"], state["turns"][pid], tray), L["piece_unit"], state["turns"][pid])
            clip = (int(tray[0] + 5), int(tray[1] + 20), int(right(tray) - 5), int(bottom(tray) - 20))
            image.paste(layer.crop(clip), clip[:2])

        selected_id = selected_override if selected_override is not None else state.get("selected")
        selected_idx = None
        for idx, pid in enumerate(state["derived"]["pageIds"]):
            piece = next(p for p in puzzle["pieces"] if p["id"] == pid)
            turn = state["turns"][pid]
            cx = slot_xs[idx]
            cy = self.paper_center_y(piece, L["piece_unit"], turn, tray)
            is_sel = pid == selected_id
            outline = self.transform_outline(piece_path(piece), cx, cy, L["piece_unit"], turn)
            for dot_x, dot_y, radius in dots:
                clearance = float("inf")
                for (ax, ay), (bx, by) in zip(outline, outline[1:] + outline[:1]):
                    dx, dy = bx - ax, by - ay
                    length_sq = dx * dx + dy * dy
                    t = max(0, min(1, ((dot_x - ax) * dx + (dot_y - ay) * dy) / length_sq)) if length_sq else 0
                    clearance = min(clearance, math.hypot(dot_x - ax - t * dx, dot_y - ay - t * dy))
                assert clearance - radius - (2.5 if is_sel else .5) >= 2, "Dot overlaps a piece outline or selection halo"
            if is_sel:
                selected_idx = idx
                # Contour-following warm copper halo (no tight rectangle clipping across tabs)
                halo_pts = self.transform_outline(piece_path(piece), cx, cy, L["piece_unit"], turn)
                draw.line(halo_pts + [halo_pts[0]], fill="#f0d7a3", width=5, joint="curve")
            self.draw_piece(
                image,
                puzzle,
                piece,
                cx,
                cy,
                L["piece_unit"],
                turn,
                outline=SELECT_COPPER if is_sel else "#655847",
                width=2 if is_sel else 1,
                shadow=True,
            )

        if selected_idx is not None:
            # Fixed slot anchor keeps all four orientations and repeated taps steady.
            rotate_x = slot_xs[selected_idx]
            rotate = rect(rotate_x - 22, L["rot_cy"] - 22, 44, 44)
            piece = next(p for p in puzzle["pieces"] if p["id"] == selected_id)
            self.draw_rotate_button(draw, rotate_x, rotate_visual_center_y(piece, L), L["rot_d"])
            for idx, sx in enumerate(slot_xs):
                slot = L["slots"][idx]
                touch = rect(sx - slot[2] / 2, slot[1], slot[2], slot[3])
                assert rects_gap_y(rotate, touch) >= 8
                if show_touch_guides and idx == selected_idx:
                    draw_dashed_rect(draw, touch, TOUCH_GUIDE, width=1)
            assert rotate[1] >= bottom(L["plaque"])
            if show_touch_guides:
                draw_dashed_rect(draw, rotate, TOUCH_GUIDE, width=1)
        if not candidates:
            return
        note = "- 拖拼片入图框，横滑翻页 -" if overflow else "- 拖拼片入图框 -"
        note_box = L["note_box"]
        note_size = 11
        text_left, text_top, text_right, text_bottom = get_font(note_size).getbbox(note)
        glyph = rect(center(note_box)[0] - (text_right - text_left) / 2,
                     center(note_box)[1] - (text_bottom - text_top) / 2,
                     text_right - text_left, text_bottom - text_top)
        assert 13 <= bottom(tray) - bottom(glyph) <= 18
        assert glyph[1] - (center(tray)[1] + .70 * L["piece_unit"] + 2.5) >= 2
        if selected_idx is not None:
            assert rects_gap_y(rotate, glyph) >= 8, "Footer copy overlaps the top rotate hit target"
        draw_text(draw, note, note_box, note_size, fill="#705238")

    def draw_bottom_bar(self, draw, L, undo_enabled=False, hint_enabled=True, show_touch_guides=False):
        small = L["small"]
        draw.rounded_rectangle(xy(L["bottom_bar"]), radius=10, fill=LEATHER_BASE, outline=LEATHER_EDGE, width=1)
        for box, label, en in ((L["undo"], "撤销", undo_enabled), (L["hint"], "提示", hint_enabled)):
            draw.rounded_rectangle(
                xy(box),
                radius=7,
                fill=LEATHER_BTN if en else LEATHER_BTN_DIS,
                outline=LEATHER_EDGE if en else "#584a40",
                width=1,
            )
            draw_text(draw, label, box, 12 if small else 14, fill=LEATHER_TEXT if en else LEATHER_TEXT_DIS, bold=en)
            if show_touch_guides:
                draw_dashed_rect(draw, box, TOUCH_GUIDE, width=1)

    def draw_reference_modal(self, image, puzzle, L):
        # Dim observatory desk + show brass-framed warm-paper reference card
        veil = Image.new("RGB", image.size, (15, 24, 28))
        blended = Image.blend(image, veil, 0.62)
        image.paste(blended, (0, 0))
        draw = ImageDraw.Draw(image)
        image.draw = draw
        small = L["small"]
        w, h = image.size
        card = rect(18, 54, w - 36, h - (106 if small else 160)) if small else rect(22, 92, w - 44, h - 188)
        draw.rounded_rectangle(xy(card), radius=10, fill=PAPER, outline=BRASS_LIT, width=2)
        close = rect(right(card) - 52, card[1] + 8, 44, 44)
        draw.rounded_rectangle(xy(close), radius=7, fill="#e4d8c0", outline=PAPER_EDGE, width=1)
        draw_text(draw, "收起", close, 11 if small else 12, fill=PAPER_INK)
        draw_text(draw, "查看全图", rect(card[0], card[1] + 12, card[2], 34), 16 if small else 19, fill=PAPER_INK, bold=True)
        area = rect(card[0] + 16, card[1] + 58, card[2] - 32, card[3] - 104)
        src = self.source(puzzle["id"])
        sc = min(area[2] / src.width, area[3] / src.height)
        sw, sh = int(src.width * sc), int(src.height * sc)
        px = int(area[0] + (area[2] - sw) / 2.0)
        py = int(area[1] + (area[3] - sh) / 2.0)
        self.draw_brass_frame(draw, rect(px - 4, py - 4, sw + 8, sh + 8), rect(px, py, sw, sh))
        image.paste(src.resize((sw, sh), Image.Resampling.LANCZOS), (px, py))
        draw_text(draw, "免费 · 不限次数 · 关闭回原盘面", rect(card[0] + 12, bottom(card) - 36, card[2] - 24, 24), 10 if small else 12, fill=PAPER_MUTED)

    def draw_completion_panel(self, draw, puzzle, state, L, mode):
        small = L["small"]
        progress = f"{state['derived']['count']}/{state['derived']['total']}"
        if mode == "reveal":
            # Status banner + upper-staggered Skip button
            draw.rounded_rectangle(xy(L["reveal_title"]), radius=7, fill="#2e444c", outline="#6c8388", width=1)
            draw_text(draw, "航图已拼完整", L["reveal_title"], 13 if small else 16, fill=ENAMEL_ICON, kind="journal")
            draw.rounded_rectangle(xy(L["skip_btn"]), radius=8, fill=PAPER, outline=PAPER_EDGE, width=1)
            draw_text(draw, "跳过", L["skip_btn"], 12 if small else 14, fill=PAPER_INK)
            # Show dashed projection of final exit slot to visually prove stagger
            draw_dashed_rect(draw, L["exit_btn"], "#637f86", width=1)
            draw_text(draw, "返航出口错位区（+0.15s 防误触）", L["exit_btn"], 8 if small else 10, fill="#89a5ac")
            return

        rec = L["receipt"]
        draw.rounded_rectangle(xy(rec), radius=9, fill=PAPER, outline=BRASS_MID, width=2)
        title, copy, btn_label = "航图已点亮", f"{puzzle['title']} · 已拼合 {progress}", "返回航线"
        draw_text(draw, title, rect(rec[0] + 10, rec[1] + 10, rec[2] - 20, 28), 15 if small else 19, fill=PAPER_INK, kind="journal")
        draw_text(draw, copy, rect(rec[0] + 10, rec[1] + 44, rec[2] - 20, 28), 10 if small else 13, fill=PAPER_MUTED, kind="journal")
        ex = L["exit_btn"]
        draw.rounded_rectangle(xy(ex), radius=9, fill=ENAMEL_TEAL, outline=ENAMEL_BRASS, width=2)
        draw_text(draw, btn_label, ex, 13 if small else 15, fill=ENAMEL_ICON, kind="journal")

    def render_screen(self, state_id, size, *, teaching=False, selected_override=None, show_touch_guides=False, reference_modal=False, completion_mode=None, feedback=None):
        state = self.data["states"][state_id]
        puzzle = self.data["puzzles"][state["puzzle"]]
        L = build_layout(puzzle, size[0], size[1])
        img = self.make_desk_bg(size[0], size[1], L["safe_bottom"])
        self.draw_nav(img.draw, L)
        self.draw_goal(img, state, puzzle, L, teaching=teaching, feedback=feedback)
        self.draw_board(img, state, puzzle, L, complete_glow=(completion_mode == "reveal"))
        if completion_mode is None:
            self.draw_tray(img, state, puzzle, L, selected_override=selected_override, show_touch_guides=show_touch_guides)
            self.draw_bottom_bar(img.draw, L, undo_enabled=bool(state["derived"]["tools"]["undo"]), show_touch_guides=show_touch_guides)
        else:
            self.draw_completion_panel(img.draw, puzzle, state, L, completion_mode)
        if reference_modal:
            self.draw_reference_modal(img, puzzle, L)
        return img


def compose_sheet(title, subtitle, rows, out_path):
    margin = 18
    gap_x = 20
    header_h = 56
    row_head_h = 42
    row_gap = 26
    total_w = margin * 2 + 320 + gap_x + 390
    total_h = header_h + sum(row_head_h + 844 + row_gap for _ in rows) + margin
    sheet = Image.new("RGB", (total_w, total_h), SHEET_BG)
    draw = ImageDraw.Draw(sheet)
    draw_text(draw, title, rect(margin, 10, total_w - margin * 2, 24), 17, fill=SHEET_INK, bold=True, align="left")
    draw_text(draw, subtitle, rect(margin, 34, total_w - margin * 2, 16), 11, fill=SHEET_MUTED, align="left")

    y = header_h
    for row_title, img_320, img_390 in rows:
        draw_text(draw, row_title, rect(margin, y, total_w - margin * 2, 20), 13, fill=SHEET_INK, bold=True, align="left")
        draw_text(draw, "320 × 568（底部安全区 34px）", rect(margin, y + 22, 320, 16), 10, fill=SHEET_MUTED, align="left")
        draw_text(draw, "390 × 844", rect(margin + 320 + gap_x, y + 22, 390, 16), 10, fill=SHEET_MUTED, align="left")
        sheet.paste(img_320, (margin, y + row_head_h))
        sheet.paste(img_390, (margin + 320 + gap_x, y + row_head_h))
        draw.rectangle((margin, y + row_head_h, margin + 320, y + row_head_h + 568), outline="#9ba5a6", width=1)
        draw.rectangle((margin + 320 + gap_x, y + row_head_h, margin + 320 + gap_x + 390, y + row_head_h + 844), outline="#9ba5a6", width=1)
        y += row_head_h + 844 + row_gap

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, optimize=True)
    print(f"Wrote {out_path} ({sheet.size[0]}x{sheet.size[1]})")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Output directory for generated draft sheets")
    output = parser.parse_args().output or Path(tempfile.mkdtemp(prefix="star-chart-board-draft-"))
    raw = subprocess.check_output(["node", str(EXPORTER)], cwd=str(ROOT), timeout=30)
    data = json.loads(raw)
    r = DraftRenderer(data)

    interaction_rows = [
        (
            "J01 · 三片全放得下：整组居中、右上无点；纸面常驻「- 拖拼片入图框 -」（3/6）",
            r.render_screen("teaching-j01", (320, 568), teaching=True),
            r.render_screen("teaching-j01", (390, 844), teaching=True),
        ),
        (
            "J04 · 多页首屏即有只读页点、真实邻片露头，下方操作提示常驻",
            r.render_screen("j04-initial", (320, 568)),
            r.render_screen("j04-initial", (390, 844)),
        ),
        (
            "J21 · 最大七页：纸面右上圆点完整避边，第 2 点激活；双侧真实邻片露头",
            r.render_screen("j21-swipe-two", (320, 568)),
            r.render_screen("j21-swipe-two", (390, 844)),
        ),
        (
            "J07 · 选中不移位：每片外轮廓对齐整张纸面中线，随片旋钮正上方固定（触区 ≥44px）",
            r.render_screen("j07-selected", (320, 568), show_touch_guides=True),
            r.render_screen("j07-selected", (390, 844), show_touch_guides=True),
        ),
        (
            "J07 · 顺转归正：按新朝向实测凸耳上下外缘，仍对齐纸面中线，随片旋钮保持绑定",
            r.render_screen("j07-rotated", (320, 568), show_touch_guides=True),
            r.render_screen("j07-rotated", (390, 844), show_touch_guides=True),
        ),
        (
            "J21 · 末页高凸边选中＋顶部纠错：拼片居中不动，旋钮正上方固定且无引线",
            r.render_screen("j21-last", (320, 568), selected_override="J21-r3c2", show_touch_guides=True, feedback="方向不合"),
            r.render_screen("j21-last", (390, 844), selected_override="J21-r3c2", show_touch_guides=True, feedback="方向不合"),
        ),
        (
            "J07 · 右槽拼片选中：实形仍在纸面中线，旋钮正上方居中，说明与邻片不动",
            r.render_screen("j07-selected", (320, 568), selected_override=data["states"]["j07-selected"]["derived"]["pageIds"][-1], show_touch_guides=True),
            r.render_screen("j07-selected", (390, 844), selected_override=data["states"]["j07-selected"]["derived"]["pageIds"][-1], show_touch_guides=True),
        ),
        (
            "J04 · 查看全图弹窗（顶部缩略图触发，暗青压幕 + 黄铜画框 + 右上 44×44 收起）",
            r.render_screen("j04-initial", (320, 568), reference_modal=True),
            r.render_screen("j04-initial", (390, 844), reference_modal=True),
        ),
    ]
    compose_sheet(
        "拼合星图 · Godot 局内触区与布局",
        "深青观星台制图台 · 木铜框 5/13 px · 大拼片 41/62 px · 拼片实形垂直居中 · 随片旋钮上置无引线 · 触区 ≥44×44 且净距 ≥8 px",
        interaction_rows,
        output / "interaction-lowfi.png",
    )

    completion_rows = [
        (
            "J04 · 最后一片选中不移位：实形居中、右上无点露边，随片旋钮避开说明（11/12）",
            r.render_screen("complete-before", (320, 568), selected_override="J04-r3c0", show_touch_guides=True),
            r.render_screen("complete-before", (390, 844), selected_override="J04-r3c0", show_touch_guides=True),
        ),
        (
            "J04 · 航图点亮演出中（12/12，完整画原位不动，「跳过」与返航按钮上下错位）",
            r.render_screen("complete-reveal", (320, 568), completion_mode="reveal"),
            r.render_screen("complete-reveal", (390, 844), completion_mode="reveal"),
        ),
        (
            "J04 · 拼完收尾（12/12，演出结束或跳过后直接入场，无「保存」提示层）",
            r.render_screen("complete-result", (320, 568), completion_mode="confirmed"),
            r.render_screen("complete-result", (390, 844), completion_mode="confirmed"),
        ),
    ]
    compose_sheet(
        "拼合星图 · Godot 通关与返航布局",
        "单机离线即时落盘，不设「保存中/保存失败」界面 · 棋盘全程同位同尺 · 「跳过」与「返回航线」错位防误触",
        completion_rows,
        output / "completion-lowfi.png",
    )


if __name__ == "__main__":
    main()
