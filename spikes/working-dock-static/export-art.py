"""Export a text-free stage and a sprite atlas from the approved dock cuts."""
import json
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from shutil import copyfile

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'assets/art/journal-source/home/handmade/working-dock'
LIFE = SOURCE / 'life'
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
placements = json.loads((LIFE / 'placements.json').read_text())
cuts = json.loads((LIFE / 'source/cuts.json').read_text())
stage = Image.open(ROOT / cuts['master']).convert('RGBA')
sprites = {}


def cut(name, image, position):
    sprites[name] = (image.convert('RGBA'), position)


# Lift the original settings button so it can follow the host navigation row.
gear = stage.crop((24, 26, 106, 108))
mask = Image.new('L', gear.size)
ImageDraw.Draw(mask).rounded_rectangle((2, 2, 79, 79), radius=16, fill=255)
gear.putalpha(mask.filter(ImageFilter.GaussianBlur(0.8)))
cut('settings', gear, [24, 26])
# Resample neighbouring sky in the same window. Feather only the repair edge.
mask = Image.new('L', (105, 102))
ImageDraw.Draw(mask).rounded_rectangle((4, 4, 100, 97), radius=16, fill=255)
def lift_settings(image):
    patch = image.crop((8, 112, 113, 143)).resize(mask.size, Image.Resampling.BICUBIC)
    image.paste(patch, (13, 17), mask.filter(ImageFilter.GaussianBlur(3)))

lift_settings(stage)
foreground = Image.open(SOURCE / 'environment/sky-foreground.png').convert('RGBA')
lift_settings(foreground)
cut('window-crown', foreground.crop((0, 0, 941, 78)), [0, 0])

stage.alpha_composite(Image.open(LIFE / 'berth-clean.png'), (0, 535))
stage.alpha_composite(Image.open(LIFE / 'scene-patches.png'), tuple(placements['scene-patches.png'][:2]))

for key, data in cuts['plates'].items():
    # The label is always typeset in the client. Group the three static cuts.
    frame_name = 'plates/' + key + '-frame.png'
    x, y = placements[frame_name][:2]
    frame = Image.open(LIFE / frame_name).convert('RGBA')
    for part in ['preview', 'icon']:
        name = 'plates/' + key + '-' + part + '.png'
        px, py = placements[name][:2]
        frame.alpha_composite(Image.open(LIFE / name), (px - x, py - y))
    cut(key, frame, [x, y])
    name = 'plates/' + key + '-rim.png'
    alpha = Image.open(LIFE / name).getchannel('A')
    rim = Image.new('RGBA', alpha.size, '#d4a969')
    rim.putalpha(alpha)
    cut(key + '-rim', rim, placements[name][:2])
cut('recommend', Image.open(LIFE / 'recommend-blank.png'), placements['recommend-blank.png'][:2])
cut('continue', Image.open(SOURCE / 'hero/continue-tag.png'), [569, 1398])

# Pack with a transparent gutter so bilinear sampling cannot pick up a neighbour.
atlas = Image.new('RGBA', (1024, 2048))
regions = {}
x = y = row = 2
for name, (image, position) in sorted(sprites.items(), key=lambda item: -item[1][0].height):
    if x + image.width + 2 > atlas.width:
        x, y, row = 2, y + row + 4, 0
    atlas.alpha_composite(image, (x, y))
    regions[name] = [x, y, image.width, image.height, *position]
    x += image.width + 4
    row = max(row, image.height)
atlas.crop((0, 0, atlas.width, y + row + 2)).save(OUT / 'parts.png', optimize=True)
(OUT / 'layout.js').write_text('module.exports=' + json.dumps({
    'regions': regions, 'plates': {k: {p: v[p] for p in ('label','rect','title','color')} for k, v in cuts['plates'].items()}
}, ensure_ascii=False) + ';\n')
# Sample the same 96 pixels of sky overscan as the live camera at t=0.
# The window crown is transparent and stretches independently in both paths.
crown_h, water_h = 240, 218
crown = Image.open(SOURCE / 'environment/sky-depth.png').convert('RGB').crop((96, 0, 1037, crown_h))
# Sample open water, away from both stone banks and the buoy.
water = stage.crop((203,1535,546,1669)).convert('RGB').resize((941,water_h),Image.Resampling.BICUBIC)
# Transfer the broad shoreline illumination into the extended texture, so it
# continues through the frame edge without a horizontal change in exposure.
base = water.crop((0,0,941,1)).resize((941,17)).filter(ImageFilter.GaussianBlur(8)).crop((0,8,941,9))
edge = stage.crop((0,1671,941,1672)).convert('RGB').resize((941,17)).filter(ImageFilter.GaussianBlur(8)).crop((0,8,941,9))
lift, dim = ImageChops.subtract(edge,base), ImageChops.subtract(base,edge)
for y in range(water_h):
    row = water.crop((0,y,941,y+1))
    row = ImageChops.subtract(ImageChops.add(row,lift),dim)
    seam = stage.crop((0,1671-min(y,24),941,1672-min(y,24))).convert('RGB')
    row = Image.blend(seam,row,min(1,y/52))
    water.paste(Image.blend(row,Image.new('RGB',row.size,'#132933'),.28*y/water_h),(0,y))
margins = Image.new('RGB',(941,crown_h+water_h))
margins.paste(crown,(0,0));margins.paste(water,(0,crown_h))
margins.save(OUT / 'margins.jpg',quality=92,subsampling=0)
stage.convert('RGB').save(OUT / 'stage.jpg',quality=94,subsampling=0)
copyfile(ROOT / 'assets/art/journal-source/loading/brass-compass/dock-rest.jpg', OUT / 'rest.jpg')
