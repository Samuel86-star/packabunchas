#!/usr/bin/env python3
# 星港编队低保真生成源。用 Pillow 绘制策划线框，输出到各专项策划目录。
# 题面取自 demo/starport-convoy/levels.js 的 C01/C02/C17/C24 真实关卡数据。
"""用法: python3 -B demo/tools/starport-convoy-planning/render.py [--output DIR]"""
import argparse
import os
from PIL import Image, ImageDraw, ImageFont

S = 2  # 渲染倍率

# --- 色板（与 bridge-workshop 共用暖纸体系） ---
INK = (43, 43, 40)
MUTED = (110, 106, 94)
PAGE = (239, 237, 228)
SCREEN = (247, 243, 233)
PAPER = (251, 247, 236)
PAPER_EDGE = (155, 139, 109)
BOARD_BG = (226, 232, 222)
GRID_LINE = (200, 210, 198)
TRACK = (130, 155, 140)
TRACK_FIXED = (176, 144, 96)
TRACK_PREVIEW = (130, 155, 140, 120)
GREEN = (62, 124, 79)
GREEN_DEEP = (47, 107, 79)
GREEN_TINT = (207, 227, 210)
BLUE = (74, 123, 166)
ALERT = (176, 83, 47)
ALERT_TINT = (243, 222, 210)
BTN_EDGE = (168, 152, 119)
SHIP_A = (184, 211, 172)  # 薄荷弯弯
SHIP_B = (235, 165, 141)  # 珊瑚条条
SHIP_C = (184, 165, 208)  # 星云卷卷
BLOCK_COLOR = (160, 150, 130)
JUNCTION_BG = (210, 200, 170)
EXIT_COLOR = (100, 180, 100)


def font(size, bold=False):
    path = os.environ.get('SC_LOFI_FONT_BOLD' if bold else 'SC_LOFI_FONT')
    if not path:
        path = 'C:/Windows/Fonts/msyhbd.ttc' if bold else 'C:/Windows/Fonts/msyh.ttc'
        if not os.path.exists(path):
            path = 'C:/Windows/Fonts/simhei.ttf'
    return ImageFont.truetype(path, size * S)


def rr(draw, box, radius, fill, outline=None, width=1):
    box = [v * S for v in box]
    draw.rounded_rectangle(box, radius=radius * S, fill=fill,
                           outline=outline, width=width * S)


def text(draw, xy, s, size, fill=INK, bold=False, anchor='la'):
    draw.text((xy[0] * S, xy[1] * S), s, font=font(size, bold),
              fill=fill, anchor=anchor)


def textw(draw, s, size, bold=False):
    box = draw.textbbox((0, 0), s, font=font(size, bold))
    return (box[2] - box[0]) / S


def line(draw, a, b, color, w=1):
    draw.line([(a[0] * S, a[1] * S), (b[0] * S, b[1] * S)],
              fill=color, width=w * S)


