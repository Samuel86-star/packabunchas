"""Export the compact startup plate from the registered production artwork."""
import json
from pathlib import Path
import sys

from PIL import Image


root = Path(__file__).resolve().parents[2]
dest = Path(sys.argv[1])
dest.mkdir(exist_ok=True)
home = root / 'art/backgrounds/home'
layout = json.loads((home / 'lobby-master.json').read_text())
size = (layout['canvas']['width'], layout['canvas']['height'])
if size != (1440, 3312) or layout['core'] != {'x': 0, 'y': 352, 'width': 1440, 'height': 2560}:
    raise ValueError('Loading and the home master must share the same core frame')
with Image.open(home / layout['image']) as image:
    scene = image.convert('RGBA')
with Image.open(root / 'art/backgrounds/loading/arrival-surround.png') as surround:
    if scene.size != size or surround.size != size or surround.getchannel('A').getextrema() != (0, 255):
        raise ValueError('Loading surround must use the home canvas and a transparent porthole')
    for lamp in ((497, 1597), (900, 1597)):
        if surround.getpixel(lamp)[3] != 0:
            raise ValueError('Loading surround covers an arrival lamp')
    plate = Image.alpha_composite(scene, surround.convert('RGBA')).convert('RGB')
    plate.resize((960, 2208), Image.Resampling.LANCZOS).save(
        dest / 'porthole.jpg', quality=93, subsampling=0, optimize=True
    )

ui = root / 'art/ui/loading'
for name in ('retry.png', 'retry-disabled.png'):
    with Image.open(ui / name) as button:
        if button.size != (724, 191) or button.getchannel('A').getextrema() != (0, 255):
            raise ValueError(f'{name} must be a transparent 2× loading button')
        button.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(dest / name, optimize=True)
(dest / 'track.png').write_bytes((ui / 'progress-track.png').read_bytes())
(dest / 'muted.png').unlink(missing_ok=True)
