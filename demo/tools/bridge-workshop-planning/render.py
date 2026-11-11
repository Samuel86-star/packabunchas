#!/usr/bin/env python3
# 陨石立交低保真生成源。用 Pillow 绘制策划线框，输出到各专项策划目录。
# 题面与构件取自 demo/phase-one/bridge-levels.js 的 B01/B04 rev.1 候选数据。
"""用法: python3 -B demo/tools/bridge-workshop-planning/render.py [--output DIR]"""
import argparse
import os
from PIL import Image, ImageDraw, ImageFont

S = 2  # 渲染倍率：布局按 320×568 逻辑像素，图上 ×2

INK = (43, 43, 40)
MUTED = (110, 106, 94)
PAGE = (239, 237, 228)
SCREEN = (247, 243, 233)
PAPER = (251, 247, 236)
PAPER_EDGE = (155, 139, 109)
BOARD_TOP = (220, 231, 225)
BOARD_BOT = (201, 218, 210)
TILE = (232, 220, 192)
TILE_EDGE = (184, 166, 126)
GREEN = (62, 124, 79)
GREEN_DEEP = (47, 107, 79)
GREEN_TINT = (207, 227, 210)
BLUE = (74, 123, 166)
ALERT = (176, 83, 47)
ALERT_TINT = (243, 222, 210)
BTN_EDGE = (168, 152, 119)
TRAY_EDGE = (168, 152, 119)

PIECES = {
    'A': {'voxels': [(0, 0, 1), (1, 0, 0), (1, 0, 1), (1, 1, 0), (1, 1, 1)],
          'faces': ((229, 169, 92), (201, 127, 49), (169, 100, 38))},
    'B': {'voxels': [(0, 1, 1), (1, 0, 1), (1, 1, 1), (2, 1, 0), (2, 1, 1)],
          'faces': ((176, 209, 153), (139, 175, 113), (111, 148, 87))},
    'C': {'voxels': [(0, 0, 0), (0, 0, 1), (0, 1, 0), (0, 1, 1), (0, 2, 0)],
          'faces': ((201, 187, 230), (167, 149, 204), (138, 118, 181))},
}
B01 = {'A': [(0, 0, 0), (0, 0, 1), (1, 0, 1)], 'B': [(0, 0, 0), (0, 0, 1)]}


def font(size, bold=False):
    """微软雅黑；可用 BW_LOFI_FONT / BW_LOFI_FONT_BOLD 覆盖为兼容字集。"""
    path = os.environ.get('BW_LOFI_FONT_BOLD' if bold else 'BW_LOFI_FONT')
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


# --- 等距体素 ---
# vx=(cw/2, ch/2), vy=(-cw/2, ch/2), vz=(0,-ch)；棋盘 3×3×2。
CW, CH = 56, 28  # 1× 逻辑尺寸（图上 ×S）


class Iso:
    def __init__(self, ox, oy, cw=CW, ch=CH):
        self.ox, self.oy, self.cw, self.ch = ox, oy, cw, ch

    def p(self, x, y, z=0):
        return (self.ox + (x - y) * self.cw / 2,
                self.oy + (x + y) * self.ch / 2 - z * self.ch)


def cube(draw, iso, x, y, z, faces, edge=INK, alpha=None):
    """单个体素：顶面、左面（+y 侧）、右面（+x 侧）。"""
    cw, ch = iso.cw / 2, iso.ch / 2
    p000 = iso.p(x, y, z)
    top = [iso.p(x, y, z + 1), iso.p(x + 1, y, z + 1),
           iso.p(x + 1, y + 1, z + 1), iso.p(x, y + 1, z + 1)]
    left = [iso.p(x, y + 1, z + 1), iso.p(x + 1, y + 1, z + 1),
            iso.p(x + 1, y + 1, z), iso.p(x, y + 1, z)]
    right = [iso.p(x + 1, y, z + 1), iso.p(x + 1, y + 1, z + 1),
             iso.p(x + 1, y + 1, z), iso.p(x + 1, y, z)]
    for poly, col in ((top, faces[0]), (left, faces[1]), (right, faces[2])):
        pts = [(px * S, py * S) for px, py in poly]
        if alpha:
            draw.polygon(pts, fill=col + (alpha,), outline=edge + (alpha,))
        else:
            draw.polygon(pts, fill=col, outline=edge)


def piece(draw, iso, name, pos, voxels=None, alpha=None):
    """按绘制顺序（x+y+z 升序）画一件刚体。pos=(x,y,z) 为平移。"""
    vox = voxels if voxels is not None else PIECES[name]['voxels']
    faces = PIECES[name]['faces']
    cells = sorted(((x + pos[0], y + pos[1], z + pos[2]) for x, y, z in vox),
                   key=lambda c: (c[0] + c[1] + c[2], c[2]))
    for x, y, z in cells:
        cube(draw, iso, x, y, z, faces, alpha=alpha)


def board(draw, iso, lower_blocked=False, solid_band=False):
    """3×3 底板（z=0 顶面）+ 下层空路带；绿桥带由 scene 在构件之后补画。"""
    for x in range(3):
        for y in range(3):
            poly = [iso.p(x, y, 0), iso.p(x + 1, y, 0),
                    iso.p(x + 1, y + 1, 0), iso.p(x, y + 1, 0)]
            draw.polygon([(px * S, py * S) for px, py in poly],
                         fill=TILE, outline=TILE_EDGE)
    if solid_band:
        band(draw, iso, [(0, 1), (1, 1), (2, 1)], 1, GREEN, solid=True)
    col = ALERT if lower_blocked else BLUE
    band(draw, iso, [(1, 0), (1, 1), (1, 2)], 0, col, solid=False)


def band(draw, iso, cells, z, color, solid):
    """目标带：实带画箭头线，空带画虚线框。"""
    pts = [iso.p(x + 0.5, y + 0.5, z + (1 if solid else 0)) for x, y in cells]
    if solid:
        a, b = pts[0], pts[-1]
        line(draw, a, b, color, 3)
        dx, dy = b[0] - a[0], b[1] - a[1]
        n = (dx * dx + dy * dy) ** 0.5 or 1
        ux, uy = dx / n, dy / n
        tip = (b[0] + ux * 8, b[1] + uy * 8)
        wing = ((-uy * 5 - ux * 6), (ux * 5 - uy * 6))
        draw.polygon([(tip[0] * S, tip[1] * S),
                      ((b[0] + wing[0]) * S, (b[1] + wing[1]) * S),
                      ((b[0] - wing[1]) * S, (b[1] + wing[0]) * S)],
                     fill=color)
    else:
        for x, y in cells:
            poly = [iso.p(x + 0.18, y + 0.18, 0), iso.p(x + 0.82, y + 0.18, 0),
                    iso.p(x + 0.82, y + 0.82, 0), iso.p(x + 0.18, y + 0.82, 0)]
            dash_poly(draw, poly, color, 2)