def circ(draw, cx, cy, r, fill, outline=None, w=1):
    draw.ellipse([(cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S],
                 fill=fill, outline=outline, width=w * S)


# --- 关卡数据（从 levels.js 提取，硬编码供生成器使用） ---
# 棋盘 ASCII: . 空格  # 货箱  A/B/C 小艇  X 出口  M/N 汇口  -/| 固定直轨  1-4 固定弯轨
LEVELS = {
    1: {
        'title': '第一盏引航灯', 'w': 5, 'h': 4,
        'rows': ['.....', '.....', 'A.#.X', '.....'],
        'initial': {(0, 2): 'E', (1, 2): 'EW'},  # 预置短轨
        'merges': {}, 'budget': None, 'order': 'A',
        'solution': {'A': [(0,2),(1,2),(1,3),(1,4),(2,4),(3,4),(3,3),(3,2),(4,2)]},
    },
    2: {
        'title': '让一步再出发', 'w': 7, 'h': 4,
        'rows': ['....B..', '.......', 'A---M-X', '.......'],
        'initial': {},
        'merges': {(4, 2): ('N', 'W', 'E')}, 'budget': None, 'order': 'AB',
        'solution': {'A': [(0,2),(1,2),(2,2),(3,2),(4,2),(5,2),(6,2)],
                     'B': [(4,0),(5,0),(6,0),(6,1),(5,1),(4,1),(4,2),(5,2),(6,2)]},
    },
    3: {
        'title': '旧轨只开两端', 'w': 5, 'h': 5,
        'rows': ['..X..', '..|..', '..4..', 'A....', '#....'],
        'initial': {},
        'merges': {}, 'budget': None, 'order': 'A',
        'solution': {'A': [(0,3),(1,3),(1,2),(2,2),(2,1),(2,0)]},
    },
    17: {
        'title': '借用旧桥', 'w': 6, 'h': 4,
        'rows': ['......', '.---..', 'A....X', '..#...'],
        'initial': {},
        'merges': {}, 'budget': 5, 'order': 'A',
        'solution': {'A': [(0,2),(0,1),(1,1),(2,1),(3,1),(3,2),(4,2),(5,2)]},
    },
    24: {
        'title': '同一趟星光', 'w': 7, 'h': 7,
        'rows': ['.......', '.B...#C', '.......', '.M...#.', '..#.N..', '.A..|..', '..#.X..'],
        'initial': {},
        'merges': {(1, 3): ('N', 'S', 'E'), (4, 4): ('N', 'E', 'S')},
        'budget': 17, 'order': 'BCA',
        'solution': {
            'B': [(1,1),(1,0),(2,0),(2,1),(2,2),(1,2),(1,3),(2,3),(3,3),(4,3),(4,4),(4,5),(4,6)],
            'C': [(6,1),(6,2),(6,3),(6,4),(6,5),(5,5),(5,4),(4,4),(4,5),(4,6)],
            'A': [(1,5),(1,6),(2,6),(2,5),(2,4),(2,3),(3,3),(4,3),(4,4),(4,5),(4,6)],
        },
    },
}

C24_FIRST_STROKE = {(1, 1): 'S', (1, 2): 'NS'}
C17_VALID_TRACKS = {
    (0, 2): 'N', (0, 1): 'SE', (3, 2): 'NE', (4, 2): 'EW', (5, 2): 'W',
}
C24_C_FIRST_SEGMENT = {
    (6, 1): 'S', (6, 2): 'NS', (6, 3): 'NS', (6, 4): 'N',
}
C24_C_JOINED = {
    (6, 1): 'S', (6, 2): 'NS', (6, 3): 'NS', (6, 4): 'NS',
    (6, 5): 'NW', (5, 5): 'NE', (5, 4): 'SW',
}

# 轨道端口方向
DELTA = {'N': (0, -1), 'E': (1, 0), 'S': (0, 1), 'W': (-1, 0)}
TRACK_GLYPHS = {'-': 'EW', '|': 'NS', '1': 'NE', '2': 'NW', '3': 'SE', '4': 'SW'}


def parse_board(level_id):
    """从 ASCII rows 解析棋盘元素。"""
    lv = LEVELS[level_id]
    ships, blocks, fixed, junctions, exit_pos = [], [], {}, {}, None
    for y, row in enumerate(lv['rows']):
        for x, glyph in enumerate(row):
            if glyph in 'ABC':
                ships.append({'id': glyph, 'x': x, 'y': y})
            elif glyph == '#':
                blocks.append((x, y))
            elif glyph == 'X':
                exit_pos = (x, y)
            elif glyph in TRACK_GLYPHS:
                fixed[(x, y)] = TRACK_GLYPHS[glyph]
            elif (x, y) in lv['merges']:
                junctions[(x, y)] = lv['merges'][(x, y)]
    # 预置轨
    initial = lv.get('initial', {})
    return ships, blocks, fixed, junctions, exit_pos, initial


def editable_path_tracks(level_id, *paths):
    """把真实通关路径合并为可编辑轨；固定设施和汇口不计额度。"""
    _, _, fixed, junctions, _, _ = parse_board(level_id)
    tracks = {}
    for path in paths:
        for i, cell in enumerate(path):
            if cell in fixed or cell in junctions:
                continue
            ports = set(tracks.get(cell, ''))
            for neighbor in (path[i - 1] if i else None,
                             path[i + 1] if i + 1 < len(path) else None):
                if neighbor is None:
                    continue
                delta = (neighbor[0] - cell[0], neighbor[1] - cell[1])
                if abs(delta[0]) + abs(delta[1]) != 1:
                    raise ValueError(f'非相邻路径: {cell} -> {neighbor}')
                ports.add(next(port for port, step in DELTA.items() if step == delta))
            if len(ports) > 2:
                raise ValueError(f'普通轨超过两个端口: {cell}')
            tracks[cell] = ''.join(port for port in 'NESW' if port in ports)
    return tracks


C24_VALID_TRACKS = editable_path_tracks(
    24,
    [(1,5),(0,5),(0,4),(1,4),(1,3),(2,3),(3,3),(4,3),(4,4),(4,5),(4,6)],
    [(1,1),(1,2),(1,3),(2,3),(3,3),(4,3),(4,4),(4,5),(4,6)],
    [(6,1),(6,2),(6,3),(6,4),(6,5),(5,5),(5,4),(4,4),(4,5),(4,6)],
)
C17_AFTER_EXIT_REMOVAL = {(0, 2): 'N', (0, 1): 'SE', (3, 2): 'N'}


# --- 手机框 ---
PW, PH = 320, 568

def set_phone(w, h):
    global PW, PH
    PW, PH = w, h


def vgrad(img, box, top, bottom):
    x0, y0, x1, y1 = [int(v * S) for v in box]
    for i in range(max(1, y1 - y0)):
        t = i / max(1, y1 - y0 - 1)
        col = tuple(int(top[c] + (bottom[c] - top[c]) * t) for c in range(3))
        img.paste(col, (x0, y0 + i, x1, y0 + i + 1))


def approved_phone(draw, img, ox, oy, state):
    """继承认可稿的布局与信息层级，视觉保持扁平工作低保真。"""
    compact = PH < 700
    rr(draw, (ox, oy, ox + PW, oy + PH), 14, SCREEN, PAPER_EDGE, 1)
    text(draw, (ox + 16, oy + 26), '<', 17, INK, bold=True)
    text(draw, (ox + 46, oy + 26), '≡', 17, INK, bold=True)
    rr(draw, (ox + PW - 96, oy + 12, ox + PW - 12, oy + 40), 14,
       PAPER, PAPER_EDGE, 1)
    text(draw, (ox + PW - 54, oy + 26), '微信胶囊', 9, MUTED, anchor='mm')

    hud_y = 48 if compact else 64
    hud_h = 72 if compact else 84
    rr(draw, (ox + 12, oy + hud_y, ox + PW - 12, oy + hud_y + hud_h),
       10, PAPER, PAPER_EDGE, 1)
    text(draw, (ox + 22, oy + hud_y + 10), '星港编队', 13 if compact else 16,
         INK, bold=True)
    text(draw, (ox + 22, oy + hud_y + 36), '归队顺序', 8 if compact else 9, MUTED)

    level_id = state.get('level_id', 24)
    order = LEVELS[level_id]['order']
    token_size = 30 if compact else 38
    start_x = ox + (84 if compact else 100)
    gap = 42 if compact else 54
    token_y = oy + hud_y + (51 if compact else 58)
    for i, sid in enumerate(order):
        ship_token(draw, start_x + i * gap, token_y, token_size, sid)
        if i + 1 < len(order):
            text(draw, (start_x + i * gap + gap / 2, token_y), '→',
                 10 if compact else 12, MUTED, bold=True, anchor='mm')

    stats_x = ox + PW - 56
    line(draw, (ox + PW - 92, oy + hud_y + 10),
         (ox + PW - 92, oy + hud_y + hud_h - 10), PAPER_EDGE)
    text(draw, (stats_x, oy + hud_y + 12), '已归队', 8, MUTED, anchor='mm')
    text(draw, (stats_x, oy + hud_y + 31), state.get('count', '0 / 3'),
         15, INK, bold=True, anchor='mm')
    budget = state.get('budget')
    if budget:
        text(draw, (stats_x, oy + hud_y + 49), '轨道', 8, MUTED, anchor='mm')
        text(draw, (stats_x, oy + hud_y + 64), budget, 11, INK,
             bold=True, anchor='mm')


def phone(draw, img, ox, oy, state):
    """绘制手机外框 + 顶部导航 + 目标纸签。"""
    if state.get('approved_shell'):
        return approved_phone(draw, img, ox, oy, state)
    rr(draw, (ox, oy, ox + PW, oy + PH), 14, SCREEN, PAPER_EDGE, 1)
    text(draw, (ox + 16, oy + 26), '<', 16, bold=True)
    text(draw, (ox + 44, oy + 26), '≡', 16, bold=True)
    rr(draw, (ox + PW - 92, oy + 14, ox + PW - 12, oy + 38), 12,
       PAPER, PAPER_EDGE, 1)
    text(draw, (ox + PW - 52, oy + 26), '微信胶囊', 9, MUTED, anchor='mm')

    # 目标纸签
    rr(draw, (ox + 12, oy + 48, ox + PW - 12, oy + 96), 10, PAPER, PAPER_EDGE, 1)
    title = state.get('title', '星港编队')
    text(draw, (ox + 22, oy + 56), title, 13, bold=True)
    order_str = state.get('order', '②→③→①')
    text(draw, (ox + 22, oy + 76), order_str, 10, MUTED)
    line(draw, (ox + PW - 92, oy + 56), (ox + PW - 92, oy + 88), PAPER_EDGE)
    text(draw, (ox + PW - 56, oy + 62), '已归队', 9, MUTED, anchor='mm')
    count = state.get('count', '0 / 3')
    text(draw, (ox + PW - 56, oy + 82), count, 14, bold=True, anchor='mm')
    # 额度（如有）
    budget = state.get('budget')
    if budget:
        text(draw, (ox + PW - 56, oy + 96), budget, 10, ALERT if '/' in budget and budget.split('/')[0] > budget.split('/')[1] else MUTED, anchor='mm')


def dashed_line(draw, a, b, color, w=2, dash=5, gap=3):
    length = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** .5
    if not length:
        return
    pos = 0
    while pos < length:
        end = min(length, pos + dash)
        p0 = (a[0] + (b[0] - a[0]) * pos / length,
              a[1] + (b[1] - a[1]) * pos / length)
        p1 = (a[0] + (b[0] - a[0]) * end / length,
              a[1] + (b[1] - a[1]) * end / length)
        line(draw, p0, p1, color, w)
        pos = end + gap


def ship_token(draw, cx, cy, size, sid):
    """用颜色、简单轮廓和编号对应伙伴，不绘制拟物车厢。"""
    colors = {'A': SHIP_A, 'B': SHIP_B, 'C': SHIP_C}
    numbers = {'A': '1', 'B': '2', 'C': '3'}
    color = colors.get(sid, MUTED)
    if sid == 'A':
        rr(draw, (cx - size * .24, cy - size * .34, cx + size * .02, cy + size * .18),
           size * .07, color, MUTED, 1)
        rr(draw, (cx - size * .24, cy - size * .02, cx + size * .28, cy + size * .22),
           size * .06, color, None)
    elif sid == 'C':
        rr(draw, (cx - size * .20, cy - size * .34, cx + size * .20, cy + size * .22),
           size * .12, color, MUTED, 1)
    else:
        circ(draw, cx, cy - size * .06, size * .27, color, MUTED, 1)
    circ(draw, cx + size * .18, cy + size * .18, size * .18, PAPER, MUTED, 1)
    text(draw, (cx + size * .18, cy + size * .18), numbers.get(sid, sid),
         max(7, round(size * .24)), INK, bold=True, anchor='mm')


def approved_track_ports(draw, bx, by, cell_size, tracks, color, width=3, preview=False):
    for (x, y), ports in tracks.items():
        cx = bx + (x + .5) * cell_size
        cy = by + (y + .5) * cell_size
        for port in ports:
            dx, dy = DELTA[port]
            end = (cx + dx * cell_size / 2, cy + dy * cell_size / 2)
            if preview:
                dashed_line(draw, (cx, cy), end, color, width)
            else:
                line(draw, (cx, cy), end, color, width)
        circ(draw, cx, cy, max(2, cell_size * .055), color)


def approved_grid_board(draw, img, ox, oy, level_id, cell_size, state, pos=None):
    lv = LEVELS[level_id]
    ships, blocks, fixed, junctions, exit_pos, initial = parse_board(level_id)
    w, h = lv['w'], lv['h']
    bw, bh = w * cell_size, h * cell_size
    if pos:
        bx, by = pos
    else:
        bx = ox + (PW - bw) / 2
        by = oy + (126 if PH < 700 else 158)

    rr(draw, (bx - 4, by - 4, bx + bw + 4, by + bh + 4), 6,
       BOARD_BG, GRID_LINE, 1)
    for i in range(w + 1):
        line(draw, (bx + i * cell_size, by), (bx + i * cell_size, by + bh), GRID_LINE)
    for j in range(h + 1):
        line(draw, (bx, by + j * cell_size), (bx + bw, by + j * cell_size), GRID_LINE)

    for x, y in blocks:
        cx, cy = bx + (x + .5) * cell_size, by + (y + .5) * cell_size
        r = cell_size * .32
        rr(draw, (cx - r, cy - r, cx + r, cy + r), 3, BLOCK_COLOR, MUTED, 1)
        line(draw, (cx - r * .7, cy - r * .7), (cx + r * .7, cy + r * .7), MUTED, 1)
        line(draw, (cx + r * .7, cy - r * .7), (cx - r * .7, cy + r * .7), MUTED, 1)

    approved_track_ports(draw, bx, by, cell_size, fixed, TRACK_FIXED, 3)
    approved_track_ports(draw, bx, by, cell_size, initial, TRACK, 2)
    approved_track_ports(draw, bx, by, cell_size, state.get('tracks', {}), TRACK, 3)
    approved_track_ports(draw, bx, by, cell_size, state.get('preview', {}),
                         (*GREEN_DEEP, 230), 2, preview=True)

    for (x, y), (i1, i2, out) in junctions.items():
        cx, cy = bx + (x + .5) * cell_size, by + (y + .5) * cell_size
        r = cell_size * .34
        rr(draw, (cx - r, cy - r, cx + r, cy + r), 4,
           JUNCTION_BG, TRACK_FIXED, 1)
        for port in (i1, i2):
            dx, dy = DELTA[port]
            line(draw, (cx, cy), (cx + dx * r, cy + dy * r), TRACK_FIXED, 2)
            circ(draw, cx + dx * r * .72, cy + dy * r * .72,
                 max(2, cell_size * .055), PAPER, TRACK_FIXED, 1)
        dx, dy = DELTA[out]
        tip = (cx + dx * r * .88, cy + dy * r * .88)
        base = (cx - dx * r * .20, cy - dy * r * .20)
        px, py = -dy, dx
        draw.polygon([
            (tip[0] * S, tip[1] * S),
            ((base[0] + px * r * .25) * S, (base[1] + py * r * .25) * S),
            ((base[0] - px * r * .25) * S, (base[1] - py * r * .25) * S),
        ], fill=TRACK_FIXED)

    if exit_pos:
        x, y = exit_pos
        cx, cy = bx + (x + .5) * cell_size, by + (y + .5) * cell_size
        rw, rh = cell_size * .38, cell_size * .40
        rr(draw, (cx - rw, cy - rh, cx + rw, cy + rh), cell_size * .16,
           PAPER, TRACK_FIXED, 1)
        rr(draw, (cx - rw * .68, cy - rh * .58, cx + rw * .68, cy + rh * .72),
           cell_size * .10, SCREEN, TRACK_FIXED, 1)
        text(draw, (cx, cy + rh * .12), '出口', max(7, round(cell_size * .16)),
             INK, bold=True, anchor='mm')

    for ship in ships:
        sid = ship['id']
        sx, sy = state.get('ship_pos', {}).get(sid, (ship['x'], ship['y']))
        ship_token(draw, bx + (sx + .5) * cell_size, by + (sy + .5) * cell_size,
                   cell_size * .88, sid)

    anchor = state.get('anchor')
    if anchor:
        x, y = anchor
        cx, cy = bx + (x + .5) * cell_size, by + (y + .5) * cell_size
        circ(draw, cx, cy, cell_size * .22, None, GREEN_DEEP, 2)

    reject_edge = state.get('reject_edge')
    if reject_edge:
        (ax, ay), (bx_cell, by_cell) = reject_edge
        mx = bx + (ax + bx_cell + 1) * cell_size / 2
        my = by + (ay + by_cell + 1) * cell_size / 2
        r = max(7, cell_size * .17)
        circ(draw, mx, my, r, PAPER, ALERT, 2)
        line(draw, (mx - r * .45, my - r * .45), (mx + r * .45, my + r * .45), ALERT, 2)
        line(draw, (mx + r * .45, my - r * .45), (mx - r * .45, my + r * .45), ALERT, 2)
    reject_cell = state.get('reject_cell')
    if reject_cell:
        x, y = reject_cell
        mx, my = bx + (x + .5) * cell_size, by + (y + .5) * cell_size
        r = max(7, cell_size * .17)
        circ(draw, mx, my, r, PAPER, ALERT, 2)
        line(draw, (mx - r * .45, my - r * .45), (mx + r * .45, my + r * .45), ALERT, 2)
        line(draw, (mx + r * .45, my - r * .45), (mx - r * .45, my + r * .45), ALERT, 2)

    return bx, by, bw, bh


def grid_board(draw, img, ox, oy, level_id, cell_size, state=None, pos=None):
    """绘制棋盘：格子、轨道、小艇、汇口、出口、货箱。
    pos: 可选 (bx, by) 直接指定棋盘左上角，跳过自动居中。"""
    state = state or {}
    if state.get('approved_shell'):
        return approved_grid_board(draw, img, ox, oy, level_id, cell_size, state, pos)
    lv = LEVELS[level_id]
    ships, blocks, fixed, junctions, exit_pos, initial = parse_board(level_id)
    w, h = lv['w'], lv['h']
    bw, bh = w * cell_size, h * cell_size
    if pos:
        bx, by = pos
    else:
        bx = ox + (PW - bw) / 2
        by = oy + 106

    # 棋盘底
    rr(draw, (bx - 4, by - 4, bx + bw + 4, by + bh + 4), 6, BOARD_BG, GRID_LINE, 1)

    # 网格线
    for i in range(w + 1):
        line(draw, (bx + i * cell_size, by), (bx + i * cell_size, by + bh), GRID_LINE)
    for j in range(h + 1):
        line(draw, (bx, by + j * cell_size), (bx + bw, by + j * cell_size), GRID_LINE)

    # 货箱
    for x, y in blocks:
        cx, cy = bx + x * cell_size + cell_size / 2, by + y * cell_size + cell_size / 2
        r = cell_size * 0.3
        rr(draw, (cx - r, cy - r, cx + r, cy + r), 3, BLOCK_COLOR, None)

    # 固定轨
    for (x, y), ports in fixed.items():
        cx, cy = bx + x * cell_size + cell_size / 2, by + y * cell_size + cell_size / 2
        for p in ports:
            dx, dy = DELTA[p]
            line(draw, (cx, cy), (cx + dx * cell_size / 2, cy + dy * cell_size / 2), TRACK_FIXED, 3)
        circ(draw, cx, cy, 3, TRACK_FIXED)

    # 预置轨
    for (x, y), ports in initial.items():
        cx, cy = bx + x * cell_size + cell_size / 2, by + y * cell_size + cell_size / 2
        for p in ports:
            dx, dy = DELTA[p]
            line(draw, (cx, cy), (cx + dx * cell_size / 2, cy + dy * cell_size / 2), TRACK, 2)

    # 汇口
    for (x, y), (i1, i2, out) in junctions.items():
        cx, cy = bx + x * cell_size + cell_size / 2, by + y * cell_size + cell_size / 2
        r = cell_size * 0.35
        rr(draw, (cx - r, cy - r, cx + r, cy + r), 4, JUNCTION_BG, TRACK_FIXED, 2)
        # 出向箭头
        dx, dy = DELTA[out]
        ax, ay = cx + dx * cell_size * 0.3, cy + dy * cell_size * 0.3
        circ(draw, ax, ay, 4, TRACK_FIXED)
        text(draw, (cx, cy), 'M', 10, TRACK_FIXED, bold=True, anchor='mm')

    # 出口
    if exit_pos:
        x, y = exit_pos
        cx, cy = bx + x * cell_size + cell_size / 2, by + y * cell_size + cell_size / 2
        circ(draw, cx, cy, cell_size * 0.3, EXIT_COLOR, GREEN_DEEP, 2)
        text(draw, (cx, cy), 'X', 12, GREEN_DEEP, bold=True, anchor='mm')

    # 玩家已铺轨（如有）
    player_tracks = state.get('tracks', {})
    for (x, y), ports in player_tracks.items():
        cx, cy = bx + x * cell_size + cell_size / 2, by + y * cell_size + cell_size / 2
        for p in ports:
            dx, dy = DELTA[p]
            line(draw, (cx, cy), (cx + dx * cell_size / 2, cy + dy * cell_size / 2), TRACK, 2)

    # 预览轨（虚线效果用小圆点）
    preview = state.get('preview', {})
    for (x, y), ports in preview.items():
        cx, cy = bx + x * cell_size + cell_size / 2, by + y * cell_size + cell_size / 2
        for p in ports:
            dx, dy = DELTA[p]
            line(draw, (cx, cy), (cx + dx * cell_size / 2, cy + dy * cell_size / 2), (*TRACK[:3], 120), 1)

    # 小艇
    ship_colors = {'A': SHIP_A, 'B': SHIP_B, 'C': SHIP_C}
    ship_names = {'A': '①', 'B': '②', 'C': '③'}
    for ship in ships:
        sid = ship['id']
        sx = state.get('ship_pos', {}).get(sid, (ship['x'], ship['y']))
        cx = bx + sx[0] * cell_size + cell_size / 2
        cy = by + sx[1] * cell_size + cell_size / 2
        r = cell_size * 0.25
        circ(draw, cx, cy, r, ship_colors.get(sid, MUTED), INK, 1)
        text(draw, (cx, cy), ship_names.get(sid, sid), 10, INK, bold=True, anchor='mm')

    # 编辑拒绝定位：标记尝试边／格，不改变已提交轨道。
    reject_edge = state.get('reject_edge')
    if reject_edge:
        (ax, ay), (bx_cell, by_cell) = reject_edge
        mx = bx + (ax + bx_cell + 1) * cell_size / 2
        my = by + (ay + by_cell + 1) * cell_size / 2
        r = max(6, cell_size * 0.16)
        circ(draw, mx, my, r, PAPER, ALERT, 2)
        line(draw, (mx - r * .45, my - r * .45), (mx + r * .45, my + r * .45), ALERT, 2)
        line(draw, (mx + r * .45, my - r * .45), (mx - r * .45, my + r * .45), ALERT, 2)
    reject_cell = state.get('reject_cell')
    if reject_cell:
        x, y = reject_cell
        mx = bx + (x + .5) * cell_size
        my = by + (y + .5) * cell_size
        r = max(6, cell_size * 0.16)
        circ(draw, mx, my, r, PAPER, ALERT, 2)
        line(draw, (mx - r * .45, my - r * .45), (mx + r * .45, my + r * .45), ALERT, 2)
        line(draw, (mx + r * .45, my - r * .45), (mx - r * .45, my + r * .45), ALERT, 2)

    return bx, by, bw, bh


def approved_compact_toolbar(draw, ox, y, state):
    """320 把单行状态并入底部工具区，不再另占说明高度。"""
    rr(draw, (ox + 8, y, ox + PW - 8, y + 116), 12, PAPER, PAPER_EDGE, 1)
    status = state.get('status_lines', [])
    if status:
        text(draw, (ox + PW / 2, y + 10), status[0], 9, INK, anchor='mm')
    active = state.get('tool', '铺轨')
    tools = ['铺轨', '拆除', '撤销', '提示']
    tw = (PW - 24 - 24) / 4
    tool_y = y + 18
    for i, tool in enumerate(tools):
        tx = ox + 12 + i * (tw + 8)
        selected = tool == active
        disabled = tool == '撤销' and state.get('undo_disabled', True)
        fill = GREEN_TINT if selected else SCREEN
        edge = GREEN_DEEP if selected else BTN_EDGE
        col = MUTED if disabled else (GREEN_DEEP if selected else INK)
        rr(draw, (tx, tool_y, tx + tw, tool_y + 44), 8, fill, edge, 1)
        text(draw, (tx + tw / 2, tool_y + 22), tool, 11, col, bold=selected, anchor='mm')

    run_y = tool_y + 52
    rr(draw, (ox + 22, run_y, ox + PW - 22, run_y + 44), 12, GREEN, GREEN_DEEP, 1)
    cx_btn = ox + PW / 2
    tri_x = cx_btn - textw(draw, '试运行', 14, bold=True) / 2 - 17
    tri_y = run_y + 22
    draw.polygon([
        ((tri_x - 4) * S, (tri_y - 8) * S),
        ((tri_x - 4) * S, (tri_y + 8) * S),
        ((tri_x + 8) * S, tri_y * S),
    ], fill=PAPER)
    text(draw, (cx_btn + 6, tri_y), '试运行', 14, PAPER, bold=True, anchor='mm')
    return run_y + 44


def approved_toolbar(draw, ox, oy, y, state):
    if PH < 700:
        return approved_compact_toolbar(draw, ox, y, state)
    active = state.get('tool', '铺轨')
    rr(draw, (ox + 8, y - 10, ox + PW - 8, y + 126), 12,
       PAPER, PAPER_EDGE, 1)
    tools = ['铺轨', '拆除', '撤销', '提示']
    tw = (PW - 24 - 24) / 4
    for i, tool in enumerate(tools):
        tx = ox + 12 + i * (tw + 8)
        selected = tool == active
        disabled = tool == '撤销' and state.get('undo_disabled', True)
        fill = GREEN_TINT if selected else SCREEN
        edge = GREEN_DEEP if selected else BTN_EDGE
        col = MUTED if disabled else (GREEN_DEEP if selected else INK)
        rr(draw, (tx, y, tx + tw, y + 52), 8, fill, edge, 1)
        text(draw, (tx + tw / 2, y + 26), tool, 11, col, bold=selected, anchor='mm')

    run_y = y + 64
    rr(draw, (ox + 22, run_y, ox + PW - 22, run_y + 52), 12,
       GREEN, GREEN_DEEP, 1)
    cx_btn = ox + PW / 2
    tri_x = cx_btn - textw(draw, '试运行', 14, bold=True) / 2 - 17
    tri_y = run_y + 26
    draw.polygon([
        ((tri_x - 4) * S, (tri_y - 8) * S),
        ((tri_x - 4) * S, (tri_y + 8) * S),
        ((tri_x + 8) * S, tri_y * S),
    ], fill=PAPER)
    text(draw, (cx_btn + 6, run_y + 26), '试运行', 14, PAPER,
         bold=True, anchor='mm')
    return run_y + 52


def toolbar(draw, ox, oy, y, state=None):
    """底栏：铺轨/拆除/撤销/提示 + 试运行。"""
    state = state or {}
    if state.get('approved_shell'):
        return approved_toolbar(draw, ox, oy, y, state)
    tools = ['铺轨', '拆除', '撤销', '提示']
    active = state.get('tool', '铺轨')
    tw = (PW - 24 - 24) / 4
    for i, t in enumerate(tools):
        tx = ox + 12 + i * (tw + 8)
        sel = t == active
        disabled = t == '撤销' and state.get('undo_disabled', True)
        fill = GREEN_TINT if sel else PAPER
        edge = GREEN_DEEP if sel else BTN_EDGE
        col = MUTED if disabled else (GREEN_DEEP if sel else INK)
        rr(draw, (tx, y, tx + tw, y + 36), 8, fill, edge, 1)
        text(draw, (tx + tw / 2, y + 18), t, 11, col, bold=sel, anchor='mm')

    # 试运行按钮
    run_y = y + 44
    rr(draw, (ox + 12, run_y, ox + PW - 12, run_y + 40), 10, GREEN, GREEN_DEEP, 1)
    # 三角形播放图标
    cx_btn = ox + PW / 2
    tri_x = cx_btn - textw(draw, '试运行', 14, bold=True) / 2 - 18
    tri_y = run_y + 20
    draw.polygon([
        ((tri_x - 4) * S, (tri_y - 7) * S),
        ((tri_x - 4) * S, (tri_y + 7) * S),
        ((tri_x + 8) * S, tri_y * S),
    ], fill=PAPER)
    text(draw, (cx_btn + 6, run_y + 20), '试运行', 14, PAPER, bold=True, anchor='mm')
    return run_y + 40


def tag(draw, ox, y, lines, tone='normal', w=None):
    """反馈纸签。"""
    w = w or PW - 24
    x = ox + (PW - w) / 2
    h = 20 + 16 * len(lines)
    edge = ALERT if tone == 'alert' else (GREEN_DEEP if tone == 'ok' else PAPER_EDGE)
    fill = ALERT_TINT if tone == 'alert' else PAPER
    rr(draw, (x, y, x + w, y + h), 8, fill, edge, 1)
    tcol = ALERT if tone == 'alert' else INK
    cy = y + 10
    for i, ln in enumerate(lines):
        text(draw, (x + w / 2, cy + i * 16), ln, 10, tcol, anchor='mm')
    return y + h


def approved_instruction(draw, ox, y, lines, state, tone='normal'):
    """大屏行车说明：标题、最短操作图解和状态短句。"""
    w = PW - 24
    h = 108
    x = ox + 12
    edge = ALERT if tone == 'alert' else PAPER_EDGE
    fill = ALERT_TINT if tone == 'alert' else PAPER
    rr(draw, (x, y, x + w, y + h), 9, fill, edge, 1)
    text(draw, (x + 14, y + 6), '行车说明', 10,
         ALERT if tone == 'alert' else MUTED, bold=True)
    cy = y + 62
    circ(draw, x + 42, cy + 5, 5, None, MUTED, 1)
    dashed_line(draw, (x + 47, cy), (x + 77, cy - 10), MUTED, 1, 3, 3)
    line(draw, (x + 84, cy - 6), (x + 110, cy - 6), TRACK_FIXED, 2)
    for dx in (88, 98, 108):
        line(draw, (x + dx, cy - 11), (x + dx, cy - 1), TRACK_FIXED, 1)
    text_x = x + (w + 100) / 2
    line_ys = [y + 54] if len(lines) == 1 else [y + 47, y + 69]
    for ln, line_y in zip(lines, line_ys):
        text(draw, (text_x, line_y), ln, 11,
             ALERT if tone == 'alert' else INK, anchor='mm')
    return y + h


def save(img, name, output):
    path = os.path.join(output, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)
    print(f'  → {path}')


# ============================================================
# 各场景构造函数
# ============================================================

def master_vertical_layout(width, height, cell_size):
    """320 全图直接编辑；大屏居中棋盘并保留下方说明。"""
    if width == 320:
        return 126, None, 440
    note_height = 108
    toolbar_y = height - 138
    note_y = (toolbar_y - 10) - 12 - note_height
    available_top = 158
    available_bottom = note_y - 10
    board_height = LEVELS[24]['h'] * cell_size
    board_y = available_top + (available_bottom - available_top - board_height) / 2
    return board_y, note_y, toolbar_y


# --- 320 面板纵向锚点 ---
PANEL_HUD_BOTTOM = 126      # 320 面板 HUD 底部锚点
PANEL_TOOLBAR_TOP = 440     # 320 面板底部工具区顶部
PANEL_ANCHOR_SLACK = 24     # 余量在此以内保持顶部锚点，贴合已认可母版基线


def panel_vertical_layout(level_id, cell_size):
    """320 面板棋盘纵向位置：HUD 底与工具区顶之间垂直居中。
    棋盘接近填满可用高度时保持顶部锚点，已认可母版像素不变。"""
    board_height = LEVELS[level_id]['h'] * cell_size
    slack = (PANEL_TOOLBAR_TOP - PANEL_HUD_BOTTOM) - board_height
    if slack <= PANEL_ANCHOR_SLACK:
        return PANEL_HUD_BOTTOM
    return PANEL_HUD_BOTTOM + slack / 2


def panel_board_pos(level_id, cell_size):
    """320 面板棋盘左上角：横向居中，纵向按 panel_vertical_layout 定位。"""
    board_width = LEVELS[level_id]['w'] * cell_size
    return ((PW - board_width) / 2, panel_vertical_layout(level_id, cell_size))


def scene_board_master():
    """01 局内母版三尺寸：继承认可 board.png 的 C24 初局。"""
    sizes = [(320, 568), (390, 844), (430, 932)]
    cell_sizes = {320: 44, 390: 52, 430: 58}
    imgs = []
    for w, h in sizes:
        set_phone(w, h)
        cs = cell_sizes[w]
        img = Image.new('RGB', (w * S, h * S), PAGE)
        draw = ImageDraw.Draw(img, 'RGBA')
        state = board_state(24)
        phone(draw, img, 0, 0, state)
        board_y, note_y, toolbar_y = master_vertical_layout(w, h, cs)
        board_x = (w - LEVELS[24]['w'] * cs) / 2
        grid_board(draw, img, 0, 0, 24, cs, state, pos=(board_x, board_y))
        note_lines = ['沿格子划一笔，接通轨道']
        if note_y is not None:
            approved_instruction(draw, 0, note_y, note_lines, state)
        toolbar(draw, 0, 0, toolbar_y, {
            'tool': '铺轨', 'undo_disabled': True, 'approved_shell': True,
            'status_lines': note_lines,
        })
        imgs.append(img)

    # 拼接三尺寸
    total_w = sum(img.width for img in imgs) + (len(imgs) + 1) * 20 * S
    max_h = max(img.height for img in imgs)
    combined = Image.new('RGB', (total_w, max_h + 60 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    x = 20 * S
    for i, (img, (w, h)) in enumerate(zip(imgs, sizes)):
        combined.paste(img, (x, 40 * S))
        text(draw, (x / S + w / 2, 20), f'{w}×{h} · C24', 12, MUTED, anchor='mm')
        x += img.width + 20 * S
    return combined


def board_state(level_id, **overrides):
    lv = LEVELS[level_id]
    labels = {'A': '①', 'B': '②', 'C': '③'}
    state = {
        'level_id': level_id,
        'approved_shell': True,
        'title': f'C{level_id:02d} {lv["title"]}',
        'order': '→'.join(labels[sid] for sid in lv['order']),
        'count': f'0 / {len(lv["order"])}',
        'budget': f'0/{lv["budget"]}' if lv['budget'] is not None else None,
    }
    state.update(overrides)
    return state


def board_panel(label, level_id, cell_size, state, note_lines,
                tone='normal', tool='铺轨', undo=False):
    img = Image.new('RGB', (PW * S, PH * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    phone(draw, img, 0, 0, state)
    pos = panel_board_pos(level_id, cell_size) if PH < 700 else None
    geometry = grid_board(draw, img, 0, 0, level_id, cell_size, state, pos=pos)
    if state.get('approved_shell'):
        note_y = state.get('note_y', None if PH < 700 else geometry[1] + geometry[3] + 10)
        if note_y is not None:
            approved_instruction(draw, 0, note_y, note_lines, state, tone=tone)
        toolbar_y = 440 if PH < 700 else PH - 138
    else:
        tag(draw, 0, 408, note_lines, tone=tone)
        toolbar_y = 468
    toolbar(draw, 0, 0, toolbar_y, {
        'tool': tool, 'undo_disabled': not undo,
        'approved_shell': state.get('approved_shell', False),
        'status_lines': note_lines,
    })
    return label, img


def scene_board_states():
    """02 铺轨状态：全图直接编辑、额度反馈与分段续接。"""
    set_phone(320, 568)
    panels = [
        board_panel(
            '01 C24 全图直接编辑', 24, 44,
            board_state(24),
            ['沿格子划一笔，接通轨道'],
        ),
        board_panel(
            '02 C24 首笔预览 2/17', 24, 44,
            board_state(24, preview=C24_FIRST_STROKE),
            ['本笔预计 2/17 · 松手提交'],
        ),
        board_panel(
            '03 C24 首笔提交 2/17', 24, 44,
            board_state(24, tracks=C24_FIRST_STROKE, budget='2/17'),
            ['已用 2/17 · 撤销可回上笔'], undo=True,
        ),
        board_panel(
            '04 C24 拆除后 0/17', 24, 44,
            board_state(24, tracks={}, budget='0/17'),
            ['拆除 (1,2) · 释放 2 格'], tool='拆除', undo=True,
        ),
        board_panel(
            '05 C24 撤销后 2/17', 24, 44,
            board_state(24, tracks=C24_FIRST_STROKE, budget='2/17'),
            ['已撤销拆除 · 恢复 2/17'], undo=True,
        ),
        board_panel(
            '06 C24 ③遇箱拒绝', 24, 44,
            board_state(24, tracks=C24_FIRST_STROKE, budget='2/17',
                        reject_edge=((6, 1), (5, 1))),
            ['③向左遇箱 · 整笔拒绝'], tone='alert', undo=True,
        ),
        board_panel(
            '07 C17 超额预览 6/5', 17, 44,
            board_state(17, preview={
                (0, 2): 'E', (1, 2): 'EW', (2, 2): 'EW',
                (3, 2): 'EW', (4, 2): 'EW', (5, 2): 'W',
            }),
            ['本笔预计 6/5 · 超 1 格'], tone='alert',
        ),
        board_panel(
            '08 C17 拒绝后 0/5', 17, 44,
            board_state(17, reject_cell=(5, 2)),
            ['本笔预计 6/5 · 未铺设'], tone='alert',
        ),
        board_panel(
            '09 C17 合法绕桥 5/5', 17, 44,
            board_state(17, tracks=C17_VALID_TRACKS, budget='5/5'),
            ['借用旧桥 · 固定轨免费'], tone='ok', undo=True,
        ),
        board_panel(
            '10 C24 ③首段 4/17', 24, 44,
            board_state(24, tracks=C24_C_FIRST_SEGMENT, budget='4/17'),
            ['③首段完成 · 从 (6,4) 续接'], undo=True,
        ),
        board_panel(
            '11 C24 分段续接 7/17', 24, 44,
            board_state(24, tracks=C24_C_JOINED, budget='7/17'),
            ['第二段已提交 · 可分别撤销'], tone='ok', undo=True,
        ),
        board_panel(
            '12 C24 满额拒绝 19/17', 24, 44,
            board_state(24, tracks=C24_VALID_TRACKS, budget='17/17',
                        reject_cell=(3, 0)),
            ['本笔预计 19/17 · 未铺设'], tone='alert', undo=True,
        ),
        board_panel(
            '13 C17 拆出口段 3/5', 17, 44,
            board_state(17, tracks=C17_AFTER_EXIT_REMOVAL, budget='3/5'),
            ['拆 (4,2) · 释放 2 格'], tool='拆除', undo=True,
        ),
    ]

    # 拼接：3列，行数随实际状态增长。
    cols = 3
    rows = (len(panels) + cols - 1) // cols
    cw = 320 * S + 20 * S
    ch = 568 * S + 50 * S
    combined = Image.new('RGB', (cols * cw + 20 * S, rows * ch + 20 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    for i, (label, img) in enumerate(panels):
        x = (i % cols) * cw + 20 * S
        y = (i // cols) * ch + 20 * S
        combined.paste(img, (x, y + 30 * S))
        text(draw, (x / S + 160, y / S + 15), label, 12, MUTED, anchor='mm')
    return combined


def scene_trial_run():
    """03 试运行与失败复盘：C02 错序/同拍 + C24 小屏定位。"""
    set_phone(320, 568)
    panels = []

    # C02 暂停中
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2',
             'tracks': {(1, 2): 'EW', (2, 2): 'EW', (3, 2): 'EW', (4, 2): 'EW', (5, 2): 'EW'},
             'ship_pos': {'A': (3, 2), 'B': (4, 1)}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    tag(draw, 0, 408, ['第 2 拍 · 已暂停'])
    # 试运行控制条
    rr(draw, (12, 448, 308, 488), 8, PAPER, BTN_EDGE, 1)
    for i, t in enumerate(['暂停', '单步', '继续', '返回编辑']):
        text(draw, (50 + i * 70, 468), t, 10, INK, anchor='mm')
    panels.append(('C02 暂停', img))

    # C02 错序失败
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2',
             'tracks': {(1, 2): 'EW', (2, 2): 'EW', (3, 2): 'EW', (4, 2): 'EW', (5, 2): 'EW',
                        (4, 0): 'S', (4, 1): 'NS'},
             'ship_pos': {'A': (3, 2), 'B': (4, 2)}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    tag(draw, 0, 408, ['②抢跑了，该①先进口', '停在第 3 拍 · 0/2'], tone='alert')
    rr(draw, (12, 448, 308, 488), 8, PAPER, BTN_EDGE, 1)
    for i, t in enumerate(['定位问题', '查来路', '撤销一笔', '重跑']):
        text(draw, (50 + i * 70, 468), t, 10, INK, anchor='mm')
    panels.append(('C02 错序', img))

    # C02 同拍冲突
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2',
             'tracks': {(1, 2): 'EW', (2, 2): 'EW', (3, 2): 'EW', (4, 2): 'EW', (5, 2): 'EW',
                        (4, 0): 'S', (5, 0): 'WS', (5, 1): 'NS', (4, 1): 'NE'},
             'ship_pos': {'A': (3, 2), 'B': (4, 1)}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    tag(draw, 0, 408, ['同一拍挤进一个口，会撞', '停在第 3 拍 · 0/2'], tone='alert')
    rr(draw, (12, 448, 308, 488), 8, PAPER, BTN_EDGE, 1)
    for i, t in enumerate(['定位问题', '查来路', '撤销一笔', '重跑']):
        text(draw, (50 + i * 70, 468), t, 10, INK, anchor='mm')
    panels.append(('C02 同拍', img))

    # C24 小屏定位问题
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '17/17',
             'ship_pos': {'B': (4, 4), 'C': (4, 5), 'A': (2, 4)}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    tag(draw, 0, 408, ['③抢跑了，该②先进口', '定位问题 → 出口 (4,6)'], tone='alert')
    rr(draw, (12, 448, 308, 488), 8, PAPER, BTN_EDGE, 1)
    for i, t in enumerate(['定位问题', '查来路', '上次失败', '返回编辑']):
        text(draw, (50 + i * 70, 468), t, 10, INK, anchor='mm')
    panels.append(('C24 小屏定位', img))

    # 拼接：1行4列
    cols = 4
    cw = 320 * S + 20 * S
    ch = 568 * S + 50 * S
    combined = Image.new('RGB', (cols * cw + 20 * S, ch + 20 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    for i, (label, img) in enumerate(panels):
        x = i * cw + 20 * S
        y = 20 * S
        combined.paste(img, (x, y + 30 * S))
        text(draw, (x / S + 160, y / S + 15), label, 12, MUTED, anchor='mm')
    return combined


def scene_completion():
    """04 归队与成果交接：通过即完成、非模态成果。"""
    set_phone(320, 568)
    panels = []

    # 通过瞬间
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '3 / 3', 'budget': '17/17'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    # 成果卡片
    rr(draw, (30, 200, 290, 400), 14, PAPER, GREEN_DEEP, 2)
    text(draw, (160, 230), '全员归队', 18, GREEN_DEEP, bold=True, anchor='mm')
    text(draw, (160, 260), '② → ③ → ①', 14, INK, anchor='mm')
    text(draw, (160, 285), '用轨 17/17', 11, MUTED, anchor='mm')
    text(draw, (160, 305), '未用提示', 10, MUTED, anchor='mm')
    rr(draw, (80, 340, 240, 376), 10, GREEN, GREEN_DEEP, 1)
    text(draw, (160, 358), '收好成果', 14, PAPER, bold=True, anchor='mm')
    panels.append(('通过即完成', img))

    # 已保存 · 返回航线
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '3 / 3', 'budget': '17/17'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    rr(draw, (30, 200, 290, 400), 14, PAPER, GREEN_DEEP, 2)
    text(draw, (160, 230), '全员归队', 18, GREEN_DEEP, bold=True, anchor='mm')
    text(draw, (160, 260), '② → ③ → ①', 14, INK, anchor='mm')
    text(draw, (160, 285), '用轨 17/17 · 曾用提示', 11, MUTED, anchor='mm')
    rr(draw, (80, 340, 240, 376), 10, GREEN, GREEN_DEEP, 1)
    text(draw, (160, 358), '返回航线', 14, PAPER, bold=True, anchor='mm')
    panels.append(('已保存 · 返回航线', img))

    # 重玩后通过
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '3 / 3', 'budget': '15/17'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    rr(draw, (30, 200, 290, 400), 14, PAPER, GREEN_DEEP, 2)
    text(draw, (160, 230), '再次归队', 18, GREEN_DEEP, bold=True, anchor='mm')
    text(draw, (160, 260), '② → ③ → ①', 14, INK, anchor='mm')
    text(draw, (160, 285), '用轨 15/17 · 未用提示', 11, MUTED, anchor='mm')
    text(draw, (160, 305), '首通记录保留', 10, MUTED, anchor='mm')
    rr(draw, (80, 340, 240, 376), 10, GREEN, GREEN_DEEP, 1)
    text(draw, (160, 358), '返回航线', 14, PAPER, bold=True, anchor='mm')
    panels.append(('重玩通过', img))

    # 拼接
    cols = 3
    cw = 320 * S + 20 * S
    ch = 568 * S + 50 * S
    combined = Image.new('RGB', (cols * cw + 20 * S, ch + 20 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    for i, (label, img) in enumerate(panels):
        x = i * cw + 20 * S
        y = 20 * S
        combined.paste(img, (x, y + 30 * S))
        text(draw, (x / S + 160, y / S + 15), label, 12, MUTED, anchor='mm')
    return combined


def scene_session_menu():
    """05 菜单与续局：单层菜单、免确认重玩。"""
    set_phone(320, 568)
    panels = []

    # 菜单打开
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '2/17'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    # 菜单遮罩
    draw.rectangle([0, 0, 320 * S, 568 * S], fill=(0, 0, 0, 100))
    rr(draw, (40, 100, 280, 468), 14, PAPER, PAPER_EDGE, 2)
    text(draw, (160, 130), '星港编队', 16, bold=True, anchor='mm')
    # 三行开关
    for i, (label, on) in enumerate([('音乐', True), ('音效', True), ('减少动态效果', False)]):
        y = 170 + i * 44
        text(draw, (60, y + 12), label, 12)
        rr(draw, (220, y, 260, y + 28), 14, GREEN_TINT if on else PAPER, GREEN_DEEP if on else BTN_EDGE, 1)
        text(draw, (240, y + 14), '开' if on else '关', 10, GREEN_DEEP if on else MUTED, anchor='mm')
    # 玩法说明和重玩
    line(draw, (60, 310), (260, 310), PAPER_EDGE)
    rr(draw, (60, 330, 160, 364), 8, PAPER, BTN_EDGE, 1)
    text(draw, (110, 347), '玩法说明', 11, anchor='mm')
    rr(draw, (170, 330, 260, 364), 8, PAPER, BTN_EDGE, 1)
    text(draw, (215, 347), '重玩本关', 11, anchor='mm')
    # 继续游戏
    rr(draw, (60, 400, 260, 444), 10, GREEN, GREEN_DEEP, 1)
    text(draw, (160, 422), '继续游戏', 14, PAPER, bold=True, anchor='mm')
    panels.append(('菜单', img))

    # 重玩后（免确认，直接生效）
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '0/17'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    tag(draw, 0, 408, ['已重开 · 撤销可回上局'])
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': False})
    panels.append(('重玩后（免确认）', img))

    # 中断草稿恢复
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '7/17',
             'tracks': {(1, 0): 'S', (1, 1): 'NS', (1, 2): 'NS'},
             'preview': {(6, 1): 'S', (6, 2): 'NS'}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    tag(draw, 0, 408, ['有一笔没铺完', '继续这笔 ｜ 丢弃草稿'])
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': False})
    panels.append(('中断草稿', img))

    # 拼接
    cols = 3
    cw = 320 * S + 20 * S
    ch = 568 * S + 50 * S
    combined = Image.new('RGB', (cols * cw + 20 * S, ch + 20 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    for i, (label, img) in enumerate(panels):
        x = i * cw + 20 * S
        y = 20 * S
        combined.paste(img, (x, y + 30 * S))
        text(draw, (x / S + 160, y / S + 15), label, 12, MUTED, anchor='mm')
    return combined


def scene_gameplay_guide():
    """05A 玩法说明弹窗：三步滑动。"""
    set_phone(320, 568)
    panels = []

    steps = [
        ('第 1 步 · 铺轨', '沿格子划一笔，接通轨道', 1),
        ('第 2 步 · 同步出发', '两艇同时走，每拍一格', 2),
        ('第 3 步 · 按序归队', '全员按序到达才算完成', 3),
    ]

    for title, desc, step in steps:
        img = Image.new('RGB', (320 * S, 568 * S), PAGE)
        draw = ImageDraw.Draw(img, 'RGBA')
        # 背景压暗
        state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '0/17'}
        phone(draw, img, 0, 0, state)
        grid_board(draw, img, 0, 0, 24, 32, state)
        draw.rectangle([0, 0, 320 * S, 568 * S], fill=(0, 0, 0, 120))

        # 弹窗
        rr(draw, (20, 60, 300, 508), 16, PAPER, PAPER_EDGE, 2)
        # 关闭按钮
        text(draw, (280, 76), '×', 20, MUTED, anchor='mm')
        # 标题
        text(draw, (160, 100), title, 16, bold=True, anchor='mm')
        # 截图区域（用棋盘局部代替）
        rr(draw, (40, 130, 280, 370), 10, BOARD_BG, GRID_LINE, 1)
        # 在截图区域内居中绘制棋盘
        clip_cx, clip_cy = 160, 250  # 截图区域中心
        if step == 1:
            cs = 36
            lv = LEVELS[1]
            bw, bh = lv['w'] * cs, lv['h'] * cs
            grid_board(draw, img, 0, 0, 1, cs, pos=(clip_cx - bw / 2, clip_cy - bh / 2))
        elif step == 2:
            cs = 30
            lv = LEVELS[2]
            bw, bh = lv['w'] * cs, lv['h'] * cs
            grid_board(draw, img, 0, 0, 2, cs, pos=(clip_cx - bw / 2, clip_cy - bh / 2))
        else:
            cs = 26
            lv = LEVELS[24]
            bw, bh = lv['w'] * cs, lv['h'] * cs
            grid_board(draw, img, 0, 0, 24, cs, pos=(clip_cx - bw / 2, clip_cy - bh / 2))
        # 短句
        text(draw, (160, 400), desc, 13, INK, anchor='mm')
        # 页点
        for i in range(3):
            fill = GREEN_DEEP if i + 1 == step else PAPER_EDGE
            circ(draw, 140 + i * 20, 440, 5, fill)
        text(draw, (160, 462), f'{step} / 3', 10, MUTED, anchor='mm')
        # 继续游戏
        rr(draw, (80, 478, 240, 500), 8, GREEN, GREEN_DEEP, 1)
        text(draw, (160, 489), '继续游戏', 11, PAPER, bold=True, anchor='mm')
        panels.append((title, img))

    # 拼接
    cols = 3
    cw = 320 * S + 20 * S
    ch = 568 * S + 50 * S
    combined = Image.new('RGB', (cols * cw + 20 * S, ch + 20 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    for i, (label, img) in enumerate(panels):
        x = i * cw + 20 * S
        y = 20 * S
        combined.paste(img, (x, y + 30 * S))
        text(draw, (x / S + 160, y / S + 15), label, 12, MUTED, anchor='mm')
    return combined


def scene_onboarding():
    """06 首教与迁移：C01 起步、C02 分段首教、C03 回归。"""
    set_phone(320, 568)
    panels = []

    # C01 起步
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C01 第一盏引航灯', 'order': '①', 'count': '0 / 1',
             'ship_pos': {'A': (0, 2)}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 1, 48, state)
    tag(draw, 0, 408, ['沿格子划一笔'])
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': True})
    panels.append(('C01 起步', img))

    # C02 端口教学
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    tag(draw, 0, 408, ['两个口进，一个口出', '两艇同时走 · 每拍一格'])
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': True})
    panels.append(('C02 端口', img))

    # C02 错序反馈
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2',
             'tracks': {(1, 2): 'EW', (2, 2): 'EW', (3, 2): 'EW', (4, 2): 'EW', (5, 2): 'EW',
                        (4, 0): 'S', (4, 1): 'NS'},
             'ship_pos': {'A': (3, 2), 'B': (4, 2)}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    tag(draw, 0, 408, ['②抢先了', '数它俩到进口各几格'], tone='alert')
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': False})
    panels.append(('C02 错序反馈', img))

    # C03 回归
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C03 旧轨只开两端', 'order': '①', 'count': '0 / 1'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 3, 48, state)
    tag(draw, 0, 408, ['找相对的两个开口'])
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': True})
    panels.append(('C03 回归', img))

    # 拼接
    cols = 4
    cw = 320 * S + 20 * S
    ch = 568 * S + 50 * S
    combined = Image.new('RGB', (cols * cw + 20 * S, ch + 20 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    for i, (label, img) in enumerate(panels):
        x = i * cw + 20 * S
        y = 20 * S
        combined.paste(img, (x, y + 30 * S))
        text(draw, (x / S + 160, y / S + 15), label, 12, MUTED, anchor='mm')
    return combined


def scene_hint_drawer():
    """07 三层提示：观察→关系→具体一步。"""
    set_phone(320, 568)
    panels = []

    # 观察层
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    # 提示纸签
    rr(draw, (20, 380, 300, 468), 10, PAPER, GREEN_DEEP, 1)
    text(draw, (160, 396), '观察', 10, MUTED, anchor='mm')
    text(draw, (160, 420), '数它俩到进口各几格', 12, INK, anchor='mm')
    rr(draw, (200, 438, 290, 460), 6, GREEN_TINT, GREEN_DEEP, 1)
    text(draw, (245, 449), '看关系 →', 10, GREEN_DEEP, anchor='mm')
    panels.append(('观察层', img))

    # 关系层
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    rr(draw, (20, 380, 300, 468), 10, PAPER, GREEN_DEEP, 1)
    text(draw, (160, 396), '关系', 10, MUTED, anchor='mm')
    text(draw, (160, 420), '加长一条路，它就晚到', 12, INK, anchor='mm')
    rr(draw, (200, 438, 290, 460), 6, GREEN_TINT, GREEN_DEEP, 1)
    text(draw, (245, 449), '看这一步', 10, GREEN_DEEP, anchor='mm')
    panels.append(('关系层', img))

    # 具体一步
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2',
             'preview': {(4, 0): 'S', (5, 0): 'WS', (5, 1): 'NS', (4, 1): 'NE'}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    rr(draw, (20, 380, 300, 468), 10, PAPER, GREEN_DEEP, 1)
    text(draw, (160, 396), '具体一步', 10, MUTED, anchor='mm')
    text(draw, (160, 420), '先接汇口北边这一小段', 12, INK, anchor='mm')
    text(draw, (160, 442), '玩家亲手执行 · 已记录辅助', 9, MUTED, anchor='mm')
    panels.append(('具体一步', img))

    # 失效回退
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2',
             'tracks': {(4, 0): 'S', (5, 0): 'WS', (5, 1): 'NS', (4, 1): 'NE'}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    rr(draw, (20, 380, 300, 468), 10, PAPER, PAPER_EDGE, 1)
    text(draw, (160, 396), '提示已过期', 10, MUTED, anchor='mm')
    text(draw, (160, 420), '刚才那步不适用了', 12, MUTED, anchor='mm')
    text(draw, (160, 442), '回到关系层', 10, GREEN_DEEP, anchor='mm')
    panels.append(('失效回退', img))

    # 拼接
    cols = 4
    cw = 320 * S + 20 * S
    ch = 568 * S + 50 * S
    combined = Image.new('RGB', (cols * cw + 20 * S, ch + 20 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    for i, (label, img) in enumerate(panels):
        x = i * cw + 20 * S
        y = 20 * S
        combined.paste(img, (x, y + 30 * S))
        text(draw, (x / S + 160, y / S + 15), label, 12, MUTED, anchor='mm')
    return combined


def scene_hint_monetization():
    """07A 提示商业化阶梯。"""
    set_phone(320, 568)
    panels = []

    # 首次免费
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    rr(draw, (20, 380, 300, 468), 10, PAPER, GREEN_DEEP, 1)
    text(draw, (160, 396), '具体一步', 10, MUTED, anchor='mm')
    text(draw, (160, 420), '本关首次免费', 12, GREEN_DEEP, bold=True, anchor='mm')
    rr(draw, (100, 438, 220, 460), 6, GREEN, GREEN_DEEP, 1)
    text(draw, (160, 449), '免费查看', 11, PAPER, bold=True, anchor='mm')
    panels.append(('首次免费', img))

    # 第二次分享
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    rr(draw, (20, 380, 300, 468), 10, PAPER, PAPER_EDGE, 1)
    text(draw, (160, 396), '具体一步 · 第 2 次', 10, MUTED, anchor='mm')
    text(draw, (160, 420), '分享解锁', 12, INK, anchor='mm')
    rr(draw, (100, 438, 220, 460), 6, BLUE, BLUE, 1)
    text(draw, (160, 449), '分享解锁', 11, PAPER, bold=True, anchor='mm')
    panels.append(('第二次分享', img))

    # 第三次广告
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    rr(draw, (20, 380, 300, 468), 10, PAPER, PAPER_EDGE, 1)
    text(draw, (160, 396), '具体一步 · 第 3 次起', 10, MUTED, anchor='mm')
    text(draw, (160, 420), '广告解锁', 12, INK, anchor='mm')
    rr(draw, (100, 438, 220, 460), 6, ALERT, ALERT, 1)
    text(draw, (160, 449), '广告解锁', 11, PAPER, bold=True, anchor='mm')
    panels.append(('第三次广告', img))

    # 中断补发
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C02 让一步再出发', 'order': '①→②', 'count': '0 / 2'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 2, 40, state)
    rr(draw, (20, 380, 300, 468), 10, PAPER, GREEN_DEEP, 1)
    text(draw, (160, 396), '上次奖励已保留', 10, GREEN_DEEP, anchor='mm')
    text(draw, (160, 420), '无需再次解锁', 12, GREEN_DEEP, bold=True, anchor='mm')
    rr(draw, (100, 438, 220, 460), 6, GREEN, GREEN_DEEP, 1)
    text(draw, (160, 449), '继续查看', 11, PAPER, bold=True, anchor='mm')
    panels.append(('中断补发', img))

    # 拼接
    cols = 4
    cw = 320 * S + 20 * S
    ch = 568 * S + 50 * S
    combined = Image.new('RGB', (cols * cw + 20 * S, ch + 20 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    for i, (label, img) in enumerate(panels):
        x = i * cw + 20 * S
        y = 20 * S
        combined.paste(img, (x, y + 30 * S))
        text(draw, (x / S + 160, y / S + 15), label, 12, MUTED, anchor='mm')
    return combined


def scene_resume():
    """08 续局与中断恢复。"""
    set_phone(320, 568)
    panels = []

    # 冷启动恢复
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '7/17',
             'tracks': {(1, 0): 'S', (1, 1): 'NS', (1, 2): 'NS', (6, 1): 'S', (6, 2): 'NS'}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    tag(draw, 0, 408, ['继续上次的布局', '已用 7/17'])
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': False})
    panels.append(('冷启动恢复', img))

    # 坏档重开
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '0/17'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    tag(draw, 0, 408, ['本局从开头开始了'], tone='alert')
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': True})
    panels.append(('坏档重开', img))

    # 中断草稿恢复
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '7/17',
             'tracks': {(1, 0): 'S', (1, 1): 'NS', (1, 2): 'NS', (6, 1): 'S', (6, 2): 'NS'},
             'preview': {(6, 3): 'NS', (6, 4): 'NS'}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    tag(draw, 0, 408, ['有一笔没铺完', '继续这笔 ｜ 丢弃草稿'])
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': False})
    panels.append(('中断草稿', img))

    # 拼接
    cols = 3
    cw = 320 * S + 20 * S
    ch = 568 * S + 50 * S
    combined = Image.new('RGB', (cols * cw + 20 * S, ch + 20 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    for i, (label, img) in enumerate(panels):
        x = i * cw + 20 * S
        y = 20 * S
        combined.paste(img, (x, y + 30 * S))
        text(draw, (x / S + 160, y / S + 15), label, 12, MUTED, anchor='mm')
    return combined


# ============================================================
# 主函数
# ============================================================

SCENES = {
    'board-states/board-master-lowfi.png': scene_board_master,
    'board-states/board-states-lowfi.png': scene_board_states,
    'trial-run/trial-run-lowfi.png': scene_trial_run,
    'completion/completion-lowfi.png': scene_completion,
    'session-menu/session-menu-lowfi.png': scene_session_menu,
    'session-menu/gameplay-guide-lowfi.png': scene_gameplay_guide,
    'onboarding/onboarding-lowfi.png': scene_onboarding,
    'hint-drawer/hint-drawer-lowfi.png': scene_hint_drawer,
    'hint-drawer/hint-monetization-lowfi.png': scene_hint_monetization,
    'session-menu/resume-lowfi.png': scene_resume,
}


def main():
    parser = argparse.ArgumentParser(description='星港编队低保真生成器')
    parser.add_argument('--output', default=None, help='输出目录（默认写入策划目录）')
    args = parser.parse_args()

    if args.output:
        output = args.output
    else:
        # 默认输出到策划目录
        output = os.path.join(os.path.dirname(__file__), '..', '..', '..',
                              'docs', 'game-design', 'gameplay', 'starport-convoy', 'planning')
        output = os.path.abspath(output)

    print(f'星港编队低保真生成器 → {output}')
    for name, scene_fn in SCENES.items():
        print(f'  生成 {name}...')
        img = scene_fn()
        save(img, name, output)
    print('完成。')


if __name__ == '__main__':
    main()
