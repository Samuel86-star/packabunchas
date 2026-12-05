"""Design-only candidate tray wireframes. No runtime assets or saves are written."""
import argparse
import json
import os
from functools import lru_cache
from math import cos, sin, pi
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'docs/game-design/gameplay/star-letter-weaving/planning/board-states'
FONT = os.environ.get('PACKABUNCHAS_WIREFRAME_FONT', '/System/Library/Fonts/STHeiti Medium.ttc')
INK, EDGE, PAPER, BACK, BROWN = '#493e31', '#a99273', '#fbf5e9', '#e9e5dc', '#78573e'
SCALE = 2

@lru_cache
def font(size):
    return ImageFont.truetype(FONT, round(size * SCALE))

def rect(d, bounds, fill=PAPER, radius=6):
    d.rounded_rectangle(tuple(round(n*SCALE) for n in bounds), radius=radius*SCALE,
                        fill=fill, outline=EDGE, width=2)

def text(d, x, y, value, size=14, color=INK, anchor='mm'):
    d.text((x*SCALE,y*SCALE), value, font=font(size), fill=color, anchor=anchor)

def symbol(d, x, y, radius, value):
    """Six low-fidelity shapes in runtime symbol order; no text substitutes."""
    x, y, r = x*SCALE, y*SCALE, radius*SCALE
    stroke=max(1, round(SCALE*.8))
    if value == 0:  # Crescent moon
        d.ellipse((x-r,y-r,x+r,y+r), fill='#8a83a0', outline='#655c7c', width=stroke)
        d.ellipse((x-r*.15,y-r*1.08,x+r*1.14,y+r*.55), fill='#efe3cb')
    elif value == 1:  # Sun and eight rays
        d.ellipse((x-r*.55,y-r*.55,x+r*.55,y+r*.55), fill='#d49545', outline='#b07635', width=stroke)
        for i in range(8):
            angle=i*pi/4
            d.line((x+cos(angle)*r*.76,y+sin(angle)*r*.76,
                    x+cos(angle)*r*1.15,y+sin(angle)*r*1.15),fill='#b07635',width=stroke)
    elif value == 2:  # Five-point star
        points=[]
        for i in range(10):
            angle=-pi/2+i*pi/5; extent=r if i%2 == 0 else r*.45
            points.append((x+cos(angle)*extent,y+sin(angle)*extent))
        d.polygon(points,fill='#819570',outline='#5f7652')
    elif value == 3:  # Three separate waves
        for row in (-.55,0,.55):
            points=[(x+r*(i/12-1),y+r*row+sin(i/24*2*pi)*r*.23) for i in range(25)]
            d.line(points,fill='#aa6650',width=stroke)
    elif value == 4:  # Leafy sprig
        d.line((x-r*.7,y+r*.8,x+r*.6,y-r*.8),fill='#568878',width=stroke)
        d.polygon([(x,y),(x-r*.9,y-r*.18),(x-r*.65,y-r*.8),(x-r*.05,y-r*.6)],fill='#629485')
        d.polygon([(x+r*.1,y-r*.1),(x+r*.3,y-r*.8),(x+r*.95,y-r*.85),(x+r*.8,y-r*.2)],fill='#629485')
    elif value == 5:  # Hollow diamond
        points=[(x,y-r),(x+r*.7,y),(x,y+r),(x-r*.7,y),(x,y-r)]
        d.line(points,fill='#ba873e',width=stroke*2)
    else:
        raise ValueError(f'Unknown signal symbol: {value}')


