"""Build the minimal OFL donor: python build-runtime-symbols.py NotoSansMath-Regular.ttf."""
import hashlib
import json
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent
source = Path(sys.argv[1])
sha = hashlib.sha256(source.read_bytes()).hexdigest()
expected = '3f495fe933c06786e4d5f6d86b8ee70b6753a68ee3b9d87528726de0f6e2c47d'
assert sha == expected, 'Unexpected upstream symbol font'
assert hashlib.sha256((root / 'runtime-symbols-OFL.txt').read_bytes()).hexdigest() == '403a95275b469061b7d4371c328e0ada3bc7d63328abe2e88aad5cd243b2fe21', 'Unexpected upstream license'
font = TTFont(source, recalcTimestamp=False)
options = subset.Options()
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=[0x21bb])
subsetter.subset(font)
assert 0x21bb in font.getBestCmap()
names = {1: 'Star Runtime Symbols', 2: 'Regular', 3: 'StarRuntimeSymbols-Regular-1', 4: 'Star Runtime Symbols Regular', 6: 'StarRuntimeSymbols-Regular'}
for record in font['name'].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
file = root / 'runtime-symbols.ttf'
font.save(file)
spec = {'file': file.name, 'sha256': hashlib.sha256(file.read_bytes()).hexdigest(),
        'source': 'https://raw.githubusercontent.com/google/fonts/main/ofl/notosansmath/NotoSansMath-Regular.ttf',
        'sourceSha256': sha, 'sourceFamily': 'Noto Sans Math', 'license': 'OFL-1.1',
        'licenseFile': 'runtime-symbols-OFL.txt',
        'licenseSource': 'https://raw.githubusercontent.com/google/fonts/main/ofl/notosansmath/OFL.txt',
        'licenseSha256': hashlib.sha256((root / 'runtime-symbols-OFL.txt').read_bytes()).hexdigest(),
        'codepoints': [0x21bb], 'recipe': 'build-runtime-symbols.py; runtime_symbols.py decomposes and scales the original contour into the renamed runtime fonts'}
(root / 'runtime-symbols.json').write_text(json.dumps(spec, ensure_ascii=False, indent=2) + '\n')
