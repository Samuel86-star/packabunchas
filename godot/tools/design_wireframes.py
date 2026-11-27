"""Draw the approved Godot screen structure at 320×568 and 390×844.

This is a documentation template, independent of runtime images and player saves.
"""
import argparse
import tempfile

from functools import lru_cache
from math import cos, pi
from os import environ
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FONT = environ.get("PACKABUNCHAS_WIREFRAME_FONT", "/System/Library/Fonts/STHeiti Medium.ttc")
INK, EDGE, PAPER = "#273934", "#647670", "#faf8ee"
FIELD, ACTIVE, DISABLED = "#e4e9e3", "#d0dcd2", "#e1dfd4"
SIZES = [(320, 568), (390, 844)]
STATIONS = ["船舱拼装", "陨石立交", "星讯编织", "拼合星图", "星港编队"]


@lru_cache
def font(size):
    return ImageFont.truetype(str(FONT), size)


def label(draw, xy, text, size=14, anchor="mm"):
    draw.text(xy, text, fill=INK, font=font(size), anchor=anchor)


def box(draw, bounds, fill=PAPER, radius=6):
    draw.rounded_rectangle(bounds, radius=radius, fill=fill, outline=EDGE, width=1)


def action(draw, x, y, w, h, text, fill=ACTIVE):
    box(draw, (x, y, x+w, y+h), fill)
    label(draw, (x+w/2, y+h/2), text)


def canvas(w, h):
    image = Image.new("RGB", (w, h), FIELD)
    return image, ImageDraw.Draw(image)


def core(w, h):
    scale = min(w/720, h/1280)
    return scale, (h-1280*scale)*0.43


def loading(w, h, state):
    image, d = canvas(w, h)
    scale, top = core(w, h)
    box(d, (12, max(9, top+10), w-12, top+700*scale), ACTIVE, 34)
    label(d, (w/2, top+340*scale), "舷窗 · 大厅共用背景")
    label(d, (w/2, top+600*scale), "桥灯对位", 12)
    label(d, (w/2, top+782*scale), "◇  罗盘", 12)
    label(d, (w/2, top+864*scale), "星际拼客", 28)
    label(d, (w/2, top+965*scale), ["正在进入船坞", "船坞暂未载入", "正在重试"][state])
    if state == 0:
        bar_w = 434*scale
        box(d, ((w-bar_w)/2, top+1016*scale, (w+bar_w)/2, top+1072*scale), PAPER, 5)
        box(d, ((w-368*scale)/2, top+1032*scale, (w+368*scale)/2, top+1056*scale), FIELD, 4)
        d.line(((w-350*scale)/2, top+1044*scale, w/2+26, top+1044*scale), fill=EDGE, width=5)
    else:
        retry_w = 362*scale
        action(d, (w-retry_w)/2, top+996*scale, retry_w, 96*scale,
               "重新加载", ACTIVE if state == 1 else DISABLED)
        label(d, (w/2, top+1142*scale), "重试会保留游玩进度", 12)
    return image


def home(w, h):
    image, d = canvas(w, h)
    scale, top = core(w, h)
    d.arc((w*.04, top+5, w*.96, top+350*scale), 180, 360, fill=EDGE, width=2)
    action(d, 12, 8, 44, 44, "设置")
    for name, (x, y, width, height), (cx, cy) in zip(
        [STATIONS[i] for i in (2, 3, 1, 0, 4)],
        [(8,245,304,243),(434,197,278,291),(55,510,611,181),(8,740,414,395),(444,846,268,314)],
        [(201,348),(556,345),(351,570),(245,850),(606,952)],
    ):
        box(d, (x*scale, top+y*scale, (x+width)*scale, top+(y+height)*scale), ACTIVE)
        plaque_w = 112 if name == STATIONS[0] else 86
        action(d, cx*scale-plaque_w/2, top+cy*scale-13, plaque_w, 26, name+" ›", PAPER)
        if name == STATIONS[0]:
            label(d, (cx*scale, top+cy*scale+29), "推荐", 12)
    return image


