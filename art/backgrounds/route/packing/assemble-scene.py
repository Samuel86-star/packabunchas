from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED
from xml.etree.ElementTree import Element, SubElement, tostring

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

root = Path('art/backgrounds/route/packing')
W, H = 1440, 3463
resample = Image.Resampling.BICUBIC
bands = [
    ('dock-north', [0, 352, 542, 634, 737, 1024], [0, 323, 506, 592, 687, 913]),
    ('dock-mid-north', [0, 70, 672, 1024], [826, 899, 1474, 1786]),
    ('dock-mid-south', [0, 239, 381, 550, 665, 934, 1024], [1707, 1932, 2070, 2221, 2346, 2631, 2701]),
    ('dock-south', [0, 164, 1024], [2569, 2711, 3463]),
]
orig_x = [0, 104, 400, 1128, 1170, 1488, 1536]
reg_x = [0, 94, 375, 1050, 1095, 1398, 1440]

def resize_axes(src, old, new, horizontal):
    span = src.height if horizontal else src.width
    out = Image.new('RGB', (new[-1], span) if horizontal else (span, new[-1]))
    for a, b, x, y in zip(old, old[1:], new, new[1:]):
        crop = src.crop((a, 0, b, span) if horizontal else (0, a, span, b))
        crop = crop.resize((y - x, span) if horizontal else (span, y-x), resample)
        out.paste(crop, (x, 0) if horizontal else (0, x))
    return out

def silhouette(box, radius=0, feather=0):
    w, h = box
    mask = Image.new('L', box)
    if feather:
        guard = feather * 2
        ImageDraw.Draw(mask).rounded_rectangle((guard, guard, w-guard-1, h-guard-1), radius, fill=255)
        return mask.filter(ImageFilter.GaussianBlur(feather))
    mask.paste(255, (0,0,w,h))
    return mask

def smooth(x):
    x = np.clip(x, 0, 1)
    return x*x*(3-2*x)

def png(im):
    data = BytesIO()
    im.save(data, format='PNG', compress_level=6)
    return data.getvalue()

scene = Image.new('RGB', (W, H))
for i, (name, oy, dy) in enumerate(bands):
    with Image.open(root/'source-bands'/f'{name}.png') as file:
        assert file.size == (1536, 1024)
        aligned_width = resize_axes(file.convert('RGB'), orig_x, reg_x, True)
        aligned = resize_axes(aligned_width, oy, [v-dy[0] for v in dy], False)
    if i == 3:
        # The two native bands overlap at the cart and tool rack. Keep the
        # entire objects from band 3 and register only clear paint beneath
        # them from band 4 so no semi-transparent cargo is repeated.
        for left,right,start,pivot in [(94,375,2530,2711), (1095,W,2498,2681)]:
            material = aligned_width.crop((left,0,right,aligned_width.height))
            cleared = resize_axes(material, oy, [0,pivot-start,H-start], False)
            aligned.paste(cleared.crop((0,dy[0]-start,right-left,H-start)), (left,0))
    if not i:
        scene.paste(aligned, (0, 0))
        continue
    overlap = bands[i-1][2][-1] - dy[0]
    shift = np.zeros((1, W), dtype=float)
    if i == 1:
        shift[0,94:360] = -overlap*.27
    t = smooth((np.arange(aligned.height).reshape(-1,1)-shift)/overlap)
    if i == 3:
        rows = np.arange(dy[0],H)
        t[:,94:375] = smooth((rows-2612)/40)[:,None]
        cart_edge = smooth((np.arange(94,375)-218)/26)
        t[:,94:375] = t[:,94:375]*(1-cart_edge) + smooth((rows-2647)/24)[:,None]*cart_edge
        t[:,1095:] = smooth((rows-2685)/16)[:,None]
    a = Image.fromarray(np.rint(t*255).astype('uint8'))
    scene.paste(aligned, (0, dy[0]), a)

# A contiguous run of newly painted, prop-free material bridges the wrap.
# The two halves remain adjacent rows of the same 2× painted section.
blend = 105
strip = scene.crop((0, 3192-blend, W, 3192+blend))
top = Image.fromarray(np.repeat(np.rint((1-smooth((np.arange(blend)+.5)/blend))*255).astype('uint8')[:,None], W, 1))
scene.paste(strip.crop((0,blend,W,2*blend)), (0,0), top)
scene.paste(strip.crop((0,0,W,blend)), (0,H-blend), top.transpose(Image.Transpose.FLIP_TOP_BOTTOM))

