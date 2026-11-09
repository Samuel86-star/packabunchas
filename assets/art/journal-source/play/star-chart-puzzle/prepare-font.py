"""Reproducible design-only font subset. Usage: python prepare-font.py upstream.ttf"""
from pathlib import Path
import sys, hashlib, json
from fontTools import subset
from fontTools.ttLib import TTFont
base=Path(__file__).resolve().parent
source=Path(sys.argv[1]); expected='2d73eea94ad808999d90c0000c239a84a33b09d4bc6ab6c5b8bbf1eda8a7fc8b'
assert hashlib.sha256(source.read_bytes()).hexdigest()==expected, 'Unexpected upstream font'
text=''.join((base/f).read_text() for f in ['render.mjs','design-data.mjs'])
points=set(map(ord,text))|set(range(32,127)); font=TTFont(source); cmap=font.getBestCmap(); missing=sorted(cp for cp in points if cp>=32 and cp not in cmap)
assert not missing, f'Missing glyphs {missing}'
options=subset.Options(); options.name_IDs=['*']; options.name_legacy=True; options.name_languages=['*']; options.recalc_timestamp=False
sub=subset.Subsetter(options=options); sub.populate(unicodes=points); sub.subset(font)
output=base/'ui/journal.ttf'; font.save(output)
(base/'ui/font-source.json').write_text(json.dumps({'family':'LXGW WenKai','canvasFamily':'jigsaw-journal','license':'OFL-1.1','licenseFile':'../../../../../fonts/OFL.txt','source':'https://raw.githubusercontent.com/lxgw/LxgwWenKai/main/fonts/TTF/LXGWWenKai-Regular.ttf','sourceSha256':expected,'glyphCodepoints':sorted(cp for cp in points if cp>=32),'missing':missing,'sha256':hashlib.sha256(output.read_bytes()).hexdigest(),'bytes':output.stat().st_size},ensure_ascii=False,indent=2)+'\n')
print(f'{output}: {output.stat().st_size} bytes; missing glyphs=0')
