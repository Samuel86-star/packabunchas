"""Build editable rocket paint layers from a new, isolated ImageGen render."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED
from xml.etree.ElementTree import Element, SubElement, tostring

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT/'source-bands'/'rocket-painted.png'
TILE = (1440, 3463)
ORIGIN = (1097, 660)
CANVAS = (343, 1100)
SOURCE_X = (0, 725)
DEST_X = (1097, 1484)
SOURCE_Y = (0, 24, 239, 604, 1052, 1600, 2085, 2150, 2170)
DEST_Y = (663, 675, 784, 953, 1183, 1469, 1656, 1738, 1749)


def to_tile(image):
    warped = Image.new('RGBA', (CANVAS[0], CANVAS[1]))
    full_width = DEST_X[1] - DEST_X[0]
    for top, bottom, dest_top, dest_bottom in zip(SOURCE_Y, SOURCE_Y[1:], DEST_Y, DEST_Y[1:]):
        section = image.crop((SOURCE_X[0], top, SOURCE_X[1], bottom))
        section = section.resize((full_width, dest_bottom-dest_top), Image.Resampling.BICUBIC)
        warped.paste(section.crop((0,0,CANVAS[0],section.height)), (0,dest_top-ORIGIN[1]))
    return warped


def shape(size, box, radius=None):
    mask = Image.new('L', size)
    draw = ImageDraw.Draw(mask)
    if radius is None:
        draw.ellipse(box, fill=255)
    else:
        draw.rounded_rectangle(box, radius, fill=255)
    return mask


def isolated(base, mask):
    result = base.copy()
    result.putalpha(ImageChops.multiply(base.getchannel('A'), mask))
    return result


def repr_png(image):
    output = BytesIO()
    image.save(output, format='PNG', compress_level=6)
    return output.getvalue()


raw = Image.open(SOURCE).convert('RGBA')
assert raw.size == (725, 2170)
raw.putalpha(raw.getchannel('A').point(lambda value: 0 if value < 18 else value))
panel_mask = shape(raw.size, (147,1290,382,1541), 25)
glass_mask = shape(raw.size, (248,923,489,1168))
hatch_full = shape(raw.size, (137,1583,383,2089), 61)
hatch_interior = shape(raw.size, (161,1630,348,2060), 48)
hatch_rim = ImageChops.subtract(hatch_full, hatch_interior)

# Keep the nose like the approved ochre-red enamel and let warm reflected
# light reveal the inside of the open hatch. Neither edit leaves its part.
pixels = np.array(raw)
red_height = np.arange(235,607)
red_strength = np.minimum(np.minimum(red_height-235,607-red_height)/34,1)
red_surface = pixels[235:607,:,:3].astype(np.float32)
red_surface += red_strength[:,None,None]*np.array([-12,1,4])
pixels[235:607,:,:3] = np.rint(np.clip(red_surface,0,255)).astype('uint8')
hatch_y, hatch_x = np.ogrid[0:raw.height,0:raw.width]
falloff = np.exp(-((hatch_x-242)/152)**2-((hatch_y-1800)/260)**2)
falloff *= np.asarray(hatch_interior)/255
warm_interior = pixels[:,:,:3].astype(np.float32) + falloff[:,:,None]*np.array([64,40,17])
pixels[:,:,:3] = np.rint(np.clip(warm_interior,0,255)).astype('uint8')
raw = Image.fromarray(pixels)

# Replace animated or foreground shapes underneath their slots with nearby fresh
# enamel. The backing remains when a front plate or frame is toggled.
shell = raw.copy()
for box, donor_x, mask in [
    ((140,1280,385,1550), 387, panel_mask),
    ((131,1577,390,2100), 391, hatch_full),
]:
    x, y, right, bottom = box
    donor = raw.crop((donor_x, y, donor_x+right-x, bottom))
    shell.paste(donor, (x, y), mask.filter(ImageFilter.GaussianBlur(4)).crop(box))
ImageDraw.Draw(shell).ellipse((252,928,485,1163), fill=(46,28,16,255))

# World coordinates remain the packing tile's 2× coordinates. Sources name the
# actual layers in the OpenRaster archive.
pieces = [
    ('rocket_fixed_body', 'Fixed painted shell', to_tile(shell), (1293.75,1183.125), 10, 'rocket'),
    ('rocket_panel', 'Painted movable panel', to_tile(isolated(raw,panel_mask)), (1190,1349), 10, 'rocket'),
    ('rocket_porthole_glass', 'Amber glass, unlit', to_tile(isolated(raw,glass_mask)), (1293.75,1183.125),10,'rocket'),
    ('rocket_hatch_interior', 'Hatch interior', to_tile(isolated(raw,hatch_interior)), (1230,1614.375),10,'rocket'),
    ('occluder_hatch_frame', 'Foreground bronze frame', to_tile(isolated(raw,hatch_rim)), (1230,1481.25),30,'frame'),
]
manifest = []
for key, name, image, anchor, z, group in pieces:
    left, top, right, bottom = image.getchannel('A').getbbox()
    left = max(0,left-2)
    top = max(0,top-2)
    right = min(CANVAS[0],right+2)
    bottom = min(CANVAS[1],bottom+2)
    cropped = image.crop((left,top,right,bottom))
    x, y = ORIGIN[0]+left, ORIGIN[1]+top
    path = ROOT/(f'{key}.png' if group == 'frame' else f'paint_{key}.png')
    path.write_bytes(repr_png(cropped))
    relative = f'art/backgrounds/route/packing/{path.name}'
    manifest.append(dict(key=key,source_layers=[name],export_file=relative,
        size_px=list(cropped.size),recompose_rect_px=[x,y,*cropped.size],
        anchor_px=[round(anchor[0]-x,3),round(anchor[1]-y,3)],world_anchor_px=list(anchor),
        sha256=sha256(path.read_bytes()).hexdigest(),z_order=z,group=group))

master = Element('image',w=str(TILE[0]),h=str(TILE[1]),name='Packing rocket – painted layers 2×',version='0.0.3')
stack = SubElement(master,'stack')
merged = Image.new('RGBA',TILE)
for _,_,image,_,_,_ in pieces:
    merged.alpha_composite(image,ORIGIN)
with ZipFile(ROOT/'rocket-paint-source.ora','w',compression=ZIP_STORED) as z:
    z.writestr('mimetype','image/openraster')
    for i,((_,name,image,_,_,_),row) in enumerate(reversed(list(zip(pieces,manifest)))):
        layer_path=f'data/layer{i}.png'
        x,y,w,h=row['recompose_rect_px']
        z.writestr(layer_path,repr_png(image.crop((x-ORIGIN[0],y-ORIGIN[1],x-ORIGIN[0]+w,y-ORIGIN[1]+h))))
        SubElement(stack,'layer',{'name':name,'src':layer_path,'x':str(x),'y':str(y),'opacity':'1.0',
                                  'composite-op':'svg:src-over','visibility':'visible'})
    z.writestr('stack.xml',tostring(master,encoding='utf-8',xml_declaration=True))
    z.writestr('mergedimage.png',repr_png(merged))
    merged.thumbnail((256,256),Image.Resampling.LANCZOS)
    z.writestr('Thumbnails/thumbnail.png',repr_png(merged))
(ROOT/'rocket-paint-layers.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
