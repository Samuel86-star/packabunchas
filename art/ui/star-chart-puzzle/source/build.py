#!/usr/bin/env python3
"""Prepare the chart kit from approved-reference raster artwork and shared art."""
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps

SOURCE = Path(__file__).resolve().parent
UI = SOURCE.parent
ROOT = UI.parents[2]
SIGNAL = ROOT / "art/ui/star-letter-weaving"
ANCHOR = ROOT / "art/concepts/star-chart-puzzle/board/style-anchor-concept.png"
RESAMPLE = Image.Resampling.LANCZOS
RECORDS = []


def info(path):
    result = {"file": str(path.relative_to(ROOT)), "bytes": path.stat().st_size,
              "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    if path.suffix == ".png":
        with Image.open(path) as image:
            result["pixelSize"] = list(image.size)
    return result


def read(path):
    return Image.open(path).convert("RGBA")


def clean(image, threshold=24):
    image = image.copy()
    alpha = image.getchannel("A").point(lambda a: 0 if a < threshold else a)
    image.putalpha(alpha)
    return image.crop(alpha.getbbox())


def opacity(art, amount):
    art = art.copy()
    art.putalpha(art.getchannel("A").point(lambda a: round(a * amount)))
    return art


def remap(art, xs, ys, dx, dy):
    """Resample fitted raster parts while preserving the art at cut boundaries."""
    out = Image.new("RGBA", (dx[-1], dy[-1]))
    for row in range(len(ys)-1):
        for col in range(len(xs)-1):
            part = art.crop((xs[col], ys[row], xs[col+1], ys[row+1]))
            part = part.resize((dx[col+1]-dx[col], dy[row+1]-dy[row]), RESAMPLE)
            out.paste(part, (dx[col], dy[row]))
    return out


def nine(art, size, src, dst):
    sw, sh = art.size
    w, h = size
    a, b = src
    c, d = dst
    return remap(art, (0,a,sw-a,sw), (0,b,sh-b,sh),
                 (0,c,w-c,w), (0,d,h-d,h))


def save(name, art, sources, **meta):
    target = UI / f"{name}@2x.png"
    art.save(target, optimize=True)
    RECORDS.append({
        "id": name, **info(target),
        "sources": [info(path) for path in sources],
        "pixelRatio": 2,
        "hasAlpha": True,
        "alphaBoundsLTRB": list(art.getchannel("A").getbbox()),
        "anchorNormalized": [0, 0],
        "textBaked": False,
        **meta,
    })


def chart_frame():
    raw = SOURCE / "brass-frame.png"
    art = clean(read(raw))
    w,h = art.size
    out_w,out_h = 700,876
    # Edge zones are wider than the picture aperture. Local corner zones
    # retain the cast astronomical cap rather than stretching its ticks.
    frame = remap(art,
        (0,101,225,w-225,w-100,w), (0,101,224,h-224,h-95,h),
        (0,14,58,out_w-58,out_w-14,out_w), (0,14,58,out_h-58,out_h-14,out_h))
    save("chart_brass_frame",frame,[raw],sliceLTRB=[58]*4,apertureInsetsLTRB=[14]*4,
         artworkHoldDownCornerDepthMaxLogical=8, rimStrategy="Extend decorative edge 1–2 px within published board-to-plaque clearance")


def tray_layers():
    raw = SOURCE / "saddle-tray.png"
    art = clean(read(raw))
    sw,sh = art.size
    # Keep the photographed leather, thread, copper and lining pixels.
    # Compress only the original rim span to meet the tray-position spacing.
    w,h=700,236
    skin=remap(art,(0,104,sw-104,sw),(0,78,sh-78,sh),
               (0,24,w-24,w),(0,16,h-16,h))
    # The outline follows the recessed paper's contour. Both exports occupy
    # the same registration canvas; a slight raster overlap hides the matte.
    paper_window=Image.new("L",skin.size)
    ImageDraw.Draw(paper_window).rounded_rectangle((24,16,w-25,h-17), radius=28, fill=255)
    hole=paper_window.filter(ImageFilter.GaussianBlur(1))
    backing=hole.filter(ImageFilter.MaxFilter(7))
    frame=skin.copy()
    frame.putalpha(ImageChops.multiply(skin.getchannel("A"),ImageOps.invert(hole)))
    tones=np.asarray(skin)[...,:3].astype(float)
    y=tones @ [.2126,.7152,.0722]
    lift=np.interp(y,[0,130,163,185,213,255],[0,3,21,17,10,0])
    # Lift the paper body into the value range of the chart slots, while
    # preserving the much darker edge burnish under the leather overlap.
    lifted=np.uint8(np.clip(tones+lift[...,None],0,255).round())
    liner=Image.fromarray(lifted).convert("RGBA")
    liner.putalpha(ImageChops.multiply(skin.getchannel("A"),backing))
    save("tray_box_frame",frame,[raw],sliceLTRB=[56,42,56,42],
         apertureInsetsLTRB=[24,16,24,16],sharedRegistration="tray_linen_inlay")
    save("tray_linen_inlay",liner,[raw],sliceLTRB=[56,42,56,42],
         sharedRegistration="tray_box_frame",interiorInsetsLogicalLTRB=[12,8,12,8])


def plated_paper():
    atlas=SOURCE/"parchment-atlas.png"
    raw=read(atlas)
    label=clean(raw.crop((20,65,1065,270)),40)
    plaque=clean(raw.crop((20,331,1065,522)),40)
    mat=raw.crop((66,598,1019,1391))
    ring_file=SIGNAL/"read_star_ring@2x.png"
    compass_file=SIGNAL/"read_star_compass@2x.png"
    goal=label.resize((700,120),RESAMPLE)
    save("goal_paper_card",goal,[atlas],sliceLTRB=[31,21,31,21])
    save("tray_plaque_brass",plaque.resize((268,40),RESAMPLE),[atlas],
         sliceLTRB=[35,12,35,12],anchorNormalized=[.5,.5])
    button=nine(label,(112,88),(58,58),(22,21))
    save("paper_small_button",button,[atlas],sliceLTRB=[24,24,24,24])

    # Stretch only matte material; use raster-sampled edges for thickness.
    modal=nine(label,(692,1312),(66,56),(24,23))
    # A tall cut from the painted parchment supplies real fibre across the
    # modal center. Gently merge into the original bevel at the perimeter.
    field=ImageOps.fit(mat.crop((46,54,mat.width-46,mat.height-54)),modal.size,RESAMPLE)
    field=ImageEnhance.Brightness(field).enhance(1.09)
    y,x=np.ogrid[:modal.height,:modal.width]
    dist=np.minimum(np.minimum(x,modal.width-1-x),np.minimum(y,modal.height-1-y))
    t=np.clip((dist-27)/32,0,1)
    field.putalpha(Image.fromarray(np.uint8(np.round(255*t*t*(3-2*t)))))
    modal.alpha_composite(field)
    save("reference_frame",modal,[atlas],sliceLTRB=[30,28,30,28])
    receipt=nine(label,(644,184),(67,56),(28,23))
    pin=read(compass_file).resize((47,47),RESAMPLE)
    pin=opacity(pin,.52)
    for x in (45,552):
        receipt.alpha_composite(pin,(x,69))
    save("complete_card",receipt,[atlas,compass_file],sliceLTRB=[102,32,102,32])

    # Adjust photographed parchment exposure while preserving its color,
    # fibres and edge burnishing. The blind-stamped ring is below all cuts.
    well=ImageEnhance.Brightness(mat.resize((700,876),RESAMPLE)).enhance(.998)
    ring=read(ring_file).resize((585,585),RESAMPLE)
    imprint=Image.new("RGBA",ring.size,"#835023")
    imprint.putalpha(ring.getchannel("A").point(lambda a:round(a*.19)))
    relief=Image.new("RGBA",ring.size,"#ffe1a0")
    relief.putalpha(ring.getchannel("A").point(lambda a:round(a*.14)))
    well.alpha_composite(imprint,(57,268))
    well.alpha_composite(relief,(58,270))
    save("chart_empty_well",well,[atlas,ring_file],usage="Warm caramel vellum, stamped bearing ring and live cut contours")


def state(art, pressed):
    if not pressed:
        return art.copy()
    return ImageEnhance.Brightness(art).enhance(.90)


def enamel_controls():
    raw=SOURCE/"enamel-disk.png"
    disk=clean(read(raw))
    round_face=disk.resize((128,128),RESAMPLE)
    for suffix,pressed in (("idle",False),("pressed",True)):
        skin=state(round_face,pressed)
        # Glyph only; the hardware and material are from the painted disk.
        d=ImageDraw.Draw(skin)
        cy=64+(4 if pressed else 0)
        color="#f9e9ce" if not pressed else "#e4d0b3"
        d.arc((38,cy-26,90,cy+26),140,398,fill=color,width=7)
        theta=math.radians(38)
        ex,ey=64+26*math.cos(theta),cy+26*math.sin(theta)
        d.line([(ex-13,ey-2),(ex,ey),(ex+4,ey-12)], fill=color,width=7,joint="curve")
        save("rotate_enamel_"+suffix,skin.resize((64,64),RESAMPLE),[raw],
             anchorNormalized=[.5,.5],visibleDiameterLogical={"320":28,"390":32},
             touchSizeLogical=[44,44],pressedFaceOffsetLogicalY=int(pressed),state=suffix)
    sw,sh=disk.size
    rim=remap(disk,(0,sw//2-71,sw//2+71,sw),(0,sh),(0,46,434,480),(0,96))
    for suffix,pressed in (("idle",False),("pressed",True)):
        save("return_teal_"+suffix,state(rim,pressed),[raw],
             sliceLTRB=[49,24,49,24],anchorNormalized=[.5,.5],
             facePressOffsetLogicalY=int(pressed),state=suffix)


def effects():
    # Optical falloff textures. They carry no controls, glyphs, or scene pixels.
    w,h=192,64
    x,y=np.meshgrid(np.linspace(-1,1,w),np.linspace(-1,1,h))
    edge=np.clip((1-np.abs(y))/.15,0,1)
    halo=np.exp(-1.6*y*y)*edge
    core=np.exp(-28*y*y)
    along=(1-np.clip((abs(x)-.64)/.36,0,1)**2)**2
    alpha=along*(.25*halo+.29*core)
    color=np.dstack([np.full(x.shape,253),166+63*core,61+117*core,alpha*255]).astype(np.uint8)
    optics={"anchorNormalized":[.5,.5],"composite":"source-over","clip":"board-inner"}
    save("chart_route_ribbon",Image.fromarray(color),[],tileAxis="x",maxOpacity=.55,**optics)

    x,y=np.meshgrid(np.linspace(-1,1,128),np.linspace(-1,1,128))
    a=np.maximum(0,1-x*x-y*y)**2.25
    rgba=np.dstack([np.full(x.shape,255),173+59*a,52+127*a,.46*a*255]).astype(np.uint8)
    save("chart_star_glow",Image.fromarray(rgba),[],maxOpacity=.46,**optics)

    x,y=np.meshgrid(np.linspace(-1,1,48),np.linspace(-1,1,48))
    h_ray=(1-np.abs(x))**2*np.exp(-85*y*y)
    v_ray=(1-np.abs(y))**2*np.exp(-85*x*x)
    a=np.maximum(h_ray,v_ray)*.57*np.clip(1-(x*x+y*y),0,1)
    img=np.dstack([np.full(x.shape,255),186+50*np.maximum(h_ray,v_ray),
                   85+112*np.maximum(h_ray,v_ray),a*255]).astype(np.uint8)
    save("chart_sparkle",Image.fromarray(img),[],maxOpacity=.57,**optics)


def brass_instrument(mask):
    """Wrap the existing painted brass rim onto precise instrument geometry."""
    raw=np.asarray(read(SOURCE/"enamel-disk.png"))[...,:3]
    size=mask.width
    y,x=np.mgrid[:size,:size]
    angle=np.arctan2(y-(size-1)/2,x-(size-1)/2)
    radius=np.hypot(x-(size-1)/2,y-(size-1)/2)
    # Sample only the source's old-brass annulus, never its teal enamel.
    # Angular light and real painted scuffs survive in both exported rings.
    source_radius=505+15*np.sin(radius*.19)
    sx=620+source_radius*np.cos(angle)
    sy=626+source_radius*np.sin(angle)
    ix,iy=sx.astype(int),sy.astype(int)
    fx,fy=(sx-ix)[...,None],(sy-iy)[...,None]
    color=(raw[iy,ix]*(1-fx)*(1-fy)+raw[iy,ix+1]*fx*(1-fy)
           +raw[iy+1,ix]*(1-fx)*fy+raw[iy+1,ix+1]*fx*fy)
    # A narrow restrained bevel keeps metal legible without a glowing rim.
    raised=ImageChops.subtract(mask,ImageChops.offset(mask,1,1))
    recessed=ImageChops.subtract(mask,ImageChops.offset(mask,-1,-1))
    color+=np.asarray(raised)[...,None]*.15-np.asarray(recessed)[...,None]*.18
    metal=Image.fromarray(np.uint8(np.clip(color,0,255)))
    metal.putalpha(mask)
    under=Image.new("RGBA",mask.size,(69,43,25,0))
    under.putalpha(mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.35)))
    under.alpha_composite(metal)
    return under


def ceremony_effects():
    """The two retained brass instruments for the awakening ceremony."""
    brass=SOURCE/"enamel-disk.png"
    scale=3

    def canvas(size):
        mask=Image.new("L",(size*scale,size*scale))
        return mask,ImageDraw.Draw(mask)

    def point(size,radius,degrees):
        theta=math.radians(degrees)
        return ((size/2+radius*math.cos(theta))*scale,
                (size/2+radius*math.sin(theta))*scale)

    def arc(draw,size,radius,start,end,width):
        c=size/2
        draw.arc(tuple(v*scale for v in (c-radius,c-radius,c+radius,c+radius)),
                 start,end,fill=255,width=round(width*scale))

    size=512
    mask,draw=canvas(size)
    arc(draw,size,235,0,360,7)
    arc(draw,size,207,0,360,1.5)
    for tick in range(96):
        degrees=tick*360/96
        # Cardinal marks get their own clean breathing room.
        if tick%24 in (0,1,23):
            continue
        major=tick%8==0
        draw.line([point(size,212 if major else 219,degrees),point(size,227,degrees)],
                  fill=255,width=round((2 if major else 1.25)*scale))
    for degrees in (0,90,180,270):
        theta=math.radians(degrees)
        cx,cy=point(size,231,degrees)
        # Four-point compass stars, long radial tips and short tangential tips.
        vertices=[]
        for u,v in ((18,0),(3,3),(0,10),(-3,3),(-18,0),(-3,-3),(0,-10),(3,-3)):
            vertices.append((cx+(u*math.cos(theta)-v*math.sin(theta))*scale,
                             cy+(u*math.sin(theta)+v*math.cos(theta))*scale))
        draw.polygon(vertices,fill=255)
    save("astrolabe_outer_ring",brass_instrument(mask.resize((size,size),RESAMPLE)),[brass],
         anchorNormalized=[.5,.5],layer=18,clip="behind-board",rotationDirection="clockwise",
         scaleTickCount=84,compassStarCount=4,geometry="96 divisions; 3 at each cardinal replaced by a compass star")

    size=448
    mask,draw=canvas(size)
    for radius,start,end,width in ((201,16,286,4.5),(183,196,466,3)):
        arc(draw,size,radius,start,end,width)
        # Rounded brass terminal pins make the open arcs read as instrument rails.
        for degrees in (start,end):
            cx,cy=point(size,radius-width/2,degrees)
            r=3.4*scale
            draw.ellipse((cx-r,cy-r,cx+r,cy+r),fill=255)
    # Sparse opposing constellations leave the middle fully transparent.
    for constellation in (((164,37),(174,54),(158,72),(170,92)),
                          ((168,212),(158,234),(174,251),(164,274))):
        points=[point(size,radius,degrees) for radius,degrees in constellation]
        draw.line(points,fill=180,width=2)
        for index,(cx,cy) in enumerate(points):
            r=(3.4 if index in (0,3) else 2.4)*scale
            draw.ellipse((cx-r,cy-r,cx+r,cy+r),fill=255)
    save("astrolabe_inner_arc",brass_instrument(mask.resize((size,size),RESAMPLE)),[brass],
         anchorNormalized=[.5,.5],layer=18,clip="behind-board",rotationDirection="counterclockwise",
         orbitArcCount=2,constellationDotCount=8)

def ceremony_sheen():
    # The beam leans 30 degrees from vertical (rises from lower left to upper
    # right). Alpha, not white RGB, creates the light; every edge fades to zero.
    w,h=256,512
    y,x=np.mgrid[:h,:w]
    dx,dy=x-(w-1)/2,y-(h-1)/2
    distance=dx*math.cos(math.pi/6)+dy*math.sin(math.pi/6)
    core=np.exp(-.5*(distance/21)**4)
    halo=np.exp(-.5*(distance/49)**2)
    edge=np.minimum.reduce([x/(w*.12),(w-1-x)/(w*.12),y/(h*.09),(h-1-y)/(h*.09)])
    edge=np.clip(edge,0,1)
    edge=edge*edge*(3-2*edge)
    # Interpolate the named halo and core, rather than stacking their opacity.
    # The center remains 78%, with a readable 45% amber shoulder and soft falloff.
    alpha=(.45*halo*(1-core)+.78*core)*edge
    rgb=np.array([232,168,66])+(np.array([255,240,200])-np.array([232,168,66]))*core[...,None]
    rgba=np.dstack([rgb,alpha*255]).round().astype(np.uint8)
    save("chart_sheen_sweep",Image.fromarray(rgba),[],anchorNormalized=[.5,.5],
         composite="source-over",clip="board-inner-or-return-button",layer=35,
         maxOpacity=.78,coreColor="#FFF0C8",haloColor="#E8A842",haloOpacity=.45,
         tiltDegreesFromVertical=30,transparentEdge=True)


def observatory_seal():
    """Authored organic wax relief with sampled painted grain and brass."""
    size,scale=256,3
    n=size*scale
    y,x=np.mgrid[:n,:n]/scale
    dx,dy=x-127.5,y-126
    radius=np.hypot(dx,dy)
    angle=np.arctan2(dy,dx)
    boundary=105+4*np.sin(3*angle+.6)+3*np.sin(7*angle-1)+1.5*np.sin(11*angle)
    depth=boundary-radius
    alpha=np.clip(depth*scale,0,1)
    # Matte poured wax: rolled edge, recessed die face, and painterly grain
    # from the approved paper source. No random full-image noise or plastic gloss.
    grain=np.asarray(read(SOURCE/"parchment-atlas.png").crop((160,740,840,1300)).resize((n,n),RESAMPLE))[...,:3].mean(axis=2)
    grain=(grain-grain.mean())*.24
    light=-(dx+dy)/np.maximum(radius,1)/math.sqrt(2)
    rim=np.exp(-((depth-8)/5)**2)
    lip=np.exp(-((radius-84)/3)**2)
    recess=np.exp(-((radius-78)/4)**2)
    shade=14*light+rim*(23+19*light)+lip*(8+15*light)-recess*20+grain
    rgb=np.array([171,57,37])+shade[...,None]*np.array([1,.70,.45])
    wax=Image.fromarray(np.dstack([np.clip(rgb,0,255),alpha*255]).round().astype(np.uint8))
    mask=Image.fromarray(np.uint8(alpha*255))
    shadow=Image.new("RGBA",(n,n),(71,29,19,0))
    shadow.putalpha(ImageChops.offset(mask,3*scale,4*scale).filter(ImageFilter.GaussianBlur(2*scale)).point(lambda a:round(a*.38)))
    shadow.alpha_composite(wax)
    # Raised old-brass ring and eight-point gold observatory compass rose.
    metal_mask=Image.new("L",(n,n))
    d=ImageDraw.Draw(metal_mask)
    box=lambda r:tuple(v*scale for v in (127.5-r,126-r,127.5+r,126+r))
    d.ellipse(box(74),outline=255,width=5*scale)
    d.ellipse(box(65),outline=220,width=scale)
    def pt(r,a):
        return ((127.5+r*math.cos(a))*scale,(126+r*math.sin(a))*scale)
    for i in range(8):
        a=i*math.pi/4-math.pi/2
        d.line([pt(67,a),pt(71,a)],fill=255,width=2*scale)
    points=[pt((54 if i%4==0 else 45) if i%2==0 else 19,i*math.pi/8-math.pi/2) for i in range(16)]
    d.polygon(points,fill=255)
    metal=brass_instrument(metal_mask.resize((size,size),RESAMPLE))
    # Warm upper-left facet, deeper lower-right facet; preserve sampled wear.
    facets=Image.new("RGBA",(n,n))
    fd=ImageDraw.Draw(facets)
    center=pt(0,0)
    for i in range(8):
        a=i*math.pi/4-math.pi/2
        tip=pt(54 if i%2==0 else 45,a)
        fd.polygon([center,pt(19,a-math.pi/8),tip],fill=(255,220,140,67))
        fd.polygon([center,tip,pt(19,a+math.pi/8)],fill=(80,43,17,65))
    fd.ellipse(box(7),fill=(236,184,85,255),outline=(102,63,23,255),width=scale)
    shadow=shadow.resize((size,size),RESAMPLE)
    # Compact contact shadow below the embossed metal, separate from wax.
    contact=Image.new("RGBA",(size,size),(64,25,14,0))
    contact.putalpha(ImageChops.offset(metal.getchannel("A"),1,2).filter(ImageFilter.GaussianBlur(1.1)).point(lambda a:round(a*.75)))
    shadow.alpha_composite(contact)
    shadow.alpha_composite(metal)
    shadow.alpha_composite(facets.resize((size,size),RESAMPLE))
    save("observatory_wax_seal",shadow,[SOURCE/"enamel-disk.png",SOURCE/"parchment-atlas.png"],
         anchorNormalized=[.5,.5],layer=68,logicalDiameter={"320":48,"390":58},
         lightDirection="upper-left",material="organic vermilion wax, embossed aged brass, gold eight-point observatory rose",
         starPointCount=8,clip="none",usage="completion card upper-right; keep live heading and return button clear")


def main():
    v2_only="--ceremony-v2-only" in sys.argv
    if "--ceremony-only" in sys.argv or v2_only:
        # Re-export only the selected increment; verify every retained PNG.
        previous=json.loads((UI/"manifest.json").read_text())
        for record in previous["assets"]:
            replaced=("chart_sheen_sweep","observatory_wax_seal") if v2_only else ("astrolabe_outer_ring","astrolabe_inner_arc","chart_sheen_sweep","observatory_wax_seal")
            if record["id"] in replaced:
                continue
            assert info(ROOT/record["file"])["sha256"]==record["sha256"], record["file"]
            RECORDS.append(record)
    else:
        chart_frame()
        tray_layers()
        plated_paper()
        enamel_controls()
        effects()
    if not v2_only:
        ceremony_effects()
    ceremony_sheen()
    observatory_seal()
    manifest={
        "kind":"star-chart-godot-2x-painted-raster-art",
        "coordinates":"2x texels for slice/aperture margins, top left origin; anchors normalized",
        "styleAnchor":info(ANCHOR),
        "recipe":info(Path(__file__).resolve()),
        "generationPrompts":info(SOURCE/"prompts.md"),
        "assets":RECORDS,
    }
    (UI/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
    paths=sorted({UI/a["file"].split("/")[-1] for a in RECORDS} |
                 set(SOURCE.glob("*.png")) | {Path(__file__).resolve(),SOURCE/"prompts.md",UI/"manifest.json"})
    (UI/"SHA256SUMS").write_text("".join(f"{info(p)['sha256']}  {p.relative_to(UI)}\n" for p in paths))


if __name__=="__main__":
    main()
