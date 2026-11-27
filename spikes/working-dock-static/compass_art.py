"""Re-pose the small, editable compass assembly in the approved cockpit."""
import json
from pathlib import Path
from PIL import Image

SOURCE = Path(__file__).resolve().parents[2] / 'assets/art/journal-source/loading/brass-compass'
LAYOUT = json.loads((SOURCE / 'needle/layout.json').read_text())


class Compass:
    def __init__(self):
        self.cockpit = Image.open(SOURCE / 'cockpit-title.png').convert('RGBA')
        self.dial = Image.open(SOURCE / 'needle/dial-clean.png').convert('RGBA')
        self.needle = Image.open(SOURCE / 'needle/needle.png').convert('RGBA')
        w, h = self.cockpit.size
        s = LAYOUT
        # Match the full-frame Lanczos transform, including its fractional origin.
        self.crop = (s['tileX']*w/s['plateWidth'], s['tileY']*h/s['plateHeight'],
                     (s['tileX']+s['tileWidth'])*w/s['plateWidth'],
                     (s['tileY']+s['tileHeight'])*h/s['plateHeight'])

    def assembly(self, degrees):
        rotated = self.needle if degrees == 0 else self.needle.rotate(
            -degrees, Image.Resampling.BICUBIC, center=LAYOUT['pivot'])
        return Image.alpha_composite(self.dial, rotated)

    def parked_cockpit(self):
        # The parked and moving poses both originate in the editable parts.
        # Preserve the cloth's authored coverage against the dark cabin.
        box = LAYOUT['sourceBox']
        parked = self.assembly(0)
        parked.putalpha(self.cockpit.getchannel('A').crop(box))
        cockpit = self.cockpit.copy()
        cockpit.paste(parked, tuple(box[:2]))
        return cockpit

    def tile(self, degrees):
        x, y, _, _ = LAYOUT['sourceBox']
        work = self.cockpit.copy()
        work.paste(self.assembly(degrees), (x, y))
        size = (LAYOUT['tileWidth'],LAYOUT['tileHeight'])
        return work.resize(size, Image.Resampling.LANCZOS, box=self.crop).convert('RGB')

    def sheet(self, plate):
        s = LAYOUT
        tw, th = s['tileWidth'], s['tileHeight']
        surround = Image.open(SOURCE / 'cockpit-surround.png').convert('RGBA')
        origin = (s['plateX'], s['plateY'])
        assert plate.size == (s['plateWidth'], s['plateHeight'])
        assert surround.size == (s['frameWidth'], s['frameHeight'])
        assert surround.getchannel('A').point(lambda a: 255-a).getbbox() == (
            *origin, origin[0]+plate.width, origin[1]+plate.height)
        surround.paste(plate, origin)
        cols = plate.width//tw
        count = s['maxAngle']-s['minAngle']+1
        sheet = Image.new('RGB',(surround.width,surround.height+th*((count+cols-1)//cols)))
        sheet.paste(surround,(0,0))
        for index,degree in enumerate(range(s['minAngle'],s['maxAngle']+1)):
            sheet.paste(self.tile(degree),((index%cols)*tw,surround.height+(index//cols)*th))
        return sheet
