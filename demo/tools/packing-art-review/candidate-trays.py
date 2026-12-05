"""Compose independently rendered editable artboards; reject runtime capture inputs."""
import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser()
parser.add_argument('--artboards', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
a = parser.parse_args()
report = json.loads((a.artboards / 'artboards.json').read_text())
assert report['kind'] == 'independent-static-artboard' and not report['failures']
spec = json.loads(Path(__file__).with_suffix('.json').read_text())
font_path = '/System/Library/Fonts/Hiragino Sans GB.ttc'
font = ImageFont.truetype(font_path, 26)
small = ImageFont.truetype(font_path, 22)
width, y = 1492, 116
prepared = []
for state in spec['states']:
    images = [Image.open(a.artboards / f"{state['key']}-{w}.png").convert('RGBA') for w in (320,390)]
    prepared.append((state['title'], images, y))
    y += 56 + max(im.height for im in images) + 28
sheet = Image.new('RGB', (width,y), '#f4eee3')
draw = ImageDraw.Draw(sheet)
draw.text((24,20), '船舱候船口袋 · 双尺寸独立静态美术稿', font=font, fill='#4b3928')
draw.text((24,58), '320×568（左）／390×844（右）；局部2×；可编辑画板直接绘制生产素材，非运行截图。', font=small, fill='#735e49')
for title, images, top in prepared:
    draw.text((24,top),title,font=font,fill='#4b3928')
    for im,x in zip(images,(24,688)):
        sheet.paste(im,(x,top+50),im)
a.output.parent.mkdir(parents=True,exist_ok=True)
sheet.save(a.output)
print(f'{a.output}: {sheet.width}×{sheet.height}')