def line(draw, a, b, color, w=1):
    draw.line([(a[0] * S, a[1] * S), (b[0] * S, b[1] * S)],
              fill=color, width=w * S)


def dash_poly(draw, poly, color, w=1, dash=5, gap=4):
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        n = (dx * dx + dy * dy) ** 0.5 or 1
        ux, uy = dx / n, dy / n
        t = 0.0
        while t < n:
            e = min(t + dash, n)
            line(draw, (a[0] + ux * t, a[1] + uy * t),
                 (a[0] + ux * e, a[1] + uy * e), color, w)
            t = e + gap


# --- 手机框内 UI 部件（坐标为逻辑像素；PW/PH 为当前机身） ---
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
    """绘制一帧 320×568 界面。state 键见各分镜构造函数。"""
    rr(draw, (ox, oy, ox + PW, oy + PH), 14, SCREEN, PAPER_EDGE, 1)
    # 顶部导航：返回、菜单、胶囊占位
    text(draw, (ox + 16, oy + 26), '<', 16, bold=True)
    text(draw, (ox + 44, oy + 26), '≡', 16, bold=True)
    rr(draw, (ox + PW - 92, oy + 14, ox + PW - 12, oy + 38), 12,
       PAPER, PAPER_EDGE, 1)
    text(draw, (ox + PW - 52, oy + 26), '微信胶囊', 9, MUTED, anchor='mm')
    # 目标签
    rr(draw, (ox + 12, oy + 48, ox + PW - 12, oy + 96), 10, PAPER, PAPER_EDGE, 1)
    rr(draw, (ox + 22, oy + 58, ox + 50, oy + 86), 6, GREEN_TINT, GREEN_DEEP, 1)
    text(draw, (ox + 36, oy + 72), '⌐', 14, GREEN_DEEP, bold=True, anchor='mm')
    text(draw, (ox + 58, oy + 56), '陨石立交', 13, bold=True)
    text(draw, (ox + 58, oy + 76), '上层铺桥 · 下层留空', 9, MUTED)
    line(draw, (ox + PW - 92, oy + 56), (ox + PW - 92, oy + 88), PAPER_EDGE)
    text(draw, (ox + PW - 56, oy + 62), '已安装', 9, MUTED, anchor='mm')
    text(draw, (ox + PW - 56, oy + 82), state.get('count', '0 / 3'), 14,
         bold=True, anchor='mm')
    # 棋盘区（纵向预算：导航12–40 目标签46–94 棋盘100–328 控件332–378）
    if PW == 320:
        bx0, by0, bx1, by1 = ox + 12, oy + 100, ox + PW - 12, oy + 368
        lab_y = oy + 112
    else:  # 390/430：工作台外框含右侧控件栏
        bh = {390: 417, 430: 467}[PW]
        bw_ = {390: 354, 430: 390}[PW]
        bx0 = ox + (PW - bw_) / 2
        by0 = oy + (118 if PW == 390 else 122)
        bx1, by1 = bx0 + bw_, by0 + bh
        lab_y = by0 + 12
    vgrad(img, (bx0, by0, bx1, by1), BOARD_TOP, BOARD_BOT)
    rr(draw, (bx0, by0, bx1, by1), 8, None, (150, 170, 160), 1)
    text(draw, (ox + 24, lab_y), '上层实桥 → 东', 9, GREEN_DEEP)
    # 下层标签落在台面高度：棋盘区左下角，贴近蓝带南侧出口
    text(draw, (ox + 24, by1 - 26), '下层空路 ↓ 南', 9, BLUE)
    return (bx0, by0, bx1, by1)


