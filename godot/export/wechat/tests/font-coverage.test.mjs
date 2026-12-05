import test from 'node:test';
import {PACKING_CAMPAIGN} from '../../../source/packing-campaign.js';
import {BRIDGE_LEVELS} from '../../../source/phase-one/bridge-levels.js';
import {SIGNAL_LEVELS} from '../../../source/phase-one/signal-levels.js';
import {LEVELS as CONVOY_LEVELS} from '../../../source/starport-convoy/levels.js';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {readCmap, requiredCharacters, sourceFiles, validateFontCoverage} from '../font-coverage.mjs';
const repo = path.resolve(import.meta.dirname, '../../../..');
const font = readFileSync(path.join(repo, 'art/fonts/star-journal.ttf'));

test('real shared cmap covers native, catalogs and WeChat-only runtime strings', () => {
  const project = path.join(repo, 'godot');
  const result = validateFontCoverage(project, sourceFiles(path.join(project, 'export/wechat/source')));
  const needed = requiredCharacters(project, sourceFiles(path.join(project, 'export/wechat/source')));
  const catalogs = [...PACKING_CAMPAIGN.levels, ...BRIDGE_LEVELS, ...SIGNAL_LEVELS, ...CONVOY_LEVELS];
  for (const level of catalogs) {
    const copy = JSON.stringify([level.title, level.instruction, level.hints, level.opening]);
    for (const char of copy) {
      if (char.codePointAt(0) > 127) assert.ok(needed.has(char.codePointAt(0)), level.localId + ': ' + char);
    }
  }
  assert.equal(result.covered, result.required);
  for (const char of '设置未能保存取消前往陨石立交星港编队') assert.ok(readCmap(font).has(char.codePointAt(0)), char);
});

test('gate fails for new unsupported runtime text even if a manifest claims coverage', () => {
  const project = mkdtempSync(path.join(os.tmpdir(), 'packabunchas-font-gate-'));
  try {
    mkdirSync(path.join(project, 'assets'));
    writeFileSync(path.join(project, 'assets/star-journal.ttf'), font);
    writeFileSync(path.join(project, 'assets/storybook-display.ttf'), font);
    writeFileSync(path.join(project, 'assets/manifest.json'), JSON.stringify({codepoints: [0x9f98]}));
    writeFileSync(path.join(project, 'scene.gd'), '# "龘" is not displayed\nvar label = "设置"\n');
    assert.equal(requiredCharacters(project).size, 97);
    validateFontCoverage(project);
    writeFileSync(path.join(project, 'scene.gd'), 'var label = "龘"\n');
    assert.throws(() => validateFontCoverage(project), /龘 U\+9F98 \(scene.gd\)/);
    writeFileSync(path.join(project, 'scene.gd'), 'var label = "\\u9f98"\n');
    assert.throws(() => validateFontCoverage(project), /U\+9F98/);
  } finally { rmSync(project, {recursive: true}); }
});

test('cmap uses nonzero glyph ids, not just Unicode segment bounds', () => {
  // Minimal valid sfnt with format-12 cmap: a U+4E00 mapping to glyph zero.
  const data = Buffer.alloc(80);
  data.writeUInt16BE(1, 4); data.write('cmap', 12); data.writeUInt32BE(28, 20);
  data.writeUInt16BE(1, 30); data.writeUInt16BE(3, 32); data.writeUInt16BE(10, 34); data.writeUInt32BE(12, 36);
  data.writeUInt16BE(12, 40); data.writeUInt32BE(28, 44); data.writeUInt32BE(1, 52);
  data.writeUInt32BE(0x4e00, 56); data.writeUInt32BE(0x4e01, 60); data.writeUInt32BE(0, 64);
  assert.deepEqual([...readCmap(data)], [0x4e01]);
});
