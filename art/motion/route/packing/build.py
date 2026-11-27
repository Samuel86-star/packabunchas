"""Deterministic packing Spine 4.2 interchange + atlas from approved layered cuts.

This does not write a native .spine project. Import the JSON in a licensed Spine
4.2 editor, save the project and re-export before claiming native delivery.
"""
from pathlib import Path
from hashlib import sha256
import json
from PIL import Image, ImageDraw, ImageChops

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[3]
SRC = ROOT / 'art/backgrounds/route/packing'
(OUT / 'images').mkdir(parents=True, exist_ok=True)
ROOT_ANCHOR = (1293.75, 1183.125)
pieces = {}
sources = []

def add(name, image, rect, source, rule='unchanged approved layer'):
    image.save(OUT / 'images' / (name + '.png'))
    pieces[name] = (image, rect)
    sources.append(dict(key=name, source=source, rule=rule, rect_px=rect,
                        sha256=sha256((OUT/'images'/(name+'.png')).read_bytes()).hexdigest()))

def load(filename):
    return Image.open(SRC / filename).convert('RGBA')

add('rocket_body', load('paint_rocket_fixed_body.png'), [1129,673,311,1068], 'rocket-paint-source.ora: Fixed painted shell')
add('hatch_interior', load('paint_rocket_hatch_interior.png'), [1180,1478,106,171], 'rocket-paint-source.ora: Hatch interior')
panel = load('paint_rocket_panel.png')
# The existing lower-right fastening head is owned by the clip, not duplicated.
clip_box = (103,103,124,126)
clip = panel.crop(clip_box)
panel.paste((0,0,0,0), clip_box)
add('panel_01',panel,[1173,1305,131,136],'rocket-paint-source.ora: Painted movable panel','clip cut removed exactly once')
add('closure_clip',clip,[1276,1408,21,23],'rocket-paint-source.ora: Painted movable panel','lower-right fastening head, source local [103,103,21,23]')
glass=load('paint_rocket_porthole_glass.png')
add('window_glass',glass,[1227,1114,134,133],'rocket-paint-source.ora: Amber glass, unlit')
# Pixel-space clipping is deliberate: Canvas runtime does not support Spine
# clipping attachments. The original glass and its reflected scenery stay intact.
warm=Image.new('RGBA',glass.size)
warm.alpha_composite(load('rocket_porthole_light.png'),(9,10))
mask=Image.new('L',glass.size)
ImageDraw.Draw(mask).ellipse((17,15,119,117),fill=255)
warm.putalpha(ImageChops.multiply(warm.getchannel('A'),ImageChops.multiply(mask,glass.getchannel('A'))))
add('window_warm',warm,[1227,1114,134,133],'rocket-source.svg: rocket_porthole_light','unscaled source light clipped to glass inner ellipse; alpha controlled by timeline (0–0.22), no outer glow')
lantern=load('berth-lantern-static.png')
# Split the existing lantern's actual central glass, retaining the bars/casing.
mask=Image.new('L',lantern.size)
ImageDraw.Draw(mask).polygon([(83,101),(94,104),(108,101),(108,119),(103,127),(87,124)],fill=255)
core=lantern.copy();core.putalpha(ImageChops.multiply(lantern.getchannel('A'),mask))
casing=lantern.copy();casing.putalpha(ImageChops.subtract(lantern.getchannel('A'),mask))
add('berth_casing',casing,[1210,213,199,203],'scene-source.ora: independent berth lantern','central light core removed; no additional static lantern draw')
add('berth_core',core,[1210,213,199,203],'scene-source.ora: independent berth lantern','central glass pixels only, opaque base')
berth_warm=Image.new('RGBA',lantern.size,(255,226,162,0));berth_warm.putalpha(mask)
add('berth_warm',berth_warm,[1210,213,199,203],'scene-source.ora: independent berth lantern','uniform warm tint only inside exact core mask, alpha 0.05–0.11')

atlas=Image.new('RGBA',(1024,2048));placements={};x=y=2;row=0
for name,(im,rect) in pieces.items():
    if x+im.width+2>atlas.width:x=2;y+=row+4;row=0
    assert y+im.height+2<=atlas.height
    atlas.alpha_composite(im,(x,y));placements[name]=(x,y,im.width,im.height)
    x+=im.width+4;row=max(row,im.height)
atlas.save(OUT/'packing_berth.png')
atlas_text='packing_berth.png\nsize: 1024,2048\nfilter: Linear,Linear\npma: false\n'
for name,(x,y,w,h) in placements.items():atlas_text+=f'{name}\n  bounds: {x},{y},{w},{h}\n'
(OUT/'packing_berth.atlas').write_text(atlas_text)

