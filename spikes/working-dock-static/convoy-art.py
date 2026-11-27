"""Package clean existing workbench parts; all labels, cells and routes stay live."""
import sys
from zipfile import ZipFile
from pathlib import Path
from PIL import Image
source=Path(__file__).resolve().parents[2]/'assets/art/journal-source/starport-convoy'
out=Path(sys.argv[1]);out.mkdir(parents=True, exist_ok=True)
with ZipFile(source/'c24-preview/c24-layout-390.ora') as archive:
    def layer(number):
        return Image.open(archive.open(f'data/layer{number:02d}.png')).convert('RGBA')
    layer(13).convert('RGB').save(out/'sky.jpg',quality=92)
    layer(4).crop((0,0,378,86)).save(out/'paper.png')
    layer(11).save(out/'frame.png')
    # Sample a single unmarked felt square. Tile it under independently drawn rails.
    layer(10).crop((13,13,44,44)).save(out/'felt.png')
for name in ['boat-1','boat-2','exit-portal']:
    im=Image.open(source/'c24-preview'/f'{name}.png');im.thumbnail((120,120));im.save(out/(name+'.png'))
im=Image.open(source/'runtime/cargo-crate.webp');im.thumbnail((104,104));im.save(out/'crate.png')
