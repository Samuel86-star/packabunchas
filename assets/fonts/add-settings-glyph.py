"""Add the settings label's missing 态 from the existing, same-source OFL subset.

python add-settings-glyph.py (build-only fontTools; no network or font install).
A later full build-subset.py rebuild includes this character via journal-glyphs.txt.
"""
import copy
import hashlib
import json
from pathlib import Path
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent
repo = root.parent.parent
manifest_path = root / 'manifest.json'
manifest = json.loads(manifest_path.read_text())
source_path = 'assets/art/journal-source/play/bridge-workshop/production/bridge-journal.ttf'
source_spec = next(item for item in json.loads((repo / 'assets/art/journal-source/play/bridge-workshop/manifest.json').read_text())['fonts'] if item['path'] == source_path)
assert source_spec['sourceSha256'] == manifest['sourceSha256'], 'Different upstream font'
assert source_spec['license'] == manifest['license'] == 'OFL-1.1'
source_data = (repo / source_path).read_bytes()
assert hashlib.sha256(source_data).hexdigest() == source_spec['sha256'], 'Stale donor font'
source = TTFont(repo / source_path, recalcTimestamp=False)
target_path = root / 'star-journal.ttf'
target = TTFont(target_path, recalcTimestamp=False)
assert source['head'].unitsPerEm == target['head'].unitsPerEm
codepoint = ord('态')
if codepoint not in target.getBestCmap():
    old = source.getBestCmap()[codepoint]
    # The verified donor is a standalone contour: no renamed component or
    # shaping dependency can accidentally pull in unrelated font data.
    assert not source['glyf'][old].isComposite()
    name = 'settings.uni6001'
    assert name not in target.getGlyphOrder()
    target.setGlyphOrder(target.getGlyphOrder() + [name])
    target['glyf'][name] = copy.deepcopy(source['glyf'][old])
    target['hmtx'][name] = source['hmtx'][old]
    if 'vmtx' in target:
        target['vmtx'][name] = source['vmtx'][old]
    for table in target['cmap'].tables:
        if table.isUnicode():
            table.cmap[codepoint] = name
    target.save(target_path)
glyphs_path = root / 'journal-glyphs.txt'
glyphs = glyphs_path.read_text()
if '态' not in glyphs:
    glyphs_path.write_text(glyphs + '态')
manifest['codepoints'] = sorted(TTFont(target_path).getBestCmap())
manifest['supplementalGlyphSources'] = [{
    'file': source_path, 'sha256': source_spec['sha256'],
    'sourceSha256': source_spec['sourceSha256'], 'license': 'OFL-1.1',
    'codepoints': [codepoint], 'recipe': 'add-settings-glyph.py: copy standalone outline and metrics from same-upstream Bridge Journal',
}]
entry = next(item for item in manifest['assets'] if item['file'] == target_path.name)
entry.update(bytes=target_path.stat().st_size, sha256=hashlib.sha256(target_path.read_bytes()).hexdigest())
manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
print(f'Star Journal: {len(manifest["codepoints"])} glyphs, {target_path.stat().st_size} bytes')
