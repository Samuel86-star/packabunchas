// Isolated regression: generated atlas coverage, incremental warm, state regions,
// and release. Uses production rule inputs without opening a player's save.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bakePackingFabric } from './packing-export.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const project = mkdtempSync('/private/tmp/wechat-packing-partner-test.');
const engine = process.env.GODOT_BIN || 'godot';
try {
  for (const name of ['scenes/packing/packing_board_art.gd', 'scenes/packing/packing_attempt.gd',
    'scenes/packing/packing_hint_solver.gd',
    'assets/packing-play/cloth.png', 'assets/star-journal.ttf', 'shared/canvas_text.gd', 'shared/gesture_paint.gd', 'shared/platform.gd']) {
    mkdirSync(path.dirname(path.join(project, name)), { recursive: true });
    copyFileSync(path.join(root, name), path.join(project, name));
  }
  mkdirSync(path.join(project, 'assets/packing-route'));
  const catalog = readFileSync(path.join(root, 'assets/packing-route/catalog.tres'), 'utf8');
  const data = catalog.slice(catalog.indexOf('data = ') + 7);
  const rules = JSON.parse(data);
  assert.deepEqual(rules.boards.map(board => board.id), Array.from({length: 30}, (_, index) => index + 1));
  assert(!('layers' in rules) && !catalog.includes('ext_resource'), 'shared rules contain no map textures');
  writeFileSync(path.join(project, 'assets/packing-route/catalog.tres'),
    '[gd_resource type="JSON" format=3]\n\n[resource]\ndata = ' + JSON.stringify(rules) + '\n');
  bakePackingFabric(project);
  const runtime = readFileSync(path.join(project, 'scenes/packing/packing_board_art.gd'), 'utf8');
  assert.equal(runtime, readFileSync(path.join(root, 'scenes/packing/packing_board_art.gd'), 'utf8'),
    'atlas baking must preserve runtime hint contours and gesture geometry helpers');
  const atlasBranch = runtime.slice(runtime.indexOf('if not _fabrics.is_empty():'), runtime.indexOf('\tload_wechat_textures()', runtime.indexOf('static func draw_partner')));
  assert.equal((atlasBranch.match(/canvas.draw_texture_rect\(/g) || []).length, 1, 'one fabric draw');
  assert.equal((atlasBranch.match(/canvas.draw_texture_rect_region\(/g) || []).length, 1, 'one face region draw');
  assert(!/draw_multiline|draw_colored_polygon|_dashes|_shape_geometry/.test(atlasBranch), 'no procedural partner drawing on atlas fast-path');
  writeFileSync(path.join(project, 'project.godot'), '[application]\nconfig/name="Packing atlas test"\n');
  copyFileSync(new URL('./packing-partner-test.gd', import.meta.url), path.join(project, 'test.gd'));
  const run = args => execFileSync(engine, ['--headless', '--path', project, '--log-file', path.join(project, 'engine.log'), ...args],
    { encoding: 'utf8', timeout: 180000, stdio: ['ignore', 'pipe', 'pipe'] });
  run(['--editor', '--import']);
  const atlasFolder = path.join(project, 'assets/packing-play/partners');
  const importedBytes = readdirSync(atlasFolder).filter(name => name.endsWith('.png.import')).reduce((total, name) => {
    const sidecar = readFileSync(path.join(atlasFolder, name), 'utf8');
    const imported = /^path="res:\/\/([^"]+)"/m.exec(sidecar);
    assert(imported, 'atlas import path exists');
    return total + statSync(path.join(project, imported[1])).size;
  }, 0);
  assert(importedBytes < 10 * 1024 * 1024, 'partner atlases fit the packing subpackage budget');
  console.log('Imported partner atlas bytes: ' + importedBytes);
  const result = run(['--script', 'test.gd']);
  assert(result.includes(`Packing partner atlas tests passed: ${rules.boards.length} boards`));
  process.stdout.write(result);
} finally {
  if (process.env.PACKING_PARTNER_KEEP_TEST === '1') console.log('Atlas test project: ' + project);
  else rmSync(project, { recursive: true, force: true });
}