def circ(draw, cx, cy, r, fill, outline=None, w=1):
    draw.ellipse([(cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S],
                 fill=fill, outline=outline, width=w * S)


def controls(draw, ox, oy, y, observe='整体', drop='下', disabled=False):
    """全尺寸统一：观察三档横滑杆置顶、全机居中；落层标签与双键同行、
    全机居中于摆放区正下方。"""
    col = MUTED if disabled else INK
    if PW == 320:
        by0, by1 = oy + 100, oy + 368
    elif PW == 390:
        by0, by1 = oy + 118, oy + 535
    else:
        by0, by1 = oy + 122, oy + 589
    cx = ox + PW / 2
    # 观察：顶部三档横滑杆（整体－上层－下层），整机水平居中
    ty = by0 + 36
    x0, x1 = cx - 70, cx + 70
    text(draw, (cx, by0 + 12), '观察', 9, MUTED, anchor='mm')
    line(draw, (x0, ty), (x1, ty), BTN_EDGE, 3)
    stops = ('整体', '上层', '下层')
    sel_i = stops.index(observe) if observe in stops and not disabled else -1
    for i, lab in enumerate(stops):
        sx = x0 + (x1 - x0) * i / 2
        sel = i == sel_i
        circ(draw, sx, ty, 3, PAPER, BTN_EDGE)
        text(draw, (sx, ty + 16), lab, 9,
             GREEN_DEEP if sel else MUTED, bold=sel, anchor='mm')
    if sel_i >= 0:
        circ(draw, x0 + (x1 - x0) * sel_i / 2, ty, 7.5,
             GREEN_TINT, GREEN_DEEP, 2)
    # 落层：标签与双键同行，整机水平居中，摆在摆放区正下方
    row_y = by1 - 46
    lab_w = textw(draw, '落层', 9)
    total = lab_w + 10 + 44 + 8 + 44
    bx = cx - total / 2
    text(draw, (bx + lab_w / 2, row_y + 18), '落层', 9, MUTED, anchor='mm')
    for i, lab in enumerate(('下', '上')):
        bxx = bx + lab_w + 10 + i * 52
        sel = lab == drop and not disabled
        rr(draw, (bxx, row_y, bxx + 44, row_y + 36), 8,
           GREEN_TINT if sel else PAPER, GREEN_DEEP if sel else BTN_EDGE, 1)
        text(draw, (bxx + 22, row_y + 18), lab, 11,
             GREEN_DEEP if sel else col, anchor='mm')
    return by1


def tag(draw, ox, y, lines, tone='normal', w=None, h=None):
    """反馈纸签。tone: normal / ok / alert。"""
    w = w or PW - 24
    x = ox + (PW - w) / 2
    h = h or 42  # 高度固定（容纳两行），内容垂直居中
    edge = ALERT if tone == 'alert' else (GREEN_DEEP if tone == 'ok' else PAPER_EDGE)
    fill = ALERT_TINT if tone == 'alert' else PAPER
    rr(draw, (x, y, x + w, y + h), 8, fill, edge, 1)
    tcol = ALERT if tone == 'alert' else INK
    cy = y + h / 2 - 7 * (len(lines) - 1)
    for i, ln in enumerate(lines):
        text(draw, (x + w / 2, cy + i * 14), ln, 10, tcol, anchor='mm')
    return y + h


def tray(draw, ox, y, slots, label=None, h=60, empty_note=None,
         select=None):
    """待装托盘：常态只排待装件并整体居中；小件按可用空间等比缩放，
    字母标在槽位右下角，永不与构件重叠。"""
    pending = [s for s in slots if s[1] is not None]
    n = len(pending)
    rr(draw, (ox + 12, y, ox + PW - 12, y + h), 10, PAPER, TRAY_EDGE, 1)
    if not pending and empty_note:  # 全部就位：修饰占位，不留空壳
        rr(draw, (ox + 24, y + 14, ox + PW - 24, y + h - 14), 8,
           (235, 242, 234), GREEN_DEEP, 1)
        text(draw, (ox + PW / 2, y + h / 2 - 3), empty_note, 9,
             GREEN_DEEP, anchor='mm')
    sw = (PW - 24 - 16) / 3
    zone_top, zone_bot = y + 18, y + h - 26
    for i, (name, vox, note) in enumerate(pending):
        cx = ox + PW / 2 + (i - (n - 1) / 2) * sw
        span = max(vx + vy + 2 for vx, vy, vz in vox)
        ch = min((zone_bot - zone_top) / (2 + span / 2),
                 11 if PW == 320 else 20)
        iso = Iso(cx, zone_top + 2 * ch, cw=2 * ch, ch=ch)
        piece(draw, iso, name, (0, 0, 0), voxels=vox)
        if name == select:  # 点选后构件下方出现「转正」chip
            pbottom = zone_top + 2 * ch + span * ch / 2
            cy = min(pbottom + 13, y + h - 13)
            rr(draw, (cx - 23, cy - 10, cx + 23, cy + 10), 8,
               GREEN_TINT, GREEN_DEEP, 1)
            text(draw, (cx, cy), '转正', 9, GREEN_DEEP, bold=True,
                 anchor='mm')
        else:
            note_t = f'{name} {note}'.strip()
            text(draw, (cx + sw / 2 - 16, y + h - 12), note_t, 9, MUTED,
                 anchor='mm')
    lab = label or f'待装构件 · {n}件'
    wlab = textw(draw, lab, 9) + 16
    rr(draw, (ox + PW / 2 - wlab / 2, y - 8, ox + PW / 2 + wlab / 2, y + 8),
       8, PAPER, TRAY_EDGE, 1)
    text(draw, (ox + PW / 2, y), lab, 9, MUTED, anchor='mm')
    return y + h


def bottombar(draw, ox, y, main='▶ 试跑', tools=('撤销', '提示'),
              main_tone='normal', disabled_tools=(), h=None, bleed_to=None):
    """单行底板：撤销／提示居左，试跑在右占主位。"""
    h = h or (52 if PW == 320 else 56)
    bh = 40 if PW == 320 else 44
    panel_h = (bleed_to if bleed_to else y + h) - y
    by = y + (panel_h - bh) / 2  # 三键在底色区高度上垂直居中
    if bleed_to:  # 皮革底色延伸到屏底安全区，触区保持上抬
        draw.rounded_rectangle([(ox + 12) * S, y * S, (ox + PW - 12) * S,
                                bleed_to * S], radius=10 * S,
                               corners=(True, True, False, False),
                               fill=(240, 231, 211), outline=TRAY_EDGE,
                               width=1 * S)
        rr(draw, (ox, bleed_to - PH, ox + PW, bleed_to), 14, None,
           PAPER_EDGE, 1)
    else:
        rr(draw, (ox + 12, y, ox + PW - 12, y + h), 10, (240, 231, 211),
           TRAY_EDGE, 1)
    tw = (PW - 44 - 8 * len(tools)) / (len(tools) + 1)  # 三键等宽
    x = ox + 22
    for lab in tools:
        dis = lab in disabled_tools
        rr(draw, (x, by, x + tw, by + bh), 8, PAPER, BTN_EDGE, 1)
        text(draw, (x + tw / 2, by + bh / 2), lab, 11,
             MUTED if dis else INK, anchor='mm')
        x += tw + 8
    edge = GREEN_DEEP if main_tone == 'ok' else BTN_EDGE
    rr(draw, (x, by, x + tw, by + bh), 8,
       GREEN_TINT if main_tone == 'ok' else (242, 232, 206), edge, 1)
    tcol = GREEN_DEEP if main_tone == 'ok' else INK
    play = main.startswith('▶ ')
    label = main[2:] if play else main
    wlab = textw(draw, label, 12, bold=True)
    mcx = x + tw / 2 + (8 if play else 0)
    cy = by + bh / 2
    text(draw, (mcx, cy), label, 12, tcol, bold=True, anchor='mm')
    if play:
        tx = mcx - wlab / 2 - 18
        draw.polygon([(tx * S, (cy - 6.5) * S), (tx * S, (cy + 6.5) * S),
                      ((tx + 11) * S, cy * S)], fill=tcol)
    return y + h


def dim_layer(img, ox, oy, alpha=90):
    over = Image.new('RGBA', img.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(over)
    od.rounded_rectangle([(ox + 12) * S, (oy + 48) * S, (ox + PW - 12) * S,
                          (oy + PH - 8) * S], radius=10 * S,
                         fill=(43, 43, 40, alpha))
    img.alpha_composite(over)


def toggle(draw, xr, cy, on):
    """开关滑钮：xr 为右缘，cy 为中线。"""
    rr(draw, (xr - 40, cy - 11, xr, cy + 11), 11,
       GREEN_TINT if on else SCREEN, GREEN_DEEP if on else BTN_EDGE, 1)
    circ(draw, xr - 9 if on else xr - 31, cy, 8,
         GREEN_DEEP if on else PAPER, GREEN_DEEP if on else BTN_EDGE, 1)


def dialog(draw, ox, oy, y, w, title, lines, buttons, tone='normal'):
    """居中弹层。buttons: [(文案, 主?)]。返回底缘 y。"""
    h = 46 + 15 * len(lines) + (44 if buttons else 14)
    x = ox + (PW - w) / 2
    edge = ALERT if tone == 'alert' else PAPER_EDGE
    rr(draw, (x, y, x + w, y + h), 12, PAPER, edge, 1)
    text(draw, (x + w / 2, y + 24), title, 13,
         ALERT if tone == 'alert' else INK, bold=True, anchor='mm')
    for i, ln in enumerate(lines):
        text(draw, (x + w / 2, y + 46 + i * 15), ln, 10, INK, anchor='mm')
    if not buttons:
        return y + h
    bw = (w - 24 - 10 * (len(buttons) - 1)) / len(buttons)
    for i, (lab, main) in enumerate(buttons):
        bx = x + 12 + i * (bw + 10)
        rr(draw, (bx, y + h - 36, bx + bw, y + h - 10), 8,
           GREEN_TINT if main else SCREEN, GREEN_DEEP if main else BTN_EDGE, 1)
        text(draw, (bx + bw / 2, y + h - 23), lab, 10,
             GREEN_DEEP if main else INK, bold=main, anchor='mm')
    return y + h


# --- 棋盘场景与页面骨架 ---
def scene(draw, ox, oy, pieces=(), lower_blocked=False, ghost=None,
          mark=None, move_arrow=None, cage=False):
    """在棋盘区画底板、目标带、构件与预览。ghost=(名字,pos,ok)。"""
    if PW == 320:
        iso = Iso(ox + 160, oy + 223)
    elif PW == 390:
        iso = Iso(ox + 195, oy + 308, cw=80, ch=40)
    else:
        iso = Iso(ox + 215, oy + 337, cw=88, ch=44)
    board(draw, iso, lower_blocked=lower_blocked)
    for name, pos, vox in sorted(pieces, key=lambda p: p[1][0] + p[1][1]):
        piece(draw, iso, name, pos, voxels=vox)
    band(draw, iso, [(0, 1), (1, 1), (2, 1)], 1, GREEN, solid=True)
    if cage:  # 空局显示上层目标体积的虚线笼
        top_sq = [iso.p(0, 0, 2), iso.p(3, 0, 2), iso.p(3, 3, 2),
                  iso.p(0, 3, 2)]
        bot_sq = [iso.p(0, 0, 1), iso.p(3, 0, 1), iso.p(3, 3, 1),
                  iso.p(0, 3, 1)]
        dash_poly(draw, bot_sq, GREEN_DEEP, 1, 5, 4)
        for cx2, cy2 in ((0, 0), (3, 0), (3, 3), (0, 3)):
            a, b = iso.p(cx2, cy2, 1), iso.p(cx2, cy2, 2)
            dash_poly(draw, [a, b], GREEN_DEEP, 1, 5, 4)
        dash_poly(draw, top_sq, GREEN_DEEP, 2, 6, 4)
    if ghost:
        name, pos, ok = ghost[0], ghost[1], ghost[2]
        gvox = ghost[3] if len(ghost) > 3 else None
        frames_only = len(ghost) > 4 and ghost[4]
        vox = gvox if gvox is not None else PIECES[name]['voxels']
        if not frames_only:
            piece(draw, iso, name, pos, voxels=vox, alpha=110)
        cells = sorted({(x + pos[0], y + pos[1], z + pos[2])
                        for x, y, z in vox})
        col = GREEN_DEEP if ok else ALERT
        for x, y, z in cells:
            top = [iso.p(x, y, z + 1), iso.p(x + 1, y, z + 1),
                   iso.p(x + 1, y + 1, z + 1), iso.p(x, y + 1, z + 1)]
            dash_poly(draw, top, col, 2, 4, 3)
        cx = sum(p[0] for p in top) / 4
        cy = sum(p[1] for p in top) / 4 - 14
        if ok:
            line(draw, (cx - 7, cy), (cx - 1.5, cy + 5), col, 3)
            line(draw, (cx - 1.5, cy + 5), (cx + 8, cy - 6), col, 3)
        else:
            line(draw, (cx - 6, cy - 6), (cx + 6, cy + 6), col, 3)
            line(draw, (cx - 6, cy + 6), (cx + 6, cy - 6), col, 3)
    if move_arrow:
        (ax, ay, az), (bx2, by2, bz2) = move_arrow
        a = iso.p(ax + 0.5, ay + 0.5, az + 1)
        b = iso.p(bx2 + 0.5, by2 + 0.5, bz2 + 1)
        line(draw, (a[0], a[1] - 10), (b[0], b[1] - 10), GREEN_DEEP, 3)
        draw.polygon([((b[0]) * S, (b[1] - 4) * S),
                      ((b[0] - 6) * S, (b[1] - 14) * S),
                      ((b[0] + 6) * S, (b[1] - 14) * S)], fill=GREEN_DEEP)
    return iso


def sheet(path, no, title, subtitle, panels, footer):
    """panels: [(编号标题, 绘制函数(draw,img,ox,oy), 说明行列表, (宽,高))]"""
    ml, gap = 28, 28
    xs, x = [], ml
    maxh = 0
    for p in panels:
        xs.append(x)
        x += p[3][0] + gap
        maxh = max(maxh, p[3][1])
    w = x - gap + ml
    cap_h = max(len(p[2]) for p in panels) * 16 + 12
    h = 128 + 30 + maxh + cap_h + 56
    img = Image.new('RGBA', (int(w * S), int(h * S)), PAGE + (255,))
    draw = ImageDraw.Draw(img, 'RGBA')
    text(draw, (ml, 24), f'星际拼客 / 陨石立交 / 低保真 {no}', 11, MUTED)
    text(draw, (ml, 56), title, 26, INK, bold=True)
    text(draw, (ml, 92), subtitle, 12, MUTED)
    line(draw, (ml, 116), (w - ml, 116), PAPER_EDGE)
    for i, (ptitle, fn, caption, size) in enumerate(panels):
        ox = xs[i]
        oy = 128 + 30
        text(draw, (ox, 128 + 6), f'{i + 1:02d}  {ptitle}', 13,
             GREEN_DEEP, bold=True)
        set_phone(*size)
        fn(draw, img, ox, oy)
        for j, ln in enumerate(caption):
            text(draw, (ox, oy + size[1] + 14 + j * 16), ln, 10, MUTED)
    set_phone(320, 568)
    line(draw, (ml, h - 34), (w - ml, h - 34), PAPER_EDGE)
    text(draw, (ml, h - 24), footer, 10, MUTED)
    img.convert('RGB').save(path, 'PNG')
    print('写出', path)


# --- 各专项分镜 ---
# B04 局面：试跑未通过态 A(1,1,0) C(0,0,0)；通过态 A(1,0,0) B(0,1,0) C(0,0,0)。
B04_FAIL = [('A', (1, 1, 0), None), ('C', (0, 0, 0), None)]
B04_DONE = [('A', (1, 0, 0), None), ('B', (0, 1, 0), None), ('C', (0, 0, 0), None)]


def f_trial_running(draw, img, ox, oy):
    """试跑演示动画：上层有车过桥（西→东）、下层有光流过空路（北→南）。"""
    phone(draw, img, ox, oy, {'count': '3 / 3'})
    iso = scene(draw, ox, oy, B04_DONE)
    controls(draw, ox, oy, 0, disabled=True)
    # 上层检验：绿点行至桥中，身后拖虚线尾迹
    a = iso.p(0.2, 1.5, 2)
    b = iso.p(1.3, 1.5, 2)
    dash_poly(draw, [a, b], GREEN_DEEP, 2, 6, 4)
    circ(draw, b[0], b[1], 6, GREEN_TINT, GREEN_DEEP, 2)
    # 下层检验：蓝点流过空路中段
    c = iso.p(1.5, 0.2, 0)
    d = iso.p(1.5, 1.3, 0)
    dash_poly(draw, [c, d], BLUE, 2, 6, 4)
    circ(draw, d[0], d[1], 6, (219, 233, 244), BLUE, 2)
    tag(draw, ox, oy + 374, ['试跑中 · 两路检验中'])
    tray(draw, ox, oy + 422, SLOTS0, label='待装构件 · 0件', h=82,
         empty_note='构件已全部上台')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568, main='试跑中…',
              disabled_tools=('撤销', '提示'))


def sparkle(draw, x, y, r, color):
    k = 0.38
    pts = [(x, y - r), (x + r * k, y - r * k), (x + r, y),
           (x + r * k, y + r * k), (x, y + r), (x - r * k, y + r * k),
           (x - r, y), (x - r * k, y - r * k)]
    draw.polygon([(px * S, py * S) for px, py in pts], fill=color)


def f_receipt(draw, img, ox, oy):
    phone(draw, img, ox, oy, {'count': '3 / 3'})
    iso = scene(draw, ox, oy, B04_DONE)
    # 双路终点点亮（动效终态的静帧暗示）
    ex, ey = iso.p(2.8, 1.5, 2)
    sparkle(draw, ex, ey - 6, 7, GREEN_DEEP)
    sx, sy = iso.p(1.5, 2.8, 0)
    sparkle(draw, sx, sy - 6, 7, BLUE)
    controls(draw, ox, oy, oy + 332, disabled=True)
    tray(draw, ox, oy + 422, [('A', None, '已装'), ('B', None, '已装'),
                              ('C', None, '已装')], label='待装构件 · 0件', empty_note='构件已全部上台')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568, main='返回航线', main_tone='ok',
              disabled_tools=('撤销', '提示'))
    dim_layer(img, ox, oy, alpha=60)
    dialog(draw, ox, oy, oy + 190, 240, '立交已通行',
           ['上层实桥 · 通', '下层空路 · 通', '构件 3/3 · 齐'], [])


