"""Rebuild the bundled journal font: python build-subset.py /path/to/upstream.ttf.

Requires fontTools in a build-only environment. No font is installed on the OS.
"""
import hashlib
import json
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent
source = Path(sys.argv[1])
font = TTFont(source, recalcTimestamp=False)
options = subset.Options()
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.name_languages = [0x409]
subsetter = subset.Subsetter(options=options)
glyphs = (root / 'journal-glyphs.txt').read_text()
subsetter.populate(text=glyphs)
subsetter.subset(font)
# This modified native font uses a new family, respecting upstream reserved names.
names = {1: 'Star Journal', 2: 'Regular', 3: 'StarJournal-Regular-1',
         4: 'Star Journal Regular', 6: 'StarJournal-Regular'}
for record in font['name'].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
codepoints = sorted(font.getBestCmap())
assert all(ord(char) in codepoints for char in glyphs), 'Missing journal glyphs'
target = root / 'star-journal.ttf'
font.save(target)
previous = json.loads((root / 'manifest.json').read_text())
manifest = {
    'family': 'Star Journal', 'file': target.name,
    'source': 'https://raw.githubusercontent.com/lxgw/LxgwWenKai/main/fonts/TTF/LXGWWenKai-Regular.ttf',
    'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
    'license': 'OFL-1.1', 'codepoints': codepoints,
    'additionalFamilies': [f for f in previous.get('additionalFamilies', []) if f['family'] != 'Packing Journal'],
    'assets': [a for a in previous['assets'] if a['file'] not in ['star-journal.ttf', 'packing-journal.ttf', 'OFL.txt']] + [{'file': file.name, 'bytes': len(file.read_bytes()),
                'sha256': hashlib.sha256(file.read_bytes()).hexdigest()}
               for file in [target, root / 'OFL.txt']],
}
(root / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print(f'{len(codepoints)} glyphs, {target.stat().st_size} bytes')

# Keep both shipped faces and their accounting in a common-font rebuild.
import subprocess
subprocess.run([sys.executable, str(root / 'build-packing-subset.py'), str(source)], check=True)