def route(w, h, station):
    image, d = canvas(w, h)
    idx = STATIONS.index(station)
    box(d, (10, 89, w*.23, h-12), radius=4)
    box(d, (w*.75, 89, w-10, h-12), radius=4)
    props = [("工坊", "泊位"), ("左岸", "右岸"), ("接收", "译读"), ("星图", "观测"), ("站台", "道岔")]
    for x, text in zip((w*.13, w*.86), props[idx]):
        label(d, (x, h*.44), text, 12)
    d.rectangle((0, 0, w, 85), fill=ACTIVE)
    action(d, 16, 27, 44, 44, "返回")
    action(d, 66, 27, 44, 44, "设置")
    label(d, (w/2, 49), station, 15)
    pitch = w * [0.288, 0.31, 0.313, 0.287, 0.28][idx]
    points = []
    for i in range(8):
        lane = ([.425,.575][i%2] if idx == 0 else
                [.54,.47,.39,.62,.44,.53,.45,.53][i] if idx == 1 else
                (.53 if idx == 4 else .47) - (.104 if idx == 4 else .045)*cos(i*pi))
        y = h-64-pitch*i
        if idx == 1 and i > 1:
            y += pitch*(.4 if i == 3 else .18)
        if y > 92:
            points.append((lane*w,y))
    d.line(points, fill=EDGE, width=4 if idx in (0,4) else 2)
    for i,(x,y) in enumerate(points):
        r = 26
        d.ellipse((x-r,y-r,x+r,y+r), fill=ACTIVE if i == 0 else DISABLED, outline=EDGE, width=2)
        label(d, (x,y), str(i+1), 22)
        if i == 0:
            action(d, x-30, y+27, 60, 22, "出发")
        else:
            box(d, (x+16,y+15,x+31,y+30), PAPER, 3)
            label(d, (x+23,y+23), "锁", 10)
    return image


def preferences(w, h, mode):
    image, d = canvas(w, h)
    panel_w = 260 if mode == "局内菜单" else w-32
    s = panel_w/260
    card_h = (294 if mode == "设置" else 331)*s
    x, y = (w-panel_w)/2, (h-card_h)/2
    box(d, (x,y,x+panel_w,y+card_h), radius=14)
    action(d, x+55*s, y+13*s, 150*s, 32*s, "设置" if mode=="设置" else "菜单")
    for i, txt in enumerate(["音乐","音效","减少动态效果"]):
        cy = y+(85+52*i)*s
        label(d, (x+32*s, cy), txt, 15, "lm")
        label(d, (x+160*s, cy), "关闭" if i==2 else "开启", 13)
        box(d, (x+185*s,cy-9*s,x+235*s,cy+9*s), DISABLED if i==2 else ACTIVE)
    if mode == "选关菜单":
        action(d, x+45*s, y+219*s, 170*s, 44*s, "玩法说明", PAPER)
    elif mode == "局内菜单":
        action(d, x+19*s, y+219*s, 108*s, 44*s, "玩法说明", PAPER)
        action(d, x+133*s, y+219*s, 108*s, 44*s, "重玩本关", PAPER)
    bw = (108 if mode == "局内菜单" else 170)*s
    action(d, (w-bw)/2, y+(232 if mode == "设置" else 271)*s, bw, 44*s, "返回游戏")
    return image


def guide(w, h):
    image, d = canvas(w, h)
    compact = w == 320
    cw, ch = (286,471) if compact else (342,648)
    x, y = (w-cw)/2, (57 if compact else 87)
    box(d, (x,y,x+cw,y+ch), radius=14)
    action(d, w/2-75, y+13, 150, 32, "玩法说明")
    label(d, (w/2,y+(65 if compact else 78)), "第 1 步 · 图示标题")
    py, ph = (92,231) if compact else (110,328)
    box(d, (x+14,y+py,x+cw-14,y+py+ph), FIELD)
    label(d, (w/2,y+py+ph/2), "玩法步骤图示")
    label(d, (w/2,y+py+ph+(27 if compact else 39)), "本步操作")
    fy = y+ch-(93 if compact else 119)
    label(d, (x+19,fy), "左右滑动", 11, "lm")
    label(d, (w/2,fy), "● ○ ○", 12)
    label(d, (x+cw-19,fy), "1 / 3", 11, "rm")
    bw = 170*(w-32)/260
    action(d, (w-bw)/2, y+ch-(63 if compact else 72), bw, 44 if compact else 50, "返回游戏")
    return image


def sheet(path, panels, output):
    w, h = panels[0][1].size
    image = Image.new("RGB", (len(panels)*(w+18)+18,h+54), "#f0eee6")
    d = ImageDraw.Draw(image)
    for i,(title,panel) in enumerate(panels):
        x = 18+i*(w+18)
        label(d, (x,17), title, 15, "lm")
        image.paste(panel, (x,36))
        d.rectangle((x,36,x+w-1,36+h-1), outline=EDGE)
    destination = output / path
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, optimize=True)
    print(f"Wrote {destination}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Output root for generated wireframes")
    output = parser.parse_args().output or Path(tempfile.mkdtemp(prefix="godot-wireframes-"))
    for w,h in SIZES:
        sheet(f"loading/flow-{w}.png", [(name,loading(w,h,i)) for i,name in enumerate(["加载", "失败", "重试中"])], output)
        sheet(f"route/shared-selection-{w}.png", [(name,route(w,h,name)) for name in STATIONS], output)
        sheet(f"settings/settings-context-{w}.png",
              [(name,preferences(w,h,name)) for name in ["设置","选关菜单","局内菜单"]]+[("玩法说明",guide(w,h))], output)
        sheet(f"home/lobby-layout-{w}.png", [(f"{w} × {h}", home(w,h))], output)


if __name__ == "__main__":
    main()
