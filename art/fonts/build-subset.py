"""Rebuild the bundled journal font: python build-subset.py /path/to/upstream.ttf.

Requires fontTools in a build-only environment. No font is installed on the OS.
"""
import hashlib
import json
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from runtime_symbols import add_runtime_symbols

root = Path(__file__).resolve().parent
source = Path(sys.argv[1])
chart = '--chart' in sys.argv[2:]
previous = json.loads((root / 'manifest.json').read_text())
assert hashlib.sha256(source.read_bytes()).hexdigest() == previous['sourceSha256'], 'Unexpected upstream font'
font = TTFont(source, recalcTimestamp=False)
symbols = add_runtime_symbols(font)
options = subset.Options()
# The explicit repertoire owns Unicode coverage, including navigation arrows.
options.bidi_closure = False
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.name_languages = [0x409]
subsetter = subset.Subsetter(options=options)
glyphs = (root / 'journal-glyphs.txt').read_text()
if chart:
    # Keep the approved chart repertoire and add the player-visible production copy.
    record_path = root / 'star-chart-puzzle/font-source.json'
    chart_record = json.loads(record_path.read_text())
    codes = set(chart_record['glyphCodepoints'])
    puzzles = json.loads((root.parent / 'source/star-chart-puzzle/cut-config.json').read_text())['puzzles']
    for puzzle in puzzles.values():
        codes.update(map(ord, puzzle['title']))
        for piece in puzzle['pieces']:
            for clue in piece['clues']:
                codes.update(map(ord, clue))
    glyphs = ''.join(map(chr, sorted(codes)))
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
target = root / ('star-chart-puzzle/journal.ttf' if chart else 'star-journal.ttf')
font.save(target)
if chart:
    checksum = hashlib.sha256(target.read_bytes()).hexdigest()
    chart_record.update(family='Star Journal', glyphCodepoints=codepoints, sha256=checksum,
                        bytes=target.stat().st_size, recipe='build-subset.py --chart')
    record_path.write_text(json.dumps(chart_record, ensure_ascii=False, indent=2) + '\n')
    sources_path = root / 'sources.json'
    sources = json.loads(sources_path.read_text())
    entry = next(f for f in sources['fonts'] if f['file'] == 'art/fonts/star-chart-puzzle/journal.ttf')
    entry.update(sha256=checksum, recipe='build-subset.py --chart: approved chart glyphs, all production titles and clues')
    sources_path.write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    print(f'Chart journal: {len(codepoints)} glyphs, {target.stat().st_size} bytes')
    sys.exit(0)
manifest = dict(previous)
manifest.update(codepoints=codepoints)
# Full-source regeneration supersedes the old one-glyph donor patch.
manifest['supplementalGlyphSources'] = [symbols]
for entry in manifest['assets']:
    if entry['file'] == target.name:
        entry.update(bytes=target.stat().st_size,
                     sha256=hashlib.sha256(target.read_bytes()).hexdigest())
sources_path = root / 'sources.json'
sources = json.loads(sources_path.read_text())
for entry in sources['fonts']:
    if entry['file'] == 'art/fonts/star-journal.ttf':
        entry['sha256'] = hashlib.sha256(target.read_bytes()).hexdigest()
        entry['recipe'] = 'build-subset.py: full pinned WenKai source; journal-glyphs.txt includes all native and WeChat runtime strings'
sources_path.write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
(root / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print(f'{len(codepoints)} glyphs, {target.stat().st_size} bytes')

# Packing Journal is preserved separately in art/source/packing/typography.
# Rebuilding this shared face must not invoke the retired Web font pipeline.
