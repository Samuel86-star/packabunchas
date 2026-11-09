"""Build-only packing font supplement. Existing shared font is never rewritten."""
import hashlib,json,sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
root=Path(__file__).resolve().parents[6]
out=Path(__file__).resolve().parent
base=json.loads((root/'assets/fonts/manifest.json').read_text())
source=Path(sys.argv[1]); source_sha=hashlib.sha256(source.read_bytes()).hexdigest()
assert source_sha==base['sourceSha256'],'Use the exact licensed upstream font already recorded by this project'
codes=set(base['codepoints'])|set(map(ord,'顿结铜外色游戏消紫门拢见它怎样邻铭牌如层求'))
font=TTFont(source,recalcTimestamp=False);opts=subset.Options();opts.name_IDs=[0,1,2,3,4,5,6,13,14];opts.name_languages=[0x409]
s=subset.Subsetter(options=opts);s.populate(unicodes=codes);s.subset(font)
names={1:'Packing Journal',2:'Regular',3:'PackingJournal-Regular-1',4:'Packing Journal Regular',6:'PackingJournal-Regular'}
for r in font['name'].names:
 if r.nameID in names:r.string=names[r.nameID].encode(r.getEncoding())
assert codes<=set(font.getBestCmap())
font.save(out/'packing-journal.ttf')
(out/'source.json').write_text(json.dumps({'family':'Packing Journal','source':base['source'],'sourceSha256':source_sha,'license':'OFL-1.1','licenseFile':'assets/fonts/OFL.txt','recipe':'base shared font codepoints plus actual preview missing glyphs; renamed per OFL','addedCharacters':''.join(chr(c) for c in sorted(codes-set(base['codepoints']))),'codepoints':sorted(codes),'status':'derived font, not user/device approved'},ensure_ascii=False,indent=2)+'\n')
print('Packing font',len(codes),'glyphs;', (out/'packing-journal.ttf').stat().st_size,'bytes')