rig=dict(skeleton=dict(spine='4.2.00',fps=30,images='./images/',x=-164.75,y=-557.875,width=311,height=1528),bones=[dict(name='rocket_root')],slots=[],skins=[dict(name='default',attachments={})],animations={})
anchors=dict(rocket_root=ROOT_ANCHOR,hinge_01=(1190,1349),closure_clip=(1286.5,1419.5),berth=(1308,327))
for name in ['hinge_01','closure_clip','berth']:
    ax,ay=anchors[name];rig['bones'].append(dict(name=name,parent='rocket_root',x=ax-ROOT_ANCHOR[0],y=ROOT_ANCHOR[1]-ay))
for name,(im,rect) in pieces.items():
    bone='hinge_01' if name=='panel_01' else 'closure_clip' if name=='closure_clip' else 'berth' if name.startswith('berth_') else 'rocket_root'
    ax,ay=anchors[bone];x,y,w,h=rect
    slot=dict(name=name,bone=bone,attachment=name)
    if name=='window_warm':slot['color']='ffffff00'
    if name=='berth_warm':slot['color']='ffffff0d'
    rig['slots'].append(slot)
    rig['skins'][0]['attachments'][name]={name:dict(type='region',path=name,x=x+w/2-ax,y=ay-y-h/2,width=w,height=h)}

def alpha(keys):return {'alpha':[dict(time=f/30,value=v) for f,v in keys]}
def translate(keys):return {'translate':[dict(time=f/30,x=x,y=y) for f,x,y in keys]}
def rotate(keys):return {'rotate':[dict(time=f/30,value=v) for f,v in keys]}
rig['animations']['ambient_idle']={'slots':{
    'berth_warm':alpha([(0,.05),(54,.11),(90,.08),(138,.05),(180,.05)]),
    'window_warm':alpha([(0,.16),(54,.18),(90,.22),(138,.16),(180,.16)])}}
rig['animations']['packing_advance_module']={'bones':{
    'hinge_01':translate([(0,0,4),(4,0,4),(12,0,.5),(18,0,0)]),
    'closure_clip':{**translate([(0,0,4),(4,-1,5),(12,0,.5),(18,0,0)]),**rotate([(0,0),(4,-7),(12,-2),(18,0)])}}}
rig['animations']['packing_close_and_light']={'bones':{
    'hinge_01':translate([(0,0,4),(12,0,0),(19,0,0),(26,0,0),(34,0,0)]),
    'closure_clip':{**translate([(0,-1,5),(12,-1,1),(19,0,0),(26,0,0),(34,0,0)]),**rotate([(0,-7),(12,-7),(19,0),(26,0),(34,0)])}},
    'slots':{'window_warm':alpha([(0,0),(12,0),(19,0),(26,.16),(34,.16)])}}
rig['animations']['stable_unpowered']={'slots':{'window_warm':alpha([(0,0)]),'berth_warm':alpha([(0,.05)])}}
rig['animations']['stable_complete']={'slots':{'window_warm':alpha([(0,.16)]),'berth_warm':alpha([(0,.05)])}}
(OUT/'packing_berth.json').write_text(json.dumps(rig,indent=2)+'\n')
manifest=dict(schema=1,status='runtime-export-verified-native-pending',editor_version=None,target_editor='4.2',runtime='4.2.119',fps=30,root_anchor_px=ROOT_ANCHOR,
    native_project=None,native_blocker='No official Spine Editor installation found in /Applications, ~/Applications, PATH or Spotlight; no .spine written.',
    source_files=[dict(file='art/backgrounds/route/packing/'+n,sha256=sha256((SRC/n).read_bytes()).hexdigest()) for n in ['rocket-paint-source.ora','rocket-source.svg','scene-source.ora']],
    cuts=sources,module_contract=dict(count='caller section total, preview default 5',distance_px='20 / section total (4 for five modules)',max_travel_px=20,meaning='one confirmed first-clear advances the one source panel along its guide; no invented extra panels'),
    production_client=False,device_verified=False)
(OUT/'source-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
(OUT/'editor-version.json').write_text(json.dumps(dict(editor_version=None,interchange_version='4.2.00',runtime_version='4.2.119',native_saved=False),indent=2)+'\n')
print(json.dumps({'pieces':len(pieces),'animations':list(rig['animations']),'native_project':False}))