# Match the warm paver layer to its approved muted terracotta. Brass, props,
# water, and the steel berth keep their independently painted colors.
paver_box = (390, 0, 1041, H)
paver = np.asarray(scene.crop(paver_box), dtype=np.float32)
paint_center = np.array([162, 116, 103], dtype=np.float32)
raw_center = np.array([170, 108, 86], dtype=np.float32)
brush_contrast = np.array([.66, .75, .67], dtype=np.float32)
repainted = np.rint(np.clip(paint_center + (paver - raw_center) * brush_contrast, 0, 255)).astype('uint8')
paint_falloff = np.minimum(np.arange(paver.shape[1]), np.arange(paver.shape[1])[::-1])
paint_alpha = np.repeat(np.rint(smooth(paint_falloff/10)*255).astype('uint8')[None,:],H,0)
scene.paste(Image.fromarray(repainted), (paver_box[0], 0), Image.fromarray(paint_alpha))

# Store the loose berth lantern on its own layer. The left shore lanterns are fixed.
lamp_rect = (1210, 213, 199, 203)
lx, ly, lw, lh = lamp_rect
lamp = scene.crop((lx,ly,lx+lw,ly+lh)).convert('RGBA')
lamp.putalpha(silhouette((lw,lh), radius=31, feather=8))
lamp.save(root/'berth-lantern-static.png')
repair = scene.crop((lx,1220,lx+lw,1220+lh))
scene.paste(repair, (lx,ly), silhouette((lw,lh), radius=30, feather=8))

# Dedicated clear replacements are removed from the lower stack. They recompose once,
# at the same native pixel coordinates, in both the editable source and the export.
backfills = {
    'backfill_berth': (1095, 686, 302, 1067),
    'backfill_railbed': (1050, 1753, 347, 302),
}
cutout_names = {
    'backfill_berth': 'Empty berth steel and rivets',
    'backfill_railbed': 'Lower rail bed and ramp contact',
}
background_layers = []
regions = [(0,94,'Left canal and warm reflections'),(94,375,'Stone quay and fixed fixtures'),
           (375,1050,'Warm paver aisle'),(1050,W,'Petrol steel berth and retained props')]
for left,right,name in regions:
    part = scene.crop((left,0,right,H)).convert('RGBA')
    mask = Image.new('L', part.size, 255)
    for x,y,w,h in backfills.values():
        start, end = max(left,x),min(right,x+w)
        if start<end: mask.paste(0,(start-left,y,end-left,y+h))
    part.putalpha(mask)
    background_layers.append((name, left, 0, part, True))

for key,(x,y,w,h) in backfills.items():
    img = Image.new('RGBA', (w+2,h+2))
    img.alpha_composite(scene.crop((x,y,x+w,y+h)).convert('RGBA'), (1,1))
    img.save(root/f'{key}.png')
    background_layers.append((cutout_names[key], x-1,y-1,img,True))
background_layers.append(('Loose berth lantern static reference', lx,ly,lamp,False))

export = Image.new('RGBA',(W,H))
for name,x,y,im,visible in background_layers:
    if visible: export.alpha_composite(im, (x,y))
assert export.getchannel('A').getextrema()==(255,255)
export = export.convert('RGB')
export.save(root/'scene_tile.png')
master = Element('image', w=str(W),h=str(H),name='Packing route – empty dock 2×', version='0.0.3')
stack = SubElement(master,'stack')
with ZipFile(root/'scene-source.ora','w',compression=ZIP_STORED) as z:
    z.writestr('mimetype','image/openraster')
    for i,(name,x,y,im,visible) in enumerate(reversed(background_layers)):
        path=f'data/layer{i}.png'
        z.writestr(path,png(im))
        SubElement(stack,'layer',{'name':name,'src':path,'x':str(x),'y':str(y),'opacity':'1.0',
                                    'composite-op':'svg:src-over','visibility':'visible' if visible else 'hidden'})
    z.writestr('stack.xml',tostring(master,encoding='utf-8',xml_declaration=True))
    z.writestr('mergedimage.png',png(export))
    thumb=export.copy()
    thumb.thumbnail((256,256),Image.Resampling.LANCZOS)
    z.writestr('Thumbnails/thumbnail.png',png(thumb))
