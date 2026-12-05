"""Render the proposed bridge tray controls at the two native layout sizes."""
import argparse
import json
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

from render import (S, INK, MUTED, PAGE, PAPER, PAPER_EDGE, SCREEN, Iso, dash_poly,
                    font, line, piece, rr, text)

ROOT = Path(__file__).resolve().parents[3]
OUTPUT = ROOT / 'docs/game-design/gameplay/bridge-workshop/planning/board-states/candidate-rotation-lowfi.png'
LEVELS = ROOT / 'godot/source/phase-one/bridge-levels.js'
ENAMEL, RECESS, RIM = '#315c59', '#294f4e', '#213f3d'
IVORY, GUIDE = '#fff1d3', '#9eaead'
CAPTION = '- 把构件拖到工作台上 -'


@dataclass(frozen=True)
class Layout:
    width: int
    height: int
    margin: int
    tray_top: int
    tray_bottom: int
    bar_top: int
    bar_bottom: int
    tool_top: int
    rotate_y: int
    diameter: int
    pitch: int
    body_y: int

    @property
    def compact(self):
        return self.width == 320

    @property
    def hit_top(self):
        return min(self.rotate_y - 22, self.tool_top - 8 - 44)


# Viewport coordinates throughout; only crop the phone when composing the sheet.
LAYOUTS = (Layout(320, 568, 12, 373, 479, 482, 534, 486, 459, 28, 68, 413),
           Layout(390, 844, 20, 600, 746, 756, 814, 761, 732, 32, 96, 673))


@dataclass(frozen=True)
class Frame:
    title: str
    note: str
    level: str
    selected: str = ''
    turns: str = ''
    split: bool = False
    lifted: bool = False


FRAMES = (
    Frame('常态未选中', 'B29 · 三件待装，纸面下方保留拖放提示。', 'B29'),
    Frame('点选与平面顺转', 'B02 · 轻点已选中件本体或点旋钮均可平转 90°，平转不弹出「转正」。',
          'B02', 'B', 'Z'),
    Frame('翻面回槽 · 中件 B', 'B29 · B 绕 X 翻 90° 回槽。「转正」向右展开，主格仍对准 B。',
          'B29', 'B', 'X', split=True),
    Frame('翻面回槽 · 左件 A', 'B29 · A 绕 X 连翻两次才离开平转态。「转正」在 A 右手边。',
          'B29', 'A', 'XX', split=True),
    Frame('翻面回槽 · 右件 C', 'B29 · C 绕 X 翻成立柱。「转正」向左展开，90° 留在 C 的中轴。',
          'B29', 'C', 'X', split=True),
    Frame('向上拖起', 'B29 · C 离槽跟手，胶囊收起、提示恢复。松手提交前仍计 3 件。',
          'B29', 'C', 'X', lifted=True),
)


def orient(cells):
    low = tuple(map(min, zip(*cells)))
    return tuple(sorted((x-low[0], y-low[1], z-low[2]) for x, y, z in cells))


def turn(cells, axis):
    # BridgeAttempt._turn uses the same right-handed quarter turns and normalization.
    if axis == 'X':
        return orient([(x, -z, y) for x, y, z in cells])
    if axis == 'Z':
        return orient([(-y, x, z) for x, y, z in cells])
    raise ValueError(axis)


def planar_states(cells):
    states = set()
    for _ in range(4):
        states.add(cells)
        cells = turn(cells, 'Z')
    return states


