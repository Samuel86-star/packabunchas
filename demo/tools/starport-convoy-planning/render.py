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


def phone(draw, img, ox, oy, state):
    """绘制手机外框 + 顶部导航 + 目标纸签。"""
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


def grid_board(draw, img, ox, oy, level_id, cell_size, state=None, pos=None):
    """绘制棋盘：格子、轨道、小艇、汇口、出口、货箱。
    pos: 可选 (bx, by) 直接指定棋盘左上角，跳过自动居中。"""
    state = state or {}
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

    return bx, by, bw, bh


def toolbar(draw, ox, oy, y, state=None):
    """底栏：铺轨/拆除/撤销/提示 + 试运行。"""
    state = state or {}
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


def save(img, name, output):
    path = os.path.join(output, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)
    print(f'  → {path}')


# ============================================================
# 各场景构造函数
# ============================================================

def scene_board_master():
    """01 局内母版三尺寸：C24 初局 0/3、0/17。"""
    sizes = [(320, 568), (390, 844), (430, 932)]
    cell_sizes = {320: 32, 390: 48, 430: 52}
    imgs = []
    for w, h in sizes:
        set_phone(w, h)
        cs = cell_sizes[w]
        img = Image.new('RGB', (w * S, h * S), PAGE)
        draw = ImageDraw.Draw(img, 'RGBA')
        state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '0/17'}
        phone(draw, img, 0, 0, state)
        grid_board(draw, img, 0, 0, 24, cs)
        # 底栏位置：确保工具栏和试运行按钮都在手机框内
        tb_y = min(h - 100, 106 + lv_h * cs + 30) if (lv_h := LEVELS[24]['h']) else h - 100
        tag_y = max(tb_y - 52, 106 + LEVELS[24]['h'] * cs + 12)
        tag(draw, 0, tag_y, ['沿格子划一笔，接通轨道'])
        toolbar(draw, 0, 0, tb_y, {'tool': '铺轨', 'undo_disabled': True})
        imgs.append(img)

    # 拼接三尺寸
    total_w = sum(img.width for img in imgs) + 40 * S
    max_h = max(img.height for img in imgs)
    combined = Image.new('RGB', (total_w, max_h + 60 * S), PAGE)
    draw = ImageDraw.Draw(combined)
    x = 20 * S
    for i, (img, (w, h)) in enumerate(zip(imgs, sizes)):
        combined.paste(img, (x, 40 * S))
        text(draw, (x / S + w / 2, 20), f'{w}×{h}', 12, MUTED, anchor='mm')
        x += img.width + 20 * S
    return combined


def scene_board_states():
    """02 铺轨状态：C24 预览/提交/拆除/拒绝 + C17 额度。"""
    set_phone(320, 568)
    panels = []

    # C24 预览状态
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '0/17',
             'preview': {(1, 0): 'S', (1, 1): 'NS', (1, 2): 'NS'}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    tag(draw, 0, 408, ['预览 3/17', '松手提交'])
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': True})
    panels.append(('C24 预览', img))

    # C24 提交后
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '3/17',
             'tracks': {(1, 0): 'S', (1, 1): 'NS', (1, 2): 'NS'}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    tag(draw, 0, 408, ['已用 3/17', '撤销可回上笔'])
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': False})
    panels.append(('C24 已提交 3/17', img))

    # C17 额度预览
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C17 借用旧桥', 'order': '①', 'count': '0 / 1', 'budget': '0/5',
             'preview': {(0, 2): 'E', (1, 2): 'EW', (2, 2): 'EW', (3, 2): 'EW', (4, 2): 'EW', (5, 2): 'W'}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 17, 40, state)
    tag(draw, 0, 408, ['本笔预计 6/5，超了 1 格'], tone='alert')
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': True})
    panels.append(('C17 超额预览', img))

    # C17 松手拒绝
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C17 借用旧桥', 'order': '①', 'count': '0 / 1', 'budget': '0/5'}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 17, 40, state)
    tag(draw, 0, 408, ['超了 1 格 · 没铺上', '已用仍为 0/5'], tone='alert')
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': True})
    panels.append(('C17 拒绝后', img))

    # C24 拆除
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '3/17',
             'tracks': {(1, 0): 'S', (1, 1): 'NS', (1, 2): 'NS'}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    tag(draw, 0, 408, ['拆除模式', '划过轨道即可拆'])
    toolbar(draw, 0, 0, 468, {'tool': '拆除', 'undo_disabled': False})
    panels.append(('C24 拆除', img))

    # C24 拒绝（遇箱）
    img = Image.new('RGB', (320 * S, 568 * S), PAGE)
    draw = ImageDraw.Draw(img, 'RGBA')
    state = {'title': 'C24 同一趟星光', 'order': '②→③→①', 'count': '0 / 3', 'budget': '3/17',
             'tracks': {(1, 0): 'S', (1, 1): 'NS', (1, 2): 'NS'}}
    phone(draw, img, 0, 0, state)
    grid_board(draw, img, 0, 0, 24, 32, state)
    tag(draw, 0, 408, ['这儿接不上', '整笔拒绝，轨道保留'], tone='alert')
    toolbar(draw, 0, 0, 468, {'tool': '铺轨', 'undo_disabled': False})
    panels.append(('C24 拒绝', img))

    # 拼接：2行3列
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
