#!/usr/bin/env python3
"""Rebuild the 2× static art proofs, without launching the game or accessing saves."""
import hashlib
import json
import math
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[3]
UI = ROOT / "art/ui/star-chart-puzzle"
BG = ROOT / "art/backgrounds/star-chart-puzzle"
CHART = ROOT / "assets/art/journal-source/play/star-chart-puzzle"
LEATHER = ROOT / "art/source/star-letter-weaving/finish-components"
LAYOUT = ROOT / "godot/tools/star_chart_board_draft.py"
sys.dont_write_bytecode = True
sys.path.insert(0, str(LAYOUT.parent))
from star_chart_board_draft import (  # noqa: E402
    DraftRenderer, J04_LIGHTS, J04_ROUTE, bottom, build_layout as board_layout, center, inset,
    piece_path, rect, right, rotate_visual_center_y, xy,
)

SCALE = 2
RESAMPLE = Image.Resampling.LANCZOS
INK = "#322a22"
MUTED = "#5f5345"
IVORY = "#f4e6cb"
TEAL = "#3c8b84"
GOLD = "#efd18a"
BG_MANIFEST = json.loads((BG / "manifest.json").read_text())
SIGNAL = ROOT / "art/ui/star-letter-weaving"
UI_MANIFEST = json.loads((UI / "manifest.json").read_text())
ASSETS = {a["id"]: a for a in UI_MANIFEST["assets"]}
FONT_FILES = {"journal": ROOT / "art/fonts/star-chart-puzzle/journal.ttf", "count": ROOT / "art/fonts/storybook-display.ttf"}
GLYPHS = {kind: set() for kind in FONT_FILES}


def build_layout(puzzle, width, height):
    layout = board_layout(puzzle, width, height)
    layout["page_box"]=(right(layout["tray"])-60,layout["tray"][1]+19,45,6)
    return layout


def pixel(values, scale=SCALE):
    return tuple(round(v * scale) for v in values)


def dimensions(r):
    return pixel(r[2:])


@lru_cache(maxsize=128)
def read(path):
    return Image.open(path).convert("RGBA")


@lru_cache(maxsize=64)
def font(kind, size):
    return ImageFont.truetype(str(FONT_FILES[kind]), round(size * SCALE))


def text(img, content, box, size, color=INK, kind="journal", align="center"):
    glyph_font = font(kind, size)
    draw = ImageDraw.Draw(img)
    x, y, w, h = pixel(box)
    a,b,c,d = draw.textbbox((0,0),content,font=glyph_font)
    assert c-a <= w and d-b <= h, f"{content!r} overflows {box} ({(c-a,d-b)} at 2×)"
    GLYPHS[kind].update(content)
    draw.text((x-a+(round((w-c+a)/2) if align=="center" else 0), y-b+round((h-d+b)/2)),
              content, font=glyph_font, fill=color)


def rule(img, coords, fill, width=1):
    ImageDraw.Draw(img).line([pixel(p) for p in coords],fill=fill,width=round(width*SCALE),joint="curve")


def nine_slice(img, size, margins, cap_scale=1):
    l,t,r,b=margins
    xs=(0,l,img.width-r,img.width)
    ys=(0,t,img.height-b,img.height)
    w,h=size
    dx=(0,round(l*cap_scale),w-round(r*cap_scale),w)
    dy=(0,round(t*cap_scale),h-round(b*cap_scale),h)
    assert all(a<=b for a,b in zip(dx,dx[1:])) and all(a<=b for a,b in zip(dy,dy[1:]))
    out=Image.new("RGBA",size)
    for i in range(3):
        for j in range(3):
            tile=img.crop((xs[i],ys[j],xs[i+1],ys[j+1]))
            dst=(dx[i+1]-dx[i],dy[j+1]-dy[j])
            if min(dst)>0:
                out.paste(tile.resize(dst,RESAMPLE),(dx[i],dy[j]))
    return out


def alpha_gain(img, value):
    adjusted=img.copy()
    adjusted.putalpha(img.getchannel("A").point(lambda a: round(a*value)))
    return adjusted


def mount(img, sprite, box):
    img.alpha_composite(sprite,pixel(box[:2]))


def asset_sprite(name, size, cap_scale=1):
    entry=ASSETS[name]
    source=read(ROOT / entry["file"])
    margins=entry.get("sliceLTRB")
    return nine_slice(source,size,margins,cap_scale) if margins else source.resize(size,RESAMPLE)


def drop_shadow(img, art, box, opacity, blur, down):
    # Blur the actual painted silhouette, including the profile of metal caps.
    alpha=art.getchannel("A")
    pad=math.ceil(blur*SCALE*3)
    padded=ImageOps.expand(alpha,border=pad)
    shadow=Image.new("RGBA",padded.size,"#160e0b")
    shadow.putalpha(padded.filter(ImageFilter.GaussianBlur(blur*SCALE)).point(lambda v:round(v*opacity)))
    mount(img,shadow,(box[0]+.6-pad/SCALE,box[1]+down-pad/SCALE,0,0))


