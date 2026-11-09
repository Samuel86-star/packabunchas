"""Build the runtime Packing Journal subset from the verified LXGW source.

python build-packing-subset.py /path/to/LXGWWenKai-Regular.ttf
Production preview/font artifacts remain unchanged; this face adds current runtime copy.
"""
import hashlib
import json
from pathlib import Path
import re
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent
repo = root.parent.parent
source = Path(sys.argv[1])
production = json.loads((repo / 'assets/art/journal-source/play/packing/typography/source.json').read_text())
assert hashlib.sha256(source.read_bytes()).hexdigest() == production['sourceSha256'], 'Unexpected upstream font'
font = TTFont(source, recalcTimestamp=False)
codepoints = set(production['codepoints'])
modules = sorted((repo / 'demo').glob('packing-*.js')) + [repo / 'demo/controller.js']
for module in modules:
    codepoints.update(map(ord, re.findall(r'[\u4e00-\u9fff]', module.read_text())))
assert codepoints <= set(font.getBestCmap()), 'Upstream font is missing runtime glyphs'
options = subset.Options()
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.name_languages = [0x409]
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=codepoints)
subsetter.subset(font)
names = {1: 'Packing Journal', 2: 'Regular', 3: 'PackingJournal-Regular-1',
         4: 'Packing Journal Regular', 6: 'PackingJournal-Regular'}
for record in font['name'].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
target = root / 'packing-journal.ttf'
font.save(target)
assert set(TTFont(target).getBestCmap()) == codepoints
manifest = json.loads((root / 'manifest.json').read_text())
manifest['additionalFamilies'] = [f for f in manifest.get('additionalFamilies', []) if f['family'] != 'Packing Journal'] + [{
    'family': 'Packing Journal', 'file': target.name,
    'source': production['source'], 'sourceSha256': production['sourceSha256'],
    'provenance': 'assets/art/journal-source/play/packing/typography/source.json',
    'recipe': 'build-packing-subset.py: production codepoints plus current packing/controller Chinese copy; renamed per OFL',
    'runtimeModules': [str(module.relative_to(repo)) for module in modules],
    'codepoints': sorted(codepoints),
}]
manifest['assets'] = [a for a in manifest['assets'] if a['file'] != target.name]
manifest['assets'].append({'file': target.name, 'bytes': target.stat().st_size,
                           'sha256': hashlib.sha256(target.read_bytes()).hexdigest()})
(root / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print(f'Packing Journal: {len(codepoints)} actual glyphs, {target.stat().st_size} bytes')