def f_menu(draw, img, ox, oy):
    """packing 式单层菜单：设置开关同纸，玩法说明／重玩本关同列，主按钮继续游戏。"""
    phone(draw, img, ox, oy, {'count': '2 / 3'})
    scene(draw, ox, oy, B04_FAIL)
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['还差 B · 可调整已装构件'])
    tray(draw, ox, oy + 422, SLOTS_B, label='待装构件 · 1件', h=82, select='B')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568, disabled_tools=('撤销',))
    dim_layer(img, ox, oy)
    x, w, y = ox + 40, 240, oy + 118
    rr(draw, (x, y, x + w, y + 268), 12, PAPER, PAPER_EDGE, 1)
    text(draw, (x + w / 2, y + 22), '菜单', 13, INK, bold=True, anchor='mm')
    for i, (lab, on) in enumerate((('音乐', True), ('音效', True),
                                   ('减少动态效果', False))):
        ry = y + 40 + i * 44
        if i:
            line(draw, (x + 14, ry), (x + w - 14, ry), (228, 218, 196))
        text(draw, (x + 16, ry + 22), lab, 11, INK, anchor='lm')
        toggle(draw, x + w - 16, ry + 22, on)
    dy = y + 40 + 3 * 44 + 6
    line(draw, (x + 14, dy), (x + w - 14, dy), (228, 218, 196))
    for i, lab in enumerate(('玩法说明', '重玩本关')):
        bx = x + 12 + i * ((w - 24) / 2 + 4)
        bw2 = (w - 24) / 2 - 4
        rr(draw, (bx, dy + 8, bx + bw2, dy + 38), 8, SCREEN, BTN_EDGE, 1)
        text(draw, (bx + bw2 / 2, dy + 23), lab, 10, INK, anchor='mm')
    rr(draw, (x + 12, y + 224, x + w - 12, y + 258), 9,
       GREEN_TINT, GREEN_DEEP, 1)
    text(draw, (x + w / 2, y + 241), '继续游戏', 12, GREEN_DEEP, bold=True,
         anchor='mm')