def asset(img, name, box, cap_scale=1, shadow=None):
    art=asset_sprite(name,dimensions(box),cap_scale)
    if shadow:
        drop_shadow(img,art,box,*shadow)
    mount(img,art,box)


def paper_button(img, box, label):
    asset(img,"paper_small_button",box,cap_scale=.8)
    text(img,label,box,12)


def trace(art, points, color, width):
    margin=math.ceil(width)+2
    x0,y0=(math.floor(min(p[i] for p in points))-margin for i in (0,1))
    x1,y1=(math.ceil(max(p[i] for p in points))+margin for i in (0,1))
    path=Image.new("RGBA",pixel((x1-x0,y1-y0),2*SCALE))
    coords=[pixel((x-x0,y-y0),2*SCALE) for x,y in points]
    ImageDraw.Draw(path).line(coords,fill=color,width=round(width*2*SCALE),joint="curve")
    art.alpha_composite(path.resize(dimensions((0,0,x1-x0,y1-y0)),RESAMPLE),pixel((x0,y0)))


def dash(img, points, shade=TEAL):
    # Continuous dash distance across the Bézier polyline, with gold indexing dots.
    lengths=[0.]
    for a,b in zip(points,points[1:]):
        lengths.append(lengths[-1]+math.dist(a,b))
    total=lengths[-1]
    q=np.arange(0,total+.35,.35)
    dense=np.column_stack([np.interp(q,lengths,[p[i] for p in points]) for i in (0,1)])
    draw=ImageDraw.Draw(img)
    for start in range(0,len(dense),23):
        pts=[pixel(p) for p in dense[start:start+14]]
        if len(pts)>1:
            draw.line(pts,fill="#234e48",width=4,joint="curve")
            draw.line(pts,fill=shade,width=2,joint="curve")
        if start+18<len(dense):
            x,y=dense[start+18]
            draw.ellipse(pixel((x-.65,y-.65,x+.65,y+.65)),fill=GOLD)


@lru_cache(maxsize=18)
def painting(id, size):
    return read(CHART / f"{id.lower()}.png").resize(size,RESAMPLE)


def outline(piece, cx, cy, unit, turns=0):
    return DraftRenderer.transform_outline(piece_path(piece),cx,cy,unit,turns)


def shape_mask(size, points, ss=2):
    factor=SCALE*ss
    m=Image.new("L",tuple(a*ss for a in size))
    ImageDraw.Draw(m).polygon([pixel(p,factor) for p in points],fill=255)
    return m.resize(size,RESAMPLE)


def apply_mask(art, material, alpha):
    layer=material.copy()
    layer.putalpha(alpha)
    art.alpha_composite(layer)


def piece_sprite(puzzle,piece,unit,turn):
    # Crop a centered tile from the uncut view after scaling the original and
    # its actual source offsets by the same cell size.
    s=unit*SCALE
    plate=painting(puzzle["id"],(puzzle["cols"]*s,puzzle["rows"]*s))
    r,c=piece["row"],piece["col"]
    tile=plate.crop((s*(c-1),s*(r-1),s*(c+2),s*(r+2)))
    mask=shape_mask(tile.size,outline(piece,1.5*unit,1.5*unit,unit))
    tile.putalpha(mask)
    transpose={1:Image.Transpose.ROTATE_270,2:Image.Transpose.ROTATE_180,3:Image.Transpose.ROTATE_90}
    return tile.transpose(transpose[turn]) if turn else tile


def piece_on(img, puzzle, piece, unit, turn, cx, cy, selected=False, hint=False, shadow=True):
    x,y=cx-unit*1.5,cy-unit*1.5
    tile=piece_sprite(puzzle,piece,unit,turn)
    alpha=tile.getchannel("A")
    if shadow:
        sh=Image.new("RGBA",tile.size,"#3a3025")
        sh.putalpha(alpha.filter(ImageFilter.GaussianBlur(2.5)).point(lambda a: round(a*.22)))
        mount(img,sh,(x+.65,y+1.6,0,0))
    if selected and not hint:
        sh=Image.new("RGBA",tile.size,"#eab662")
        sh.putalpha(alpha.filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.GaussianBlur(1.8)).point(lambda a: round(a*.32)))
        mount(img,sh,(x,y,0,0))
    mount(img,tile,(x,y,0,0))
    pts=outline(piece,cx,cy,unit,turn)
    if hint:
        dash(img,pts)
    else:
        trace(img,pts,(200,138,54,255) if selected else (101,88,71,212),2 if selected else .65)
    return pts


@lru_cache(maxsize=2)
def desk_view(w,h):
    source=read(BG/"observatory_desk_clean@2x.png")
    if w==390:
        return ImageOps.fit(source,(w*SCALE,h*SCALE),RESAMPLE)
    crop=BG_MANIFEST["viewportCrop"]["320x568"]
    # Keep the head of the same generated plate and join the normal core
    # over bare wood. Monotonic sampling avoids a splice or duplicate rivets.
    full=source.resize((w*SCALE,round(source.height*w*SCALE/source.width)),RESAMPLE)
    rows=np.arange(h*SCALE)
    start,end=crop["transitionRowsAt2x"]
    t=np.clip((rows-start)/(end-start),0,1)
    y=rows+crop["bodySourceYOffsetPx"]*w*SCALE/source.width*t*t*(3-2*t)
    low=np.floor(y).astype(int)
    f=(y-low)[:,None,None]
    a=np.asarray(full)
    return Image.fromarray(np.uint8(np.round(a[low]*(1-f)+a[low+1]*f)))


