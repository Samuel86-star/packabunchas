"""Build Storybook Display from the pinned, OFL-licensed Noto Serif SC source.

python build-storybook-subset.py /path/to/NotoSerifSC[wght].ttf
Uses build-only fontTools. Never installs a system font or changes body fonts.
"""
import hashlib
import json
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from runtime_symbols import add_runtime_symbols
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parent
source = Path(sys.argv[1])
source_sha = '050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9'
commit = '86aced91de05cd4f96a06838124cca45be337b2b'
license_sha = '5e0da210fb04058a8c0087985d2d456b931c2579811a49655721d3cf0c36b6d6'
assert hashlib.sha256((root / 'storybook-OFL.txt').read_bytes()).hexdigest() == license_sha, 'Unexpected upstream license'
assert hashlib.sha256(source.read_bytes()).hexdigest() == source_sha, 'Unexpected upstream font'
font = TTFont(source, recalcTimestamp=False)
codes = set(map(ord, (root / 'storybook-glyphs.txt').read_text().replace('\n', '')))
assert codes - {0x21bb} <= set(font.getBestCmap()), 'Upstream font is missing display glyphs'
options = subset.Options()
# Do not silently add the RTL mirror of a listed navigation arrow.
options.bidi_closure = False
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.name_languages = [0x409]
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=codes)
subsetter.subset(font)
# Bake the selected comparison weight into a static TTF for wx.loadFont.
# The existing regular-face API uses these real outlines without faux bold.
instantiateVariableFont(font, {'wght': 600}, inplace=True)
assert 'fvar' not in font
symbols = add_runtime_symbols(font)
names = {1: 'Storybook Display', 2: 'Regular', 3: 'StorybookDisplay-Regular-1',
         4: 'Storybook Display Regular', 6: 'StorybookDisplay-Regular'}
for record in font['name'].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
# Both the approved chart path and the existing shared UI path deliver this face.
target = root / 'storybook-display-runtime.ttf'
font.save(target)
chart_target = root / 'storybook-display.ttf'
chart_target.write_bytes(target.read_bytes())
assert set(TTFont(target).getBestCmap()) == codes
manifest = json.loads((root / 'manifest.json').read_text())
manifest['additionalFamilies'] = [f for f in manifest.get('additionalFamilies', []) if f['family'] != 'Storybook Display'] + [{
    'family': 'Storybook Display', 'file': target.name,
    'source': f'https://raw.githubusercontent.com/google/fonts/{commit}/ofl/notoserifsc/NotoSerifSC%5Bwght%5D.ttf',
    'sourceSha256': source_sha, 'upstreamCommit': commit,
    'sourceFamily': 'Noto Serif SC', 'sourceWeight': 600,
    'license': 'OFL-1.1', 'licenseFile': 'art/fonts/storybook-OFL.txt',
    'licenseSource': f'https://raw.githubusercontent.com/google/fonts/{commit}/ofl/notoserifsc/OFL.txt',
    'licenseSha256': license_sha,
    'glyphsFile': 'art/fonts/storybook-glyphs.txt',
    'recipe': 'build-storybook-subset.py: Noto Serif SC wght=600 static instance; all runtime non-ASCII strings and printable ASCII; renamed per OFL; body text remains WenKai',
    'codepoints': sorted(codes), 'supplementalGlyphSources': [symbols],
}]
files = [target, chart_target, root / 'storybook-OFL.txt']
manifest['assets'] = [a for a in manifest['assets'] if a['file'] not in [p.name for p in files]]
manifest['assets'] += [{'file': p.name, 'bytes': p.stat().st_size,
                       'sha256': hashlib.sha256(p.read_bytes()).hexdigest()} for p in files]
(root / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print(f'Storybook Display: {len(codes)} actual glyphs, {target.stat().st_size} bytes')

sources_path = root / 'sources.json'
sources = json.loads(sources_path.read_text())
runtime_path = 'art/fonts/storybook-display-runtime.ttf'
sources['fonts'] = [entry for entry in sources['fonts'] if entry['file'] != runtime_path]
sources['fonts'].append({'file': runtime_path, 'sha256': hashlib.sha256(target.read_bytes()).hexdigest(),
                        'license': 'OFL-1.1', 'licenseFile': 'art/fonts/storybook-OFL.txt',
                        'recipe': 'build-storybook-subset.py: pinned Noto Serif SC wght=600; current player-facing text'})
next(entry for entry in sources['fonts'] if entry['file'] == 'art/fonts/storybook-display.ttf')['sha256'] = hashlib.sha256(chart_target.read_bytes()).hexdigest()
sources_path.write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