def f_replay_done(draw, img, ox, oy):
    """重玩直接生效并入撤销历史：棋盘回初态，纸签提示可回上局。"""
    phone(draw, img, ox, oy, {'count': '0 / 3'})
    scene(draw, ox, oy, (), cage=True)
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['已重开 · 撤销可回上局'])
    tray(draw, ox, oy + 422, SLOTS3, label='待装构件 · 3件', h=82)
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568)  # 撤销亮起


def guide_source(step):
    """生成说明弹窗使用的同源界面画面，再裁取该步骤的关键区域。"""
    im = Image.new('RGBA', (PW * S, PH * S), PAGE + (255,))
    d = ImageDraw.Draw(im, 'RGBA')
    if step == 1:
        phone(d, im, 0, 0, {'count': '0 / 3'})
        scene(d, 0, 0, (), cage=True)
        tag(d, 0, 374, ['先看上层桥头', '再看下层入口'])
        tray(d, 0, 422, SLOTS3, label='待装构件 · 3件', h=82)
        bottombar(d, 0, 510, bleed_to=568, disabled_tools=('撤销',))
    elif step == 2:
        phone(d, im, 0, 0, {'count': '2 / 3'})
        scene(d, 0, 0, [B04_DONE[0], B04_DONE[2]],
              ghost=('B', (0, 1, 0), True))
        tag(d, 0, 374, ['拖入构件 · 轻点转向'])
        tray(d, 0, 422, SLOTS_B, label='待装构件 · 1件', h=82,
             select='B')
        bottombar(d, 0, 510, bleed_to=568)
    else:
        phone(d, im, 0, 0, {'count': '3 / 3'})
        scene(d, 0, 0, B04_DONE)
        tag(d, 0, 374, ['构件已就位 · 点击试跑'])
        tray(d, 0, 422, SLOTS0, label='待装构件 · 0件', h=82,
             empty_note='构件已全部上台')
        bottombar(d, 0, 510, bleed_to=568)
    controls(d, 0, 0, 0)
    if step == 1:
        crops, width = [(12, 100, 308, 368)], 256
    elif step == 2:
        crops, width = [(12, 164, 308, 368), (12, 414, 308, 504)], 240
    else:
        crops, width = [(12, 164, 308, 368), (12, 374, 308, 416),
                        (12, 510, 308, 568)], 232
    parts = []
    for box in crops:
        part = im.crop(tuple(int(v * S) for v in box))
        ph = round(part.height * width * S / part.width)
        parts.append(part.resize((width * S, ph), Image.Resampling.LANCZOS))
    gap = 8 * S if len(parts) > 1 else 0
    total_h = sum(p.height for p in parts) + gap * (len(parts) - 1)
    shot = Image.new('RGBA', (256 * S, 270 * S), SCREEN + (255,))
    y = (shot.height - total_h) // 2
    for part in parts:
        shot.alpha_composite(part, ((shot.width - part.width) // 2, y))
        y += part.height + gap
    return shot


def guide_popup(draw, img, ox, oy, step, title, caption):
    """独立说明弹窗：菜单已关闭，后台压暗，一屏一步，左右滑动。"""
    phone(draw, img, ox, oy, {'count': '2 / 3'})
    scene(draw, ox, oy, B04_FAIL)
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['还差 B · 可调整已装构件'])
    tray(draw, ox, oy + 422, SLOTS_B, label='待装构件 · 1件', h=82,
         select='B')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568,
              disabled_tools=('撤销',))
    dim_layer(img, ox, oy)
    x, y, w = ox + 16, oy + 40, 288
    rr(draw, (x, y, x + w, y + 484), 14, PAPER, PAPER_EDGE, 1)
    text(draw, (x + w / 2, y + 22), '玩法说明', 13, INK, bold=True,
         anchor='mm')
    line(draw, (x + w - 32, y + 17), (x + w - 22, y + 27), MUTED, 2)
    line(draw, (x + w - 22, y + 17), (x + w - 32, y + 27), MUTED, 2)
    text(draw, (x + w / 2, y + 48), f'第 {step} 步 · {title}', 12,
         GREEN_DEEP, bold=True, anchor='mm')
    sx, sy = x + 16, y + 64
    img.alpha_composite(guide_source(step), (int(sx * S), int(sy * S)))
    rr(draw, (sx, sy, sx + 256, sy + 270), 8, None, TRAY_EDGE, 1)
    text(draw, (x + w / 2, y + 350), caption, 11, INK, anchor='mm')
    text(draw, (x + 18, y + 378), '滑动切换', 8, MUTED, anchor='lm')
    for i in range(3):
        circ(draw, x + w / 2 + (i - 1) * 16, y + 378,
             4 if i == step - 1 else 3,
             GREEN_DEEP if i == step - 1 else PAPER_EDGE)
    text(draw, (x + w - 18, y + 378), f'{step} / 3', 9, MUTED,
         anchor='rm')
    rr(draw, (x + 16, y + 410, x + w - 16, y + 454), 9,
       GREEN_TINT, GREEN_DEEP, 1)
    text(draw, (x + w / 2, y + 432), '继续游戏', 12, GREEN_DEEP,
         bold=True, anchor='mm')


