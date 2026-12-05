"""Draw Godot documentation wireframes at 320×568 and 390×844.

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


# Design fixtures only. Each station keeps its own verified progress.
HOME_RECOMMENDATION = "船舱拼装"
HOME_STATES = [
    ("首次抵港", {}),
    ("仅船舱在玩", {"船舱拼装": "续玩第 7 关"}),
    ("多个站点在玩", {"星讯编织": "续玩第 8 关", "拼合星图": "续玩第 7 关", "船舱拼装": "续玩第 7 关", "星港编队": "续玩第 7 关"}),
    ("船舱全通，其他站继续", {"星讯编织": "续玩第 8 关", "拼合星图": "续玩第 7 关", "船舱拼装": "已通关", "星港编队": "续玩第 7 关"}),
]
# Text centres on the signed 720 × 1280 dock. Convoy has a lower hanging sign.
HOME_ANCHORS = {"星讯编织": (201, 348), "拼合星图": (556, 345), "陨石立交": (351, 570),
                "船舱拼装": (245, 850), "星港编队": (606, 952)}
HOME_HIDDEN_STATIONS = {"陨石立交"}
COPPER, TAG, WALL, LINE = "#c5884c", "#344f49", "#e2e5db", "#aab7aa"


def centered(draw, bounds, text, size, color=INK):
    face = font(size)
    left, top, right, bottom = draw.textbbox((0, 0), text, font=face)
    x0, y0, x1, y1 = bounds
    draw.text(((x0 + x1 - left - right) / 2, (y0 + y1 - top - bottom) / 2),
              text, font=face, fill=color)


# Visible painted plate rims, rather than padded source-texture rectangles.
# Geometry uses the runtime 720 × 1280 coordinate system.
HOME_PLATES = {
    "星讯编织": (134, 330.5, 136, 34, 21),
    "拼合星图": (489, 328.5, 125, 34, 21),
    "陨石立交": (264, 551.5, 177, 34, 25),
    "船舱拼装": (162, 832, 172, 36, 30),
    "星港编队": (532, 937, 148, 34, 27),
}
HOME_PROGRESS_TOP = {"星讯编织": 298, "拼合星图": 301, "陨石立交": 512,
                     "船舱拼装": 789, "星港编队": 965}


def home_plate(draw, name, status, scale, top):
    def bounds(x, y, width, height):
        return (x*scale, top+y*scale, (x+width)*scale, top+(y+height)*scale)

    x, y, width, height, title_size = HOME_PLATES[name]
    main = bounds(x, y, width, height)
    recommended = name == HOME_RECOMMENDATION and status != "已通关"
    box(draw, main, "#f2d599" if recommended else "#fcf6e5", max(1, round(4*scale)))
    centered(draw, main, name + " ›", round(title_size*scale))
    if status:
        face = round(22*scale)
        tag_w = font(face).getlength(status) + 26*scale
        cx = HOME_ANCHORS[name][0]*scale
        sy = top + HOME_PROGRESS_TOP[name]*scale
        tag_h = 32*scale
        tag = (cx-tag_w/2, sy, cx+tag_w/2, sy+tag_h)
        for sx in (tag[0]+7*scale, tag[2]-7*scale):
            draw.line((sx, main[3] if name == "星港编队" else main[1],
                       sx, sy if name == "星港编队" else sy+tag_h), fill=EDGE)
        draw.rounded_rectangle(tag, radius=3*scale, fill=TAG, outline=EDGE)
        for sx in (tag[0]+5*scale, tag[2]-5*scale):
            cy = sy+tag_h/2
            draw.ellipse((sx-scale, cy-scale, sx+scale, cy+scale), fill="#d0ac71")
        centered(draw, tag, status, face, "#fff5d9")
    if recommended:
        l, t, r, b = bounds(334, 832, 61, 31)
        point = 7*scale
        draw.polygon([(l, (t+b)/2), (l+point, t), (r, t), (r, b), (l+point, b)],
                     fill=COPPER, outline="#79532e")
        centered(draw, (l+point, t, r, b), "推荐", round(22*scale), "#251a12")


def home(w, h, state):
    image = Image.new("RGB", (w, h), "#f2f1e8")
    d = ImageDraw.Draw(image)
    s, top = core(w, h)

    def points(coords):
        return [(round(x*s), round(top+y*s)) for x,y in coords]

    def shape(coords, fill=WALL):
        vertices = points(coords)
        d.polygon(vertices, fill=fill)
        d.line(vertices+[vertices[0]], fill=LINE, width=1)

    def line(coords):
        d.line(points(coords), fill=LINE, width=1)

    # Quiet silhouettes of the working dock; the interactive ink belongs to the signs.
    d.arc((-w*.10, top-70*s, w*1.10, top+650*s), 191, 350, fill=LINE, width=2)
    shape([(0,435),(137,464),(225,500),(280,540),(321,593),(293,663),(201,740),
           (280,828),(366,886),(377,933),(277,1052),(0,1101)], "#e4e7dd")
    shape([(720,420),(603,479),(508,537),(462,627),(528,675),(583,754),(539,830),
           (459,908),(450,999),(548,1076),(720,1095)], "#e4e7dd")
    shape([(21,459),(21,335),(157,256),(286,326),(286,454)])
    line([(10,340),(155,246),(301,327)])
    line([(77,452),(77,387),(120,387),(120,452)])
    shape([(452,454),(452,323),(660,316),(696,342),(696,454)])
    d.pieslice((*points([(486,215)])[0],*points([(657,393)])[0]),180,360,fill=WALL,outline=LINE)
    line([(568,218),(568,306)])
    shape([(59,529),(667,529),(667,626),(518,626),(481,602),(454,580),(420,570),
           (292,570),(257,579),(224,603),(204,626),(59,626)])
    line([(59,548),(667,548)])
    shape([(0,972),(0,814),(105,752),(304,768),(400,830),(400,972)])
    line([(0,821),(103,763),(303,778),(390,834)])
    shape([(450,1010),(450,944),(546,871),(705,889),(720,925),(720,1024)])
    line([(439,949),(545,861),(711,880)])
    line([(475,1030),(512,1050),(672,1071),(720,1071)])
    action(d, 12, (20 if w==320 else 59)+2, 44, 44, "设置")
    _, statuses = state
    for name in HOME_ANCHORS:
        if name in HOME_HIDDEN_STATIONS:
            continue
        home_plate(d, name, statuses.get(name), s, top)
    return image


def home_sheet(w, h, output):
    gap, margin = 16, 18
    paper = "#f8f6ee"
    width = 2*margin + 2*w + gap
    row_height = h + 48
    image = Image.new("RGB", (width, 52 + 2*row_height), paper)
    draw = ImageDraw.Draw(image)
    draw.text((margin, 10), "大厅站牌", font=font(22), fill=INK)
    draw.text((width-margin, 25), f"进度状态低保真   /   {w} × {h}", font=font(13), fill=EDGE, anchor="rm")
    for i, state in enumerate(HOME_STATES):
        row, column = divmod(i, 2)
        x = margin + column*(w+gap)
        top = 78 + row*row_height
        draw.text((x, top-20), state[0], font=font(17), fill=INK, anchor="lm")
        image.paste(home(w, h, state), (x, top))
        draw.rectangle((x,top,x+w-1,top+h-1), outline=LINE)
    destination = output / "home" / f"lobby-layout-{w}.png"
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, optimize=True)
    print(f"Wrote {destination}")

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
    panel_w = w-32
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
        home_sheet(w, h, output)


if __name__ == "__main__":
    main()