def lamp_box(L, native_capsule=False):
    key=f"{L['width']}x{L['height']}"
    placement=BG_MANIFEST["lamp"]["placementLogical"][key]
    w=placement["visibleWidthLogical"]
    h=w*BG_MANIFEST["lamp"]["bodyAndWickTexelSize"][1]/BG_MANIFEST["lamp"]["bodyAndWickTexelSize"][0]
    right_edge=L["capsule"][0]-placement["capsuleClearanceLogical"] if native_capsule else L["width"]-placement["rightInsetLogical"]
    return rect(right_edge-w,placement["topLogical"]-(2 if L["small"] else 0),w,h)


def viewport_bg(L, native_capsule=False):
    img=desk_view(L["width"],L["height"]).copy()
    box=lamp_box(L,native_capsule)
    specs=BG_MANIFEST["lamp"]
    wick=read(ROOT/specs["wick"]["file"]).resize(dimensions(box),RESAMPLE)
    lamp=read(ROOT/specs["body"]["file"]).resize(dimensions(box),RESAMPLE)
    source_light=read(ROOT/specs["woodLight"]["file"])
    scale=lamp.width/specs["bodyAndWickTexelSize"][0]
    lx,ly=specs["woodLightSocketPx"]
    sx,sy=specs["socketNormalized"]
    light=source_light.resize(tuple(round(n*scale) for n in source_light.size),RESAMPLE)
    light_box=(box[0]+sx*box[2]-lx*scale/SCALE,box[1]+sy*box[3]-ly*scale/SCALE,0,0)
    light_layer=Image.new("RGBA",img.size)
    mount(light_layer,alpha_gain(light,specs["alphaParked"]),light_box)
    if native_capsule:
        a=light_layer.getchannel("A")
        a.paste(0,pixel(xy(L["capsule"])))
        light_layer.putalpha(a)
    img.alpha_composite(light_layer)
    drop_shadow(img,lamp,box,.68,2.0,1.6)
    mount(img,lamp,box)
    mount(img,wick,box)
    return img,light_layer


def nav(img,L):
    for key,file in [("back","packing-route/back.png"),("menu","settings.png")]:
        box=inset(L[key],3)
        mount(img,read(ROOT/"godot/assets"/file).resize(dimensions(box),RESAMPLE),box)


def light_goal_edge(img,light,box):
    reflected=light.crop(pixel(xy(box)))
    w,h=reflected.size
    y,x=np.ogrid[:h,:w]
    # Mask the upper/right cut edge so all ink and the paper field stay crisp.
    alpha=np.asarray(reflected.getchannel("A"),dtype=float)
    rim=np.maximum(np.maximum(0,1-y/6),np.maximum(0,1-(w-1-x)/5))
    alpha*=rim*.78
    reflected.putalpha(Image.fromarray(alpha.round().astype("uint8")))
    mount(img,reflected,box)


def goal(img,puzzle,state,L,light,teaching=False,hint=False):
    g,th=L["goal"],L["thumb"]
    small=L["small"]
    asset(img,"goal_paper_card",g,shadow=(.66,1.55,1.75))
    light_goal_edge(img,light,g)
    if hint:
        x,y,w,h=th
        asset(img,"paper_small_button",th,cap_scale=.75)
        piece=next(p for p in puzzle["pieces"] if p["id"]==state["derived"]["hintMarkerId"])
        piece_on(img,puzzle,piece,24 if small else 27,0,x+w/2,y+h*.39,shadow=False)
        text(img,"0°",rect(x,y+h-12,w,11),9,color="#264e48")
    else:
        face_box=inset(th,2)
        face=ImageOps.fit(read(CHART/puzzle["image"]),dimensions(face_box),RESAMPLE,centering=(.62,.30))
        mount(img,face,face_box)
        asset(img,"chart_brass_frame",th,cap_scale=4/14)
        label=rect(face_box[0],bottom(face_box)-12,face_box[2],12)
        asset(img,"return_teal_idle",label,cap_scale=.27)
        text(img,"查看",label,9,color=IVORY)

    left=right(th)+8
    count_w=(46 if small else 56) if teaching or hint else (56 if small else 68)
    if teaching or hint:
        gap=L["teach_skip"] if teaching else L["teach_hide"]
        count_x=gap[0]-count_w-5
    else:
        count_x=right(g)-count_w-7
    room=count_x-left-7
    rule(img,[(count_x-2,g[1]+8),(count_x-2,bottom(g)-8)],"#c3ad88",.5)
    text(img,"已拼合",rect(count_x,g[1]+5,count_w,13),9 if small else 10,MUTED,kind="count")
    progress=f"{state['derived']['count']}/{state['derived']['total']}"
    text(img,progress,rect(count_x,g[1]+18,count_w,g[3]-21),20 if small else 25,kind="count")
    if teaching:
        text(img,"拼合星图",rect(left,g[1]+5,room,16),14 if small else 16,align="left")
        text(img,"拖一片进图框",rect(left,g[1]+21 if small else g[1]+24,room,10 if small else 11),9.5 if small else 11,MUTED,align="left")
        text(img,"放错回原位",rect(left,g[1]+32 if small else g[1]+36,room,10 if small else 11),9.5 if small else 11,MUTED,align="left")
        paper_button(img,L["teach_skip"],"跳过")
        paper_button(img,L["teach_hide"],"收起")
    elif hint:
        text(img,"第3层 · 具体一步",rect(left,g[1]+5,room,18),13 if small else 15,color="#275955",align="left")
        text(img,state["derived"]["hintText"],rect(left,g[1]+27,room,16),11 if small else 13,align="left")
        paper_button(img,L["teach_hide"],"收起")
    else:
        title=f"第{puzzle['globalNo']}关 · {puzzle['title']}"
        text(img,title,rect(left,g[1]+6,room,21),14 if small else 17,align="left")
        text(img,"拼合星图",rect(left,g[1]+29,room,16),10 if small else 12,MUTED,align="left")