def f_guide_look(draw, img, ox, oy):
    guide_popup(draw, img, ox, oy, 1, '看清两条路', '上层连通，下层留空')


def f_guide_place(draw, img, ox, oy):
    guide_popup(draw, img, ox, oy, 2, '把构件装上台', '拖入构件，轻点转向')


def f_guide_trial(draw, img, ox, oy):
    guide_popup(draw, img, ox, oy, 3, '全部就位后试跑', '构件齐全后点试跑')


# B01：预置 A 在 (0,1,0)，B 待装；见证 B→(2,1,0)，反例 B→(1,0,0) 堵下路。
B01_A = ('A', (0, 1, 0), B01['A'])


def f_onb_look(draw, img, ox, oy):
    phone(draw, img, ox, oy, {'count': '1 / 2'})
    scene(draw, ox, oy, [B01_A])
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['先看上层桥头', '再看下层入口'])
    tray(draw, ox, oy + 422, [('A', None, '已装'), ('B', B01['B'], ''),
                              ('', None, '')], label='待装构件 · 1件', h=82)
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568, disabled_tools=('撤销',))


def f_onb_place(draw, img, ox, oy):
    phone(draw, img, ox, oy, {'count': '1 / 2'})
    scene(draw, ox, oy, [B01_A], ghost=('B', (2, 1, 0), True, B01['B']))
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['松手放下 · 再点试跑'], tone='ok')
    tray(draw, ox, oy + 422, [('A', None, '已装'), ('B', B01['B'], '拖动中'),
                              ('', None, '')], label='待装构件 · 1件', h=82)
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568, disabled_tools=('撤销',))


def f_onb_straighten(draw, img, ox, oy):
    """托盘内点选 B（已被转躺），下方出现「转正」，一步回初始朝向。"""
    phone(draw, img, ox, oy, {'count': '1 / 2'})
    scene(draw, ox, oy, [B01_A])
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['转乱了 · 点转正回初始朝向'])
    tray(draw, ox, oy + 422, [('A', None, '已装'),
                              ('B', [(0, 0, 0), (1, 0, 0)], ''),
                              ('', None, '')], label='待装构件 · 1件',
         select='B')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568, disabled_tools=('撤销',))


def f_onb_block(draw, img, ox, oy):
    phone(draw, img, ox, oy, {'count': '2 / 2'})
    scene(draw, ox, oy, [B01_A, ('B', (1, 0, 0), B01['B'])],
          lower_blocked=True)
    controls(draw, ox, oy, oy + 332, observe='下层')
    tag(draw, ox, oy + 374, ['下层入口被挡', '切下层看看 · 再移回或撤销'],
        tone='alert')
    tray(draw, ox, oy + 422, [('A', None, '已装'), ('B', None, '已装'),
                              ('', None, '')], label='待装构件 · 0件', empty_note='构件已全部上台')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568)