def card(d, x, y, w, h, key, values, paper=False):
    rect(d, (x,y,x+w,y+h), '#efe3cb', 4)
    face_top, face_bottom = (y,y+h) if paper else (y+3,y+h-12)
    pitch=(face_bottom-face_top)/3
    # Quiet separators expose the exact 2×3 relationship without replacing symbols.
    d.line(((x+w/2)*SCALE,(face_top+2)*SCALE,(x+w/2)*SCALE,(face_bottom-2)*SCALE),fill='#d6c7ad',width=1)
    for row in (1,2):
        cy=face_top+row*pitch
        d.line(((x+3)*SCALE,cy*SCALE,(x+w-3)*SCALE,cy*SCALE),fill='#d6c7ad',width=1)
    radius=min(w*.17,pitch*.32)
    for i, value in enumerate(values):
        symbol(d,x+w*(.25 if i%2 == 0 else .75),face_top+pitch*(i//2+.5),radius,value)
    if paper: text(d,x-7,y+6,key,10)
    else: text(d,x+w/2,y+h-6,key,10)

def panel(w,h,level,state='initial'):
    im = Image.new('RGB',(w*SCALE,h*SCALE),BACK); d=ImageDraw.Draw(im)
    compact=w==320; margin=20 if compact else 12
    safe=34 if compact else 0
    bottom=h-safe-max(7,(36 if compact else 41)-safe)
    fy=bottom-(54 if compact else 64); ty=fy-(121 if compact else 151)
    th=115 if compact else 143; title_y=47 if compact else 64
    py=title_y+(45 if compact else 70)+7
    rect(d,(8,3,48,39)); text(d,28,21,'‹',24)
    rect(d,(56,3,96,39)); text(d,76,21,'设置',12)
    rect(d,(margin,title_y,w-margin,py-7))
    text(d,margin+12,title_y+15,'星讯编织台',16,anchor='lm')
    text(d,margin+12,title_y+33,'九选七，接成一份星讯',11,anchor='lm')
    overflow=state in ('overflow','last')
    poses={} if overflow else level['initialPoses']
    ids=sorted(set(level['deck'])-set(poses))
    text(d,w-margin-12,title_y+24,f'{len(poses)} / 7',19,anchor='rm')
    rect(d,(margin,py,w-margin,ty-17))
    # Current S01 geometry; expanded empty state only demonstrates tray capacity.
    unit=17 if compact else 23
    for key,p in poses.items():
        card(d,w/2-unit,py+12+p['y']*unit,unit*2,unit*3,key,level['deck'][key],paper=True)
    text(d,w/2,ty-29,'拖空白处，移动纸面',12,BROWN)
    rect(d,(margin,ty,w-margin,ty+th),'#f4e8d3',8)
    paper_bounds=(margin+6,ty+6,w-margin-6,ty+th-6)
    rect(d,paper_bounds,'#fbf1df',5)
    for x in (margin+7,w-margin-7):
        for y in (ty+7,ty+th-7):
            d.ellipse(((x-1.5)*2,(y-1.5)*2,(x+1.5)*2,(y+1.5)*2), fill=EDGE)
    rect(d,(w/2-72,ty-9,w/2+72,ty+9),'#efe1c7',6)
    text(d,w/2,ty,f'待选纸卡 · {len(ids)} 张',14)
    cw,ch=(44,59) if compact else (59,87); gap=8
    capacity=4 if compact else 5
    fits=len(ids)<=capacity
    last=state=='last'
    dots=(len(ids)+capacity-1)//capacity if not fits else 0
    dot_boxes=[]
    for i in range(dots):
        cx=w-margin-24-(dots-1-i)*12; cy=ty+14
        bounds=(cx-3,cy-3,cx+3,cy+3)
        d.ellipse(tuple(round(v*SCALE) for v in bounds),
                  fill=INK if i==(dots-1 if last else 0) else '#bba888',
                  outline=BROWN,width=1)
        dot_boxes.append(bounds)
    row_y=ty+(24 if compact else 26)
    total=len(ids)*cw+(len(ids)-1)*gap
    view=total if fits else capacity*cw+(capacity-1)*gap+gap+(18 if compact else 13)
    left=(w-view)/2
    layer=Image.new('RGBA',im.size); ld=ImageDraw.Draw(layer)
    offset=max(0,total-view) if last else 0
    for i,key in enumerate(ids):
        card(ld,left+i*(cw+gap)-offset,row_y,cw,ch,key,level['deck'][key])
    clip=layer.crop((round(left*2),round(row_y*2),round((left+view)*2),round((row_y+ch)*2)))
    im.paste(clip,(round(left*2),round(row_y*2)),clip)
    caption='- 向上拖卡 -' if fits else '- 向上拖卡，横滑翻页 -'
    caption_y=ty+(96 if compact else 126)
    text(d,w/2,caption_y,caption,12,BROWN)
    caption_bounds=tuple(v/SCALE for v in d.textbbox((w*SCALE/2,caption_y*SCALE),caption,font=font(12),anchor='mm'))
    card_bounds=(left,row_y,left+view,row_y+ch)
    name_bounds=(w/2-72,ty-9,w/2+72,ty+9)
    def contains(outer,inner):
        return outer[0]<=inner[0] and outer[1]<=inner[1] and outer[2]>=inner[2] and outer[3]>=inner[3]
    def separate(a,b,gap=0):
        return a[2]+gap<=b[0] or b[2]+gap<=a[0] or a[3]+gap<=b[1] or b[3]+gap<=a[1]
    assert contains(paper_bounds,caption_bounds) and contains(paper_bounds,card_bounds)
    assert separate(caption_bounds,card_bounds,4)
    for dot in dot_boxes:
        assert contains(paper_bounds,dot)
        assert separate(dot,card_bounds,4) and separate(dot,name_bounds,4)
        for rx in (margin+7,w-margin-7):
            for ry in (ty+7,ty+th-7):
                assert separate(dot,(rx-1.5,ry-1.5,rx+1.5,ry+1.5),4)
    rect(d,(margin,fy,w-margin,bottom),'#e4d5bf',8)
    bw=(w-2*margin-24-16)/3
    for i,name in enumerate(('撤销','提示','译读')):
        x=margin+12+i*(bw+8); rect(d,(x,fy+5,x+bw,bottom-5)); text(d,x+bw/2,(fy+bottom)/2,name,14)
    if safe:
        d.line((0,(h-safe)*2,w*2,(h-safe)*2),fill=EDGE,width=2)
        text(d,w/2,h-safe/2,'底部安全区 34 px',11,BROWN)
    return im

def main():
    parser=argparse.ArgumentParser(description=__doc__); parser.add_argument('--output',type=Path,default=OUT)
    args=parser.parse_args(); args.output.mkdir(parents=True,exist_ok=True)
    source=(ROOT/'godot/source/phase-one/signal-levels.js').read_text()
    level=json.loads(source.split('export const SIGNAL_LEVELS = ',1)[1].strip().removesuffix(';'))[0]
    assert len(level['deck'])==9 and len(level['initialPoses'])==4
    rows=[]
    for w,h in ((320,568),(390,844)):
        initial=panel(w,h,level)
        initial.save(args.output/f's01-4of7-{w}.png')
        rows.append([(f'{w}×{h} · S01 4/7',initial),
                     ('九张容量示例 · 首屏',panel(w,h,level,'overflow')),
                     ('九张容量示例 · 横滑末端',panel(w,h,level,'last'))])
    sheet=Image.new('RGB',(3*(390+16)*2+16*2,(568+844+140)*2),PAPER)
    d=ImageDraw.Draw(sheet); y=0
    for row in rows:
        for i,(title,im) in enumerate(row):
            x=16+i*406
            text(d,x,y+19,title,14,anchor='lm')
            sheet.paste(im,(x*2,(y+40)*2))
        y+=row[0][1].height//2+62
    text(d,16,y+8,'设计示意；卡下操作文字常驻，单页／多页随内容切换。右上只读页点仅多页可见。',13,BROWN,anchor='lm')
    sheet.save(args.output/'candidate-tray-states.png')
    print(f'Wrote 3 design-only PNGs to {args.output}')

if __name__=='__main__': main()