def projection(cells):
    points = [(x+i-y-j, (x+i+y+j)*.48-z-k)
              for x, y, z in cells for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    xs, ys = zip(*points)
    return min(xs), min(ys), max(xs), max(ys)


def body_sprite(name, cells, unit, selected):
    left, top, right, bottom = projection(cells)
    pad = 3
    w = round((right-left)*unit*S) + pad*2*S
    h = round((bottom-top)*unit*S) + pad*2*S
    sprite = Image.new('RGBA', (w, h))
    iso = Iso(pad-left*unit, pad-top*unit, 2*unit, .96*unit, unit)
    piece(ImageDraw.Draw(sprite), iso, name, (0, 0, 0), voxels=cells)
    if selected:
        edge = Image.new('RGBA', sprite.size, '#97652e')
        edge.putalpha(sprite.getchannel('A').filter(ImageFilter.MaxFilter(3)))
        edge.alpha_composite(sprite)
        sprite = edge
    return sprite.crop(sprite.getbbox())


def centered_ink(draw, x, y, copy, size, color=INK, bold=False):
    f = font(size, bold)
    # This font's degree sign has a wide right bearing. Centre visible pixels.
    mask, (dx, dy) = f.getmask2(copy)
    left, top, right, bottom = mask.getbbox()
    px = round(x*S-(left+right)/2)
    py = round(y*S-(top+bottom)/2)
    draw.text((px-dx, py-dy), copy, font=f, fill=color)
    return (px+left)/S, (py+top)/S, (px+right)/S, (py+bottom)/S


def hit_outline(draw, left, top, right, bottom):
    dash_poly(draw, [(left, top), (right, top), (right, bottom), (left, bottom)],
              GUIDE, dash=2, gap=3)


def rotate_mark(draw, x, y):
    r, cy = 5.5, y-4
    draw.arc(((x-r)*S, (cy-r)*S, (x+r)*S, (cy+r)*S),
             145, 359, fill=IVORY, width=round(1.5*S))
    draw.polygon([((x+v)*S, (cy+w)*S) for v, w in [(2,-1), (8,-2), (6,3)]], fill=IVORY)
    centered_ink(draw, x, y+6, '90°', 9, IVORY, bold=True)


def controls(draw, layout, x, split, leftward):
    top = layout.hit_top
    sign = -1 if leftward else 1
    seam = x + sign*22
    hits = [(x-22, x+22)]
    if split:
        hits.append(tuple(sorted((seam, seam + sign*48))))
    for (left, right), min_width in zip(hits, (44, 48)):
        assert right-left >= min_width and layout.margin <= left < right <= layout.width-layout.margin
        assert layout.tool_top - (top+44) >= 8
        # Only mark the lower edge here so guides never cross the neighbouring IDs.
        line(draw, (left, top+40), (left, top+44), GUIDE)
        line(draw, (right, top+40), (right, top+44), GUIDE)
        for tick in range(round(left), round(right), 5):
            line(draw, (tick, top+44), (min(tick+2, right), top+44), GUIDE)

    y, radius = layout.rotate_y, layout.diameter/2
    left, right = x-radius, x+radius
    if split:
        # Both halves have one silhouette. The seam is also the hit boundary.
        outer_end = seam + sign*(38 if layout.compact else 42)
        left, right = min(x-22, outer_end), max(x+22, outer_end)
    assert layout.margin <= left < right <= layout.width-layout.margin
    assert hits[0][0] <= x-radius and x+radius <= hits[0][1]
    assert top <= y-radius-3 and y+radius <= top+44
    rr(draw, (left, y-radius, right, y+radius), radius, ENAMEL)
    if split:
        # Only the outside end is rounded. Draw one perimeter for the entire pill.
        lo, hi = sorted((seam, outer_end))
        rr(draw, (lo, y-radius, hi, y+radius), radius, RECESS)
        inner, outer = sorted((seam, seam+sign*radius))
        draw.rectangle((inner*S, (y-radius)*S, outer*S, (y+radius)*S), fill=RECESS)
        line(draw, (seam, y-radius+3), (seam, y+radius-3), '#92a7a0')
        ink = centered_ink(draw, (lo+hi)/2, y, '转正', 11 if layout.compact else 13, IVORY)
        assert lo+3 <= ink[0] < ink[2] <= hi-3 and y-radius+2 < ink[1] < ink[3] < y+radius-2
    rr(draw, (left, y-radius, right, y+radius), radius, None, RIM)
    tip = [(x-3, y-radius+1), (x, y-radius-3), (x+3, y-radius+1)]
    draw.polygon([(u*S, v*S) for u,v in tip], fill=ENAMEL)
    line(draw, tip[0], tip[1], RIM)
    line(draw, tip[1], tip[2], RIM)
    rotate_mark(draw, x, y)


def toolbar(draw, layout, undo_enabled):
    l = layout
    rr(draw, (l.margin, l.bar_top, l.width-l.margin, l.bar_bottom), 8, '#e0d2b8', PAPER_EDGE)
    bar_mid = (l.bar_top+l.bar_bottom)/2
    start, pitch, width = (20, 96, 88) if l.compact else (28, 114, 106)
    for i, label in enumerate(('撤销', '提示', '试跑')):
        x = start + i*pitch
        hit_end = 533 if l.compact else 814
        assert l.bar_top <= l.tool_top <= bar_mid-20 < bar_mid+20 <= hit_end <= l.bar_bottom
        hit_outline(draw, x, l.tool_top, x+width, hit_end)
        rr(draw, (x, bar_mid-20, x+width, bar_mid+20), 7,
           '#f3e4c5' if i == 2 else SCREEN, PAPER_EDGE)
        centered_ink(draw, x+width/2, bar_mid, '▶ 试跑' if i == 2 else label,
                     12 if l.compact else 14, MUTED if i == 0 and not undo_enabled else INK)


def tray(layout, level, frame):
    l = layout
    image = Image.new('RGB', (l.width*S, l.height*S), PAGE)
    d = ImageDraw.Draw(image)
    cx = l.width/2
    rr(d, (l.margin, l.tray_top, l.width-l.margin, l.tray_bottom), 9, PAPER, PAPER_EDGE)
    pending = [name for name in level['pieces'] if name not in level['initial']['poses']]
    assert pending == (['B'] if frame.level == 'B02' else ['A', 'B', 'C'])
    assert not frame.selected or frame.selected in pending
    pw, ph = (112, 16) if l.compact else (138, 20)
    rr(d, (cx-pw/2, l.tray_top-ph/2, cx+pw/2, l.tray_top+ph/2), 4, SCREEN, PAPER_EDGE)
    plaque = centered_ink(d, cx, l.tray_top, f'待装构件 · {len(pending)} 件', 11 if l.compact else 13)
    assert cx-pw/2 < plaque[0] < plaque[2] < cx+pw/2 and l.tray_top-ph/2 < plaque[1] < plaque[3] < l.tray_top+ph/2

    show_controls = bool(frame.selected) and not frame.lifted
    caption_y = l.tray_bottom - (15 if l.compact else 20)
    if not show_controls:
        caption = centered_ink(d, cx, caption_y, CAPTION, 11 if l.compact else 12, MUTED)
        assert l.margin < caption[0] < caption[2] < l.width-l.margin and caption[3] < l.tray_bottom
    # Compact: move the full 44-high grab pad upward, stopping at the control band.
    grab_width, grab_height = (56, 44) if l.compact else (78, 65)
    grab_end = min(l.body_y+grab_height/2, l.hit_top)
    grab_start = grab_end-grab_height
    assert grab_start >= l.tray_top+ph/2 and grab_end <= l.hit_top
    for i, name in enumerate(pending):
        x = cx+(i-(len(pending)-1)/2)*l.pitch
        selected = name == frame.selected
        initial = orient(level['pieces'][name])
        assert level['initial']['turns'][name] == 0, 'Study fixtures use the original voxel orientation'
        cells = initial
        if selected:
            for axis in frame.turns:
                cells = turn(cells, axis)
        plane = planar_states(initial)
        if selected:
            split = cells not in plane
            assert (split and show_controls) == frame.split
            if frame.turns == 'Z':
                assert cells != initial and not split
            if frame.turns == 'XX':
                assert turn(initial, 'X') in plane and split
            if frame.lifted:
                assert split
            if show_controls:
                controls(d, l, x, split, x > cx)

        if l.compact:
            # Fit the current projection uniformly. Allow room for the selection outline.
            left, top, right, bottom = projection(cells)
            unit = min(34/(bottom-top), (grab_width-3)/(right-left))
        else:
            poses = plane | planar_states(turn(initial, 'X')) | planar_states(turn(turn(initial, 'X'), 'X'))
            bounds = [projection(pose) for pose in poses]
            max_w = max(r-left for left, t, r, b in bounds)
            max_h = max(b-t for left, t, r, b in bounds)
            height_budget = min(2*(grab_end-l.body_y)-2, 52)
            unit = min(20, (grab_width-3)/max_w, height_budget/max_h)
        sprite = body_sprite(name, cells, unit, selected and show_controls)
        sx, sy = x, l.body_y
        if selected and frame.lifted:
            sy -= 13 if l.compact else 52
        px, py = round(sx*S-sprite.width/2), round(sy*S-sprite.height/2)
        if l.compact:
            assert 34 <= sprite.height/S <= 36
            assert (l.tray_top+ph/2)*S < py < py+sprite.height < l.hit_top*S
        if not (selected and frame.lifted):
            assert (x-grab_width/2)*S <= px < px+sprite.width <= (x+grab_width/2)*S
            assert grab_start*S <= py < py+sprite.height <= grab_end*S
            assert abs((py+sprite.height/2)/S-l.body_y) <= .5/S
        image.paste(sprite, (px, py), sprite)
        # Held pieces hide their tray letter; it must never follow the drag shadow.
        if not (selected and (show_controls or frame.lifted)):
            label_y = (py+sprite.height)/S + (6 if l.compact else 7)
            ink = centered_ink(d, x, label_y, name, 11 if l.compact else 13, MUTED)
            limit = l.rotate_y-l.diameter/2 if show_controls else caption[1]
            assert (py+sprite.height)/S <= ink[1] < ink[3] < limit
    toolbar(d, l, undo_enabled=bool(frame.turns))
    return image.crop((0, (l.tray_top-ph//2-3)*S, l.width*S, (l.bar_bottom+3)*S))


def render(path):
    raw = LEVELS.read_text(encoding='utf-8').split('export const BRIDGE_LEVELS =', 1)[1]
    levels = {row['localId']: row for row in json.loads(raw.strip().removesuffix(';'))}
    header, row_h = 115, 282
    image = Image.new('RGB', (790*S, (header+row_h*len(FRAMES))*S), PAGE)
    d = ImageDraw.Draw(image)
    text(d, (22, 10), '陨石立交  /  待装构件旋转', 23, bold=True)
    text(d, (23, 44), '已签收低保真   ·   虚线标记旋钮触区下沿和底栏三键触区', 12, MUTED)
    for x, l in zip((20, 376), LAYOUTS):
        centered_ink(d, x+l.width/2, 79, f'{l.width} × {l.height}   ·   托盘 {l.tray_bottom-l.tray_top} px   ·   净空 {l.tool_top-l.hit_top-44} px',
                     13, ENAMEL, bold=True)
        centered_ink(d, x+l.width/2, 99,
                     f'旋钮触区 y={l.hit_top}–{l.hit_top+44}   /   底栏触区起于 y={l.tool_top}', 11, MUTED)
    for i, frame in enumerate(FRAMES):
        y = header+i*row_h
        line(d, (23, y), (766, y), PAPER_EDGE)
        text(d, (23, y+6), frame.title, 16, bold=True)
        text(d, (23, y+28), frame.note, 12, MUTED)
        for x, l in zip((20, 376), LAYOUTS):
            panel = tray(l, levels[frame.level], frame)
            image.paste(panel, (x*S, (y+row_h-6)*S-panel.height))
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)
    for l in LAYOUTS:
        print(f'{l.width}×{l.height}: body center y={l.body_y}, hit y={l.hit_top}..{l.hit_top+44}, '
              f'tool y={l.tool_top}, clearance={l.tool_top-l.hit_top-44} px')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    render(parser.parse_args().output)