def f_hint_observe(draw, img, ox, oy):
    phone(draw, img, ox, oy, {'count': '2 / 3'})
    scene(draw, ox, oy, B04_FAIL)
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['看第三件的完整轮廓', '不只看桥是否铺满'])
    y = tray(draw, ox, oy + 422, [('A', None, '已装'),
                                  ('B', PIECES['B']['voxels'], ''),
                                  ('C', None, '已装')], label='待装构件 · 1件')
    cx = ox + PW / 2
    rr(draw, (cx - 44, oy + 428, cx + 44, y - 20), 8,
       None, GREEN_DEEP, 2)
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568)


def f_hint_relation(draw, img, ox, oy):
    phone(draw, img, ox, oy, {'count': '2 / 3'})
    scene(draw, ox, oy, B04_FAIL)
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['桥通 · 空路通 · 构件齐', '三者同时成立才算完成'])
    tray(draw, ox, oy + 422, [('A', None, '已装'),
                              ('B', PIECES['B']['voxels'], ''),
                              ('C', None, '已装')], label='待装构件 · 1件')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568)


def f_hint_action(draw, img, ox, oy):
    phone(draw, img, ox, oy, {'count': '2 / 3'})
    scene(draw, ox, oy, B04_FAIL, ghost=('A', (1, 0, 0), True, None, True),
          move_arrow=((1, 1, 0), (1, 0, 0)))
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['把 A 向北挪一格', '辅助已记录 · 不抹掉'],
        tone='ok')
    tray(draw, ox, oy + 422, [('A', None, '已装'),
                              ('B', PIECES['B']['voxels'], ''),
                              ('C', None, '已装')], label='待装构件 · 1件')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568)


def hint_offer(draw, img, ox, oy, lines, button, recovered=False):
    """在固定反馈纸签内提供具体一步的解锁动作，不另加确认弹窗。"""
    phone(draw, img, ox, oy, {'count': '2 / 3'})
    scene(draw, ox, oy, B04_FAIL)
    controls(draw, ox, oy, oy + 320)
    tray(draw, ox, oy + 422, SLOTS_B, label='待装构件 · 1件', h=82)
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568)
    edge = GREEN_DEEP if recovered else PAPER_EDGE
    rr(draw, (ox + 12, oy + 374, ox + PW - 12, oy + 416), 8,
       PAPER, edge, 1)
    for i, ln in enumerate(lines):
        text(draw, (ox + 108, oy + 388 + i * 14), ln, 9, INK, anchor='mm')
    rr(draw, (ox + 202, oy + 379, ox + 298, oy + 411), 8,
       GREEN_TINT, GREEN_DEEP, 1)
    text(draw, (ox + 250, oy + 395), button, 10, GREEN_DEEP,
         bold=True, anchor='mm')


def f_hint_free(draw, img, ox, oy):
    hint_offer(draw, img, ox, oy,
               ['具体一步已备好', '本关首次免费'], '免费查看')


def f_hint_share(draw, img, ox, oy):
    hint_offer(draw, img, ox, oy,
               ['第 2 次具体一步', '分享后展示'], '分享解锁')


def f_hint_ad(draw, img, ox, oy):
    hint_offer(draw, img, ox, oy,
               ['第 3 次起 · 激励广告', '看完后展示'], '广告解锁')


def f_hint_recover(draw, img, ox, oy):
    hint_offer(draw, img, ox, oy,
               ['上次奖励已保留', '无需再次解锁'], '继续查看', recovered=True)


SLOTS3 = [('A', PIECES['A']['voxels'], ''), ('B', PIECES['B']['voxels'], ''),
          ('C', PIECES['C']['voxels'], '')]
SLOTS0 = [('A', None, '已装'), ('B', None, '已装'), ('C', None, '已装')]
SLOTS_B = [('A', None, '已装'), ('B', PIECES['B']['voxels'], ''),
           ('C', None, '已装')]


def f_master(w, h):
    def fn(draw, img, ox, oy):
        phone(draw, img, ox, oy, {'count': '0 / 3'})
        scene(draw, ox, oy, (), cage=True)
        if w == 320:
            controls(draw, ox, oy, oy + 320)
            tag(draw, ox, oy + 374, ['拖入构件 · 轻点转向'])
            tray(draw, ox, oy + 422, SLOTS3, label='待装构件 · 3件', h=82)
            bottombar(draw, ox, oy + 510, bleed_to=oy + 568, disabled_tools=('撤销',))
        else:
            by1 = oy + (118 if w == 390 else 122) + (417 if w == 390 else 467)
            ty = by1 + (23 if w == 390 else 29)
            controls(draw, ox, oy, 0)
            tag(draw, ox, ty, ['拖入构件 · 轻点转向', '双指翻转 · 拖空白转视角'])
            th = 121 if w == 390 else 134
            tray(draw, ox, ty + (65 if w == 390 else 71), SLOTS3,
                 label='待装构件 · 3件', h=th)
            bar_y = oy + h - (20 if w == 390 else 24) - 56
            bottombar(draw, ox, bar_y, disabled_tools=('撤销',),
                      bleed_to=oy + h)
    return fn


def f_trial_fail(draw, img, ox, oy):
    phone(draw, img, ox, oy, {'count': '2 / 3'})
    scene(draw, ox, oy, B04_FAIL)
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['上层通 · 下层通 · 构件未齐',
                             '还差 B · 可调整已装构件'])
    tray(draw, ox, oy + 422, SLOTS_B, label='待装构件 · 1件', h=82, select='B')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568)


def f_trial_ready(draw, img, ox, oy):
    phone(draw, img, ox, oy, {'count': '3 / 3'})
    scene(draw, ox, oy, B04_DONE)
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['构件已就位 · 点击试跑'], tone='ok')
    tray(draw, ox, oy + 422, SLOTS0, label='待装构件 · 0件', h=82,
             empty_note='构件已全部上台')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568)


def f_trial_saved(draw, img, ox, oy):
    phone(draw, img, ox, oy, {'count': '3 / 3'})
    scene(draw, ox, oy, B04_DONE)
    controls(draw, ox, oy, oy + 320)
    tag(draw, ox, oy + 374, ['上层通 · 下层通 · 构件齐', '立交已通行'],
        tone='ok')
    tray(draw, ox, oy + 422, SLOTS0, label='待装构件 · 0件', h=82,
             empty_note='构件已全部上台')
    bottombar(draw, ox, oy + 510, bleed_to=oy + 568, main='返回航线',
              main_tone='ok', disabled_tools=('撤销', '提示'))