def frame_outer(L):
    return L["board_outer"]


def frame_sprite(box,edge):
    return asset_sprite("chart_brass_frame",dimensions(box), cap_scale=edge*SCALE/14)


def board(img,puzzle,state,L,hint=False,reveal=False):
    bx,by,_,_=L["board"]
    outer=frame_outer(L)
    frame=frame_sprite(outer,bx-outer[0])
    drop_shadow(img,frame,outer,.92,3.1,2.8)
    picture=painting(puzzle["id"],dimensions(L["board"]))
    metrics={}
    if state["phase"]!="playing":
        art=picture.copy()
        if reveal:
            fx,metrics=finish_effects(art)
            art=Image.alpha_composite(art,fx)
    else:
        art=read(UI/"chart_empty_well@2x.png").resize(picture.size,RESAMPLE)
        cell=L["cell"]
        placed=Image.new("L",art.size)
        paths=[]
        for p in puzzle["pieces"]:
            pts=outline(p,(p["col"]+.5)*cell,(p["row"]+.5)*cell,cell)
            paths.append((p,pts))
            mask=shape_mask(art.size,pts)
            if p["id"] in state["placed"]:
                placed=ImageChops.lighter(placed,mask)
            else:
                recess=ImageChops.subtract(mask,mask.filter(ImageFilter.GaussianBlur(3.2*SCALE)))
                shade=Image.new("RGBA",art.size,"#6e3b19")
                shade.putalpha(recess.point(lambda a:round(a*.48)))
                art.alpha_composite(shade)
        for p,pts in paths:
            if p["id"] not in state["placed"]:
                trace(art,[(x+.65,y+.65) for x,y in pts],(250,205,136,121),.7)
                trace(art,pts,(99,54,26,182),.85)
        apply_mask(art,picture,placed)
        for p,pts in paths:
            if p["id"] in state["placed"]:
                trace(art,pts,(89,57,34,128),.65)
            if hint and p["id"]==state["derived"]["hintMarkerId"]:
                dash(art,pts)
    mount(img,art,L["board"])
    mount(img,frame,outer)
    return metrics


