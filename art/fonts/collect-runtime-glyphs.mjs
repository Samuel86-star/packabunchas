// Preserve approved glyphs and add all current UI strings before rebuilding.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { requiredCharacters, sourceFiles } from '../../godot/export/wechat/font-coverage.mjs';
const root = path.resolve(import.meta.dirname, '../..');
const godot = path.join(root, 'godot');
const required = requiredCharacters(godot, sourceFiles(path.join(godot, 'export/wechat/source')));
for (const file of ['journal-glyphs.txt', 'storybook-glyphs.txt']) {
  const target = path.join(import.meta.dirname, file);
  const codes = new Set([...readFileSync(target, 'utf8').replaceAll('\n', '')].map(c => c.codePointAt(0)));
  for (const code of required.keys()) codes.add(code);
  writeFileSync(target, [...codes].sort((a, b) => a - b).map(c => String.fromCodePoint(c)).join(''));
  console.log(file, codes.size);
}