def build_all(out):
    os.makedirs(out, exist_ok=True)
    def p(*parts):
        path = os.path.join(out, *parts)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        return path

    sheet(p('board-states', 'board-master-lowfi.png'), '01',
          '局内母版 · 三尺寸', 'B04 三件初会 / 一期候选题 / 整体观察 · 下层落层 · 已安装 0/3',
          [('320 × 568', f_master(320, 568),
            ['观察置顶居中，落层同行在台底居中。',
             '槽位保留，底板单行，试跑在右。'], (320, 568)),
           ('390 × 844', f_master(390, 844),
            ['同一布局在更宽画幅展开。',
             '上层箭头向东，下层空路由北向南。'], (390, 844)),
           ('430 × 932', f_master(430, 932),
            ['增加工作台和托盘余量，保持体素比例。',
             '无历史时撤销禁用，试跑仍可检查初局。'], (430, 932))],
          '静态目标稿 · 胶囊仅标安全区 · 题面与构件取自 B04 rev.1 · 微信真机与真人体验待验')

    sheet(p('trial-flow', 'trial-flow-lowfi.png'), '02',
          '试跑 · 两路已通，还差一件', 'B04 三件初会 / 320 × 568 / 同一题面的失败、重排与成果交接',
          [('试跑未通过', f_trial_fail,
            ['A、C 已就位。两路均通，B 无处可放。',
             '保留盘面。将 A 向北挪一格，再装 B。'], (320, 568)),
           ('已安装 3/3', f_trial_ready,
            ['三件到齐，旧试跑结果清除。',
             '玩家主动再次点击「试跑」。'], (320, 568)),
           ('通过即完成', f_trial_saved,
            ['短回执说明三项均通过，动效节拍见稿 03。',
             '完成后可返回航线。'], (320, 568))],
          '静态分镜 · 保存中及写入失败另见稿 03 · 成功收束画面为目标设计')

    sheet(p('completion', 'completion-lowfi.png'), '03',
          '成果交接 · 保存与回执', 'B04 三件初会 / 320 × 568 / 通过即完成，自动保存',
          [('试跑中（演示动画）', f_trial_running,
            ['上层过桥、下层过路同时检验。', '轻动效偏好下直接出结果。'], (320, 568)),
           ('通过即完成', f_receipt,
            ['动效为主：双路点亮、回执浮入。', '静帧只示意终态，节拍见文档。'], (320, 568))],
          '静态目标稿 · 保存中与轻动效过程待验 · 题面取自 B04 rev.1')

    sheet(p('session-menu', 'session-menu-lowfi.png'), '04',
          '菜单与重玩', 'B04 三件初会 / 320 × 568 / 菜单单层与免确认重玩',
          [('菜单与设置', f_menu,
            ['设置开关整行触区，即时生效。', '重玩收进菜单，底栏留撤销与提示。'], (320, 568)),
           ('重玩可撤销', f_replay_done,
            ['点重玩直接重开，入撤销历史。', '纸签提示，可撤销回上局。'], (320, 568))],
          '静态目标稿 · 中断清理与恢复时延待验 · 题面取自 B04 rev.1')

    sheet(p('session-menu', 'gameplay-guide-lowfi.png'), '04A',
          '玩法说明 · 三步滑动', 'B04 三件初会 / 320 × 568 / 独立弹窗与关键区域截图',
          [('看清两条路', f_guide_look,
            ['先关闭菜单，再开独立说明。', '截图聚焦双层工作台。'], (320, 568)),
           ('把构件装上台', f_guide_place,
            ['左右滑动切换，页点同步。', '截图聚焦拖入、转向与托盘。'], (320, 568)),
           ('全部就位后试跑', f_guide_trial,
            ['继续游戏或 × 直接回原局。', '打开与收起均不改盘、不记辅助。'], (320, 568))],
          '静态目标稿 · 截图由同源界面画面裁切 · 实装可替换为真实截图 · 题面取自 B04 rev.1')

    sheet(p('onboarding', 'onboarding-lowfi.png'), '05',
          '首教 · B01 先读层', 'B01 双层第一眼 / 320 × 568 / 逐条教学与恢复',
          [('先看两路', f_onb_look,
            ['预置 A 可移动并计入全件。', '教学逐条，可从菜单回看。'], (320, 568)),
           ('拖入与转向', f_onb_place,
            ['拖动幽影不计入已安装。', '合法落点才提交。'], (320, 568)),
           ('转向与转正', f_onb_straighten,
            ['托盘内点选构件出现「转正」。', '一步回到初始朝向。'], (320, 568)),
           ('堵住下层', f_onb_block,
            ['反例：B 占下层入口。', '引导切层，再移回或撤销。'], (320, 568))],
          '静态目标稿 · 教学为可收起说明 · 题面取自 B01 rev.1')

    sheet(p('hint-drawer', 'hint-drawer-lowfi.png'), '06',
          '提示 · 三层递进', 'B04 试跑未通过局面 / 320 × 568 / 玩家逐层请求',
          [('观察对象', f_hint_observe,
            ['只帮读盘，不改局面。'], (320, 568)),
           ('解释关系', f_hint_relation,
            ['说明三项条件的关系。', '不点名具体动作。'], (320, 568)),
           ('具体一步', f_hint_action,
            ['经验证的一步，玩家亲手执行。', '改盘后旧指向失效。'], (320, 568))],
          '静态目标稿 · 具体一步仅适用初局见证 · 题面取自 B04 rev.1')

    sheet(p('hint-drawer', 'hint-monetization-lowfi.png'), '06A',
          '提示商业化 · 阶梯与补发', 'B04 同一局面 / 320 × 568 / 每关首次免费、第二次分享、后续激励广告',
          [('首次免费', f_hint_free,
            ['前两层的观察与关系始终免费。', '实际展示第一步后，本关计为 1 次。'], (320, 568)),
           ('第二次分享', f_hint_share,
            ['第二次先分享无答案题卡。', '确认完成后展示，未完成不计次。'], (320, 568)),
           ('后续激励广告', f_hint_ad,
            ['第三次起，玩家主动看激励广告。', '取消或失败，不计次、可重试。'], (320, 568)),
           ('中断补发', f_hint_recover,
            ['奖励后未展示就中断，保留权益。', '下次直接补发，不重复分享或广告。'], (320, 568))],
          '静态目标稿 · 分享完成信号以宿主能力为准，无法确认时第二次提供广告替代 · 基础通关无广告或分享门槛')


def main():
    ap = argparse.ArgumentParser()
    here = os.path.dirname(os.path.abspath(__file__))
    default = os.path.normpath(os.path.join(
        here, '..', '..', '..', 'docs', 'game-design', 'gameplay',
        'bridge-workshop', 'planning'))
    ap.add_argument('--output', default=default,
                    help='输出根目录（默认写入策划目录，需先核对）')
    args = ap.parse_args()
    build_all(args.output)


if __name__ == '__main__':
    main()
