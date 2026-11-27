"""PYTHONPATH=<existing-fonttools> python3 build-font.py <pinned-Noto-source>"""
from pathlib import Path
import hashlib
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[3]
source = Path(sys.argv[1])
assert hashlib.sha256(source.read_bytes()).hexdigest() == '050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9'
target = root / 'assets/art/journal-source/home/handmade/working-dock/life/dock-display.ttf'
copy = '星讯编织拼合星图陨石立交船舱拼装星港编队推荐续玩第关 0123456789'
font = TTFont(source, recalcTimestamp=False)
codes = set(map(ord, copy))
assert codes <= set(font.getBestCmap())
options = subset.Options()
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.name_languages = [0x409]
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=codes)
subsetter.subset(font)
instantiateVariableFont(font, {'wght': 600}, inplace=True)
names = {1:'Dock Display', 2:'Regular', 3:'DockDisplay-Regular-1', 4:'Dock Display Regular', 6:'DockDisplay-Regular'}
for record in font['name'].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
font.save(target)
assert set(TTFont(target).getBestCmap()) == codes
print(f'Dock Display: {len(codes)} codepoints; {target.stat().st_size} bytes')