def finish_effects(art):
    w,h=art.size
    fx=Image.new("RGBA",art.size)
    marks=[(x*w,y*h) for x,y in J04_ROUTE]
    # Sweep the exported ribbon's straight cross-section along the authored
    # route. Sample the nearest segment once so bends never accumulate alpha.
    radius=5*SCALE
    yy,xx=np.ogrid[:h,:w]
    lengths=[0.]
    for a,b in zip(marks,marks[1:]):
        lengths.append(lengths[-1]+math.dist(a,b))
    distance2=np.full((h,w),radius**2,dtype=np.float32)
    progress=np.zeros((h,w),dtype=np.float32)
    for i,((ax,ay),(bx,by)) in enumerate(zip(marks,marks[1:])):
        dx,dy=bx-ax,by-ay
        t=np.clip(((xx-ax)*dx+(yy-ay)*dy)/(dx*dx+dy*dy),0,1)
        distance=(xx-ax-t*dx)**2+(yy-ay-t*dy)**2
        nearer=distance<distance2
        progress[nearer]=((lengths[i]+t*(lengths[i+1]-lengths[i]))/lengths[-1])[nearer]
        np.minimum(distance2,distance,out=distance2)
    ribbon=read(UI/"chart_route_ribbon@2x.png")
    strip=np.asarray(ribbon)[:,ribbon.width//2,:]
    start=ribbon.height//2
    sweep=(np.sqrt(distance2)/radius*(ribbon.height-1-start))+start
    rgba=np.dstack([np.interp(sweep,np.arange(len(strip)),strip[:,i]) for i in range(4)])
    # Trailing ember and brighter moving head, within the ribbon's 0.55 cap.
    rgba[:,:,3]*=.78+.22*np.exp(-((progress-.51)/.22)**2)
    rgba[distance2>=radius**2,3]=0
    fx.alpha_composite(Image.fromarray(rgba.round().astype("uint8")))
    for i,(x,y,r) in enumerate(J04_LIGHTS):
        radius=max(6,round(r*w*1.78))
        glow=read(UI/"chart_star_glow@2x.png").resize((radius*2,radius*2),RESAMPLE)
        fx.alpha_composite(alpha_gain(glow,.96 if i in (0,6) else .87),(round(x*w)-radius,round(y*h)-radius))
    bounce=read(UI/"chart_star_glow@2x.png").resize((round(w*.18),round(w*.11)),RESAMPLE)
    fx.alpha_composite(alpha_gain(bounce,.48),(round(w*.70),round(h*.194)))
    for x,y,d in [(.205,.502,20),(.300,.431,13),(.526,.354,21),(.589,.306,20),
                  (.552,.248,16),(.410,.178,20),(.891,.233,11),(.844,.579,13)]:
        d=round(d*(.95 if w<500 else 1.17))
        star=read(UI/"chart_sparkle@2x.png").resize((d,d),RESAMPLE)
        fx.alpha_composite(star,(round(x*w-d/2),round(y*h-d/2)))
    before=np.asarray(art)[...,:3].astype(float)
    luma=before @ [.2126,.7152,.0722]
    protect=1-.64*np.clip((luma-171)/79,0,1)**1.4
    a=np.minimum(np.asarray(fx.getchannel("A"))*protect, .66*255)
    fx.putalpha(Image.fromarray(a.round().astype("uint8")))
    after=np.asarray(Image.alpha_composite(art,fx))[...,:3]
    d_luma=after@[.2126,.7152,.0722]-luma
    active=d_luma>=8
    windows=(xx/w>.697)&(xx/w<.891)&(yy/h>.146)&(yy/h<.230)
    return fx,{
        "alphaPeak":round(float(a.max())/255,3),"clip":"board-inner","blend":"luma-protected-source-over",
        "pixelsWithLumaLiftAtLeast8":int(active.sum()),
        "windowPixelsWithLumaLiftAtLeast8":int((active&windows).sum()),
        "maxLumaLift":round(float(d_luma.max()),2),
        "newClippedWhitePixels":int(((after.min(2)>=252)&(before.min(2)<252)).sum()),
    }


def tray_pagination(img,puzzle,state,L):
    page=state["page"]
    page_count=state["derived"]["pageCount"]
    if page_count<=1:
        return {"dots":[],"peeks":[],"activePage":None}
    box=L["tray"]
    # These positions describe the read-only visual indicators, independent
    # of the control geometry carried by the original draft layout.
    last_x,y,step=right(box)-(18 if L["small"] else 22),box[1]+22,6
    dots=[(last_x-(page_count-1-i)*step,y) for i in range(page_count)]
    radius=2.25 if L["small"] else 2.65
    clear=dots[0][0]-radius-right(L["plaque"])
    assert clear>=8
    draw=ImageDraw.Draw(img)
    for i,(x,cy) in enumerate(dots):
        bounds=pixel((x-radius,cy-radius,x+radius,cy+radius))
        if i==page-1:
            draw.ellipse(bounds,fill="#594429",outline="#594429",width=1)
        else:
            draw.ellipse(bounds,fill="#b09a77",outline="#8c7657",width=1)
    candidates=state["derived"]["candidateIds"]
    neighbor_indices=(("left",(page-1)*3-1),("right",page*3))
    width=12
    peeks=[]
    for side,index in neighbor_indices:
        if not 0<=index<len(candidates):
            continue
        pid=candidates[index]
        piece=next(p for p in puzzle["pieces"] if p["id"]==pid)
        turn=state["turns"][pid]
        sprite=piece_sprite(puzzle,piece,L["piece_unit"],turn)
        _,top,_,bottom=sprite.getchannel("A").getbbox()
        u=L["piece_unit"]*SCALE
        # The tab tip can extend past the core by .20 cell. Keep a visible
        # edge of the real piece body in the partial view even on tab sides.
        start=round(2.06*u-width*SCALE) if side=="left" else round(.94*u)
        sprite=sprite.crop((start,top,start+width*SCALE,bottom))
        a=np.asarray(sprite.getchannel("A"),dtype=float)
        fade=np.linspace(.68,.17,sprite.width)
        a*=fade if side=="left" else fade[::-1]
        sprite.putalpha(Image.fromarray(np.uint8(a.round())))
        x=box[0]+13 if side=="left" else right(box)-13-width
        y=L["slot_y"]-sprite.height/(2*SCALE)
        hit=L["slots"][0 if side=="left" else 2]
        gap=hit[0]-(x+width) if side=="left" else x-right(hit)
        assert gap>=8
        mount(img,sprite,(x,y,0,0))
        peeks.append({"side":side,"id":pid,"clockwiseDegrees":turn*90,
                      "box":rect(x,y,width,sprite.height/SCALE),"grabZoneClearancePx":gap})
    return {"dots":dots,"dotRadius":radius,"plaqueClearancePx":round(clear,2),
            "peeks":peeks,"activePage":page,"isInteractive":False}


def tray(img,puzzle,state,L):
    box=L["tray"]
    frame=asset_sprite("tray_box_frame",dimensions(box))
    drop_shadow(img,frame,box,.80,2.7,2.4)
    asset(img,"tray_linen_inlay",box)
    mount(img,frame,box)
    pagination=tray_pagination(img,puzzle,state,L)
    pl=L["plaque"]
    asset(img,"tray_plaque_brass",pl,cap_scale=1 if not L["small"] else .8,shadow=(.6,1.2,1.3))
    count=len(state["derived"]["candidateIds"])
    text(img,f"待拼 {count} 片",pl,11 if L["small"] else 13)
    page_count=state["derived"]["pageCount"]

    geometry={}
    pitch=L["slot_xs"][1]-L["slot_xs"][0]
    ids=state["derived"]["pageIds"]
    xs=L["slot_xs"] if count>3 else [center(box)[0]+(i-(count-1)/2)*pitch for i in range(count)]
    for i,pid in enumerate(ids):
        p=next(p for p in puzzle["pieces"] if p["id"]==pid)
        cx=xs[i]
        turn=state["turns"][pid]
        edge=outline(p,0,0,L["piece_unit"],turn)
        cy=center(box)[1]-(min(y for _,y in edge)+max(y for _,y in edge))/2
        selected=pid==state["selected"]
        pts=piece_on(img,puzzle,p,L["piece_unit"],turn,cx,cy,selected,
                     hint=pid==state["derived"]["hintMarkerId"])
        assert abs((min(y for _,y in pts)+max(y for _,y in pts))/2-center(box)[1])<.001
        if selected:
            r,d=rotate_visual_center_y(p,L),L["rot_d"]
            rx=cx
            rotate=rect(rx-d/2,r-d/2,d,d)
            touch=rect(rx-22,L["rot_cy"]-22,44,44)
            contour_bottom=max(y for _,y in pts)
            asset(img,"rotate_enamel_idle",rotate,shadow=(.7,1.25,1.35))
            grab=rect(cx-L["slots"][i][2]/2,L["slots"][i][1],L["slots"][i][2],L["slots"][i][3])
            geometry={
                "slot":i+1, "pieceId":pid, "turnDegrees":90*turn,
                "pieceCenter":[cx,cy],"paperCenterY":center(box)[1],
                "pieceContourTopBottom":[min(y for _,y in pts),contour_bottom],
                "rotateCenter":[rx,r], "rotateVisual":rotate,"leader":[],
                "rotateTouch":touch, "grabTouch":grab,
                "grabToRotatePx":grab[1]-bottom(touch),
                "rotateToToolsPx":L["undo"][1]-bottom(touch),
                "contourToRotatePx":round(min(y for _,y in pts)-bottom(rotate),3),
            }
            assert geometry["grabToRotatePx"]>=8 and geometry["rotateToToolsPx"]>=8
            assert geometry["contourToRotatePx"]>=2, geometry
    if count:
        note="- 拖拼片入图框，横滑翻页 -" if page_count>1 else "- 拖拼片入图框 -"
        text(img,note,L["note_box"],11,MUTED)
        a,b,c,d=font("journal",11).getbbox(note)
        glyph=rect(center(L["note_box"])[0]-(c-a)/4,center(L["note_box"])[1]-(d-b)/4,(c-a)/2,(d-b)/2)
        if geometry:
            touch=geometry["rotateTouch"]
            assert glyph[1]-bottom(touch)>=8
    return geometry,pagination


def tools(img,state,L,referencing=False):
    box=L["bottom_bar"]
    base=read(SIGNAL/"workbench_leather@2x.png")
    skin=nine_slice(base,dimensions(box),[28]*4,.8)
    drop_shadow(img,skin,box,.77,2.45,2.1)
    mount(img,skin,box)
    for key,label in [("undo","返回拼图" if referencing else "原图"),("hint","提示")]:
        box=L[key]
        en=True if key=="undo" else state["derived"]["tools"][key]
        skin=read(LEATHER/("leather-tool.png" if en else "leather-tool-disabled.png"))
        tone=ImageEnhance.Color(ImageEnhance.Brightness(skin).enhance(.90 if en else .85)).enhance(.83)
        mount(img,nine_slice(tone,dimensions(box),[30]*4,.6),box)
        if key=="undo":
            icon=Image.new("RGBA",(28,28))
            pen=ImageDraw.Draw(icon)
            pen.rectangle((2,3,26,25),outline=IVORY,width=2)
            pen.line([(5,22),(11,13),(17,19),(23,10)],fill=IVORY,width=2)
            pen.ellipse((18,6,21,9),fill=IVORY)
        else:
            icon=read(LEATHER/f"tool-{key}.png")
        icon=icon.crop(icon.getbbox())
        g=14 if L["small"] else 15
        icon.thumbnail((g*SCALE,g*SCALE),RESAMPLE)
        if not en:
            icon=alpha_gain(icon,.65)
        face=font("journal",14 if L["small"] else 16)
        a,_,b,_=face.getbbox(label)
        labelw=(b-a)/SCALE
        cx,cy=center(box)
        x=cx-(icon.width/SCALE+5+labelw)/2
        mount(img,icon,(x,cy-icon.height/(2*SCALE),0,0))
        text(img,label,rect(x+icon.width/SCALE+5,box[1],labelw,box[3]),
             14 if L["small"] else 16,IVORY if en else "#c4b7a6",align="left")


def reference(img,puzzle,state,L):
    # Current free reference keeps the painting registered inside its real board.
    mount(img,painting(puzzle["id"],dimensions(L["board"])),L["board"])
    outer=frame_outer(L)
    mount(img,frame_sprite(outer,L["board"][0]-outer[0]),outer)
    veil=Image.new("RGBA",dimensions(L["tray"]),(15,24,28,115))
    mount(img,veil,L["tray"])
    tools(img,state,L,referencing=True)
    veil=Image.new("RGBA",dimensions(L["hint"]),(15,24,28,115))
    mount(img,veil,L["hint"])
    slip=rect(center(L["board"])[0]-91,bottom(L["board"])-20,182,17)
    asset(img,"return_teal_idle",slip,cap_scale=.28)
    text(img,"原图参照 · 轻点画面返回",slip,10,IVORY)
    face=inset(L["thumb"],2)
    badge=rect(face[0],bottom(face)-12,face[2],12)
    asset(img,"paper_small_button",badge,cap_scale=.27)
    text(img,"返回",badge,9)
    return {"mode":"in-place","fullImage":L["board"],"trayAndHintDim":.45,"close":"picture, thumbnail, reference key or dimmed tray"}


def completion(img,puzzle,state,L,reveal):
    small=L["small"]
    if reveal:
        banner=L["reveal_title"]
        asset(img,"return_teal_idle",banner,cap_scale=.8)
        text(img,"航图已拼完整",banner,14 if small else 17,IVORY)
        paper_button(img,L["skip_btn"],"跳过")
    else:
        rec=L["receipt"]
        asset(img,"complete_card",rec,shadow=(.78,2.8,2.3))
        text(img,"航图已点亮",rect(rec[0]+40,rec[1]+12,rec[2]-80,29),22 if small else 25)
        rule(img,[(center(rec)[0]-21,rec[1]+46),(center(rec)[0]+21,rec[1]+46)],"#b19873",.5)
        n=state["derived"]["count"]
        total=state["derived"]["total"]
        text(img,f"{puzzle['title']} · 已拼合 {n}/{total}",rect(rec[0]+42,rec[1]+50,rec[2]-84,22),12 if small else 14,MUTED)
        asset(img,"return_teal_idle",L["exit_btn"],shadow=(.8,2.4,2.6))
        text(img,"返回航线",L["exit_btn"],16 if small else 17,IVORY)


def record(path):
    return {"file":str(path.relative_to(ROOT)),"bytes":path.stat().st_size,
            "sha256":hashlib.sha256(path.read_bytes()).hexdigest()}


def fixture_data():
    base=json.loads(subprocess.check_output(["node","godot/source/tools/star-chart-puzzle-planning/export-data.mjs"],cwd=ROOT,timeout=30))
    new=json.loads(subprocess.check_output(["node","--input-type=module","-e",'''
        import {applyAction, projectState, states} from
          './art/source/star-chart-puzzle/design-data.mjs';
        const compose = (state, actions) => {
          for (const action of actions) state = applyAction(state, action);
          return {...state, derived: projectState(state)};
        };
        const type = type => ({type});
        const get = id => states.find(state => state.id === id);
        console.log(JSON.stringify({
          'teaching-j01-layer3': compose(get('teaching-j01'),
            ['hint','hint-next','hint-next','hint-reveal'].map(type)),
          'j21-last-selected': compose(get('j21-last'),[{type:'select',id:'J21-r3c2'}]),
        }));
    '''], cwd=ROOT,timeout=30))
    base["states"].update(new)
    assert new["teaching-j01-layer3"]["derived"]["answerTurn"]==0
    assert new["j21-last-selected"]["selected"]=="J21-r3c2"
    return base


def main():
    data=fixture_data()
    scenes=[
        ("j01-first-teaching","teaching-j01","teaching"),
        ("j01-hint-layer3","teaching-j01-layer3","hint"),
        ("j07-selected-270","j07-selected","playing"),
        ("j07-rotated-0","j07-rotated","playing"),
        ("j21-last-page","j21-last-selected","playing"),
        ("j04-view-full","j04-initial","reference"),
        ("j04-reveal-peak","complete-reveal","reveal"),
        ("j04-complete","complete-result","complete"),
    ]
    records=[]
    for w,h in [(320,568),(390,844)]:
        for label,key,mode in scenes:
            state=data["states"][key]
            puzzle=data["puzzles"][state["puzzle"]]
            L=build_layout(puzzle,w,h)
            assert bottom(L["goal"])+6<=L["board_outer"][1]
            assert L["board"][1]==(99 if w==320 else 153)
            img,light=viewport_bg(L)
            nav(img,L)
            goal(img,puzzle,state,L,light,teaching=mode=="teaching",hint=mode=="hint")
            fx=board(img,puzzle,state,L,hint=mode=="hint",reveal=mode=="reveal")
            interaction={}
            pagination={}
            modal={}
            if mode in ("complete","reveal"):
                completion(img,puzzle,state,L,mode=="reveal")
            else:
                interaction,pagination=tray(img,puzzle,state,L)
                tools(img,state,L)
            if mode=="reference":
                modal=reference(img,puzzle,state,L)
            dest=OUT/f"{label}-{w}x{h}@2x.png"
            img.convert("RGB").save(dest,optimize=True)
            records.append({
                **record(dest), "pixelSize":list(img.size),"viewport":[w,h],"safeBottom":L["safe_bottom"],
                "stateId":key,"puzzle":state["puzzle"],"globalNo":puzzle["globalNo"],"title":puzzle["title"],
                "progress":[state["derived"]["count"],state["derived"]["total"]],
                "page":[state["page"],state["derived"]["pageCount"]],
                "pagePieces":[{"id":p,"clockwiseDegrees":state["turns"][p]*90} for p in state["derived"]["pageIds"]],
                "goal":L["goal"],"board":L["board"],"boardOuter":L["board_outer"],
                "boardVisualOuter":frame_outer(L),"cell":L["cell"],
                "tray":L["tray"],"plaque":L["plaque"],"pageBox":L["page_box"],"undoTouch":L["undo"],"hintTouch":L["hint"],
                "skipTouch":L["skip_btn"],"returnTouch":L["exit_btn"],
                "selection":interaction,"pagination":pagination,"modal":modal,"effects":fx,
                "lamp":{"nominal":lamp_box(L),"capsuleSafe":lamp_box(L,True),"nativeCapsule":L["capsule"]},
                "revealedHint":{"id":state["derived"]["hintMarkerId"],"targetCell":state["derived"]["answerSlot"],
                                "correctDegrees":state["derived"]["answerTurn"],"copy":state["derived"]["hintText"]} if mode=="hint" else None,
            })
    verify_glyphs()
    shared=["godot/assets/packing-route/back.png","godot/assets/settings.png",
            str((SIGNAL/"workbench_leather@2x.png").relative_to(ROOT)),
            *[str(p.relative_to(ROOT)) for p in sorted(LEATHER.glob("leather-tool*.png"))],
            *[str((LEATHER/f).relative_to(ROOT)) for f in ("tool-hint.png",)]]
    manifest=OUT/"manifest.json"
    release = json.loads(manifest.read_text())
    proof = {
        "kind":"static-2x-art-recomposition", "candidateTrayContract":"whole-paper silhouette centering; persistent hyphen action line; fixed centered above-piece rotation without leader; hide on lift", "density":2, "host":"Pillow offline compositor",
        "source":record(Path(__file__).resolve()),"layoutSource":record(LAYOUT),
        "styleAnchor":record(OUT/"style-anchor-concept.png"),
        "backgroundAssetManifest":record(BG/"manifest.json"),"uiAssetManifest":record(UI/"manifest.json"),
        "cutSource":record(CHART/"cut-config.json"),"fixtureExporter":record(ROOT/"godot/source/tools/star-chart-puzzle-planning/export-data.mjs"),
        "paintings":{k:data["sources"][k] for k in ("J01","J04","J07","J21")},
        "fonts":[record(p) for p in FONT_FILES.values()],"sharedArt":[record(ROOT/p) for p in shared],
        "screens":records
    }
    # Static proof renders cannot replace the separately approved production art and fonts.
    for key in ("cutSource", "paintings", "fonts", "producerVisualReview", "pixelReconstruction",
                "suMeasured", "blindRecognition", "humanPlaytest"):
        proof[key] = release[key]
    manifest.write_text(json.dumps(proof,ensure_ascii=False,indent=2)+"\n")
    tracked=[manifest,Path(__file__).resolve(),OUT/"verify.py",OUT/"style-anchor-concept.png",
             *[ROOT/item["file"] for item in records]]
    (OUT/"SHA256SUMS").write_text("".join(f"{record(path)['sha256']}  {path.relative_to(OUT)}\n" for path in tracked))
    print(f"Rendered {len(records)} asset proofs and verified font coverage.")


def verify_glyphs():
    # FreeType's missing character mask is constant within each font.
    for kind,chars in GLYPHS.items():
        f=font(kind,22)
        missing=bytes(f.getmask("\U0010ffff"))
        bad=[c for c in sorted(chars) if not c.isspace() and bytes(f.getmask(c))==missing]
        assert not bad, (kind,bad)


if __name__=="__main__":
    main()
