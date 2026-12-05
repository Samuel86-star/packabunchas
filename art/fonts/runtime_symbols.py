"""Copy the licensed rotation symbol into the renamed runtime subsets.

Decompose the real upstream outline and scale its geometry and advance to the
recipient em. No synthetic glyph, OS fallback or placeholder box is used.
"""
import hashlib
import json
from pathlib import Path
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent


def add_runtime_symbols(font):
    spec = json.loads((ROOT / 'runtime-symbols.json').read_text())
    data = ROOT / spec['file']
    assert hashlib.sha256(data.read_bytes()).hexdigest() == spec['sha256']
    donor = TTFont(data, recalcTimestamp=False)
    glyphs = donor.getGlyphSet()
    scale = font['head'].unitsPerEm / donor['head'].unitsPerEm
    for codepoint in spec['codepoints']:
        if codepoint in font.getBestCmap():
            continue
        old = donor.getBestCmap()[codepoint]
        name = 'runtime.uni%04X' % codepoint
        recording = DecomposingRecordingPen(glyphs)
        glyphs[old].draw(recording)
        pen = TTGlyphPen(None)
        recording.replay(TransformPen(pen, (scale, 0, 0, scale, 0, 0)))
        glyph = pen.glyph()
        font.setGlyphOrder(font.getGlyphOrder() + [name])
        font['glyf'][name] = glyph
        font['hmtx'][name] = tuple(round(value * scale) for value in donor['hmtx'][old])
        if 'vmtx' in font:
            font['vmtx'][name] = (font['head'].unitsPerEm, round(font['head'].unitsPerEm * 0.12))
        for table in font['cmap'].tables:
            if table.isUnicode():
                table.cmap[codepoint] = name
    return spec
