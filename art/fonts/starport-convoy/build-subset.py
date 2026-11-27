"""Build only this game's font; never change the main game's font or glyph list."""
from pathlib import Path
import hashlib
import json
import re
import shutil
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
root = Path(__file__).resolve().parents[3]
source = Path(sys.argv[1])
font = TTFont(source, recalcTimestamp=False)
cmap = font.getBestCmap()
# Preserve the approved repertoire independently of the retired Web client.
previous = json.loads((root/'art/fonts/starport-convoy/manifest.json').read_text())
texts = ''.join(chr(codepoint) for codepoint in previous['codepoints'])
cjk = set(map(ord, re.findall('[\u4e00-\u9fff]', texts)))
assert cjk <= set(cmap), 'Upstream font is missing required Chinese glyphs'
codepoints = cjk | set(range(32,127)) | (set(map(ord, texts)) & set(cmap) & set(range(127,0x4000)))
options = subset.Options()
options.name_IDs = [0,1,2,3,4,5,6,13,14]
options.name_languages = [0x409]
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=codepoints)
subsetter.subset(font)
names = {1:'Starport Journal',2:'Regular',3:'StarportJournal-Regular-1',4:'Starport Journal Regular',6:'StarportJournal-Regular'}
for record in font['name'].names:
    if record.nameID in names: record.string = names[record.nameID].encode(record.getEncoding())
output = root/'art/fonts/starport-convoy'
output.mkdir(parents=True, exist_ok=True)
font.save(output/'starport-journal.ttf')
shutil.copyfile(root/'art/fonts/OFL.txt',output/'OFL.txt')
manifest = {'family':'Starport Journal','source':'https://raw.githubusercontent.com/lxgw/LxgwWenKai/main/fonts/TTF/LXGWWenKai-Regular.ttf','sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'license':'OFL-1.1','codepoints':sorted(font.getBestCmap()),'assets':[]}
for name in ['starport-journal.ttf','OFL.txt']:
    data=(output/name).read_bytes()
    manifest['assets'].append({'file':name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
(output/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print(f'{len(manifest["codepoints"])} glyphs, {manifest["assets"][0]["bytes"]} bytes')
