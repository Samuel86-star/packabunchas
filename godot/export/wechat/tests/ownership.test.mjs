import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { owner, stations, stationPacks } from '../ownership.mjs';
import { readPack } from '../split-pck.mjs';

test('Signal and Convoy share rim geometry from core without mounting each other', () => {
  for (const name of ['shared/edge_glint.gd', 'shared/edge_glint.gdc', 'shared/edge_glint.gd.remap']) {
    assert.equal(owner(name), 'core', name);
  }
  for (const name of ['assets/chart-play/return_teal_idle.png', 'assets/chart-play/return_teal_pressed.png']) {
    assert.equal(owner(name), 'core', name);
  }
  assert.equal(owner('scenes/star-letter-weaving/signal_board.gd'), 'signal');
  assert.equal(owner('scenes/starport-convoy/convoy_board.gd'), 'convoy');
});

test('Chart can draw its receipt envelope before the Signal station has mounted', () => {
  const root = path.resolve(process.env.TEST_PACKAGE || 'godot/export/wechat/generated/project');
  const core = readPack(readFileSync(path.join(root, 'core/game.zip'))).entries;
  for (const part of ['back', 'front', 'flap']) {
    const name = `assets/signal-play/star_envelope_${part}.png.import`;
    assert.equal(owner(name), 'core');
    const imported = core.get(name)?.data.toString().match(/path="res:\/\/([^"]+)"/);
    assert(imported && core.has(imported[1]), name);
  }
});

test('all thirty small previews are imported and shipped only in the Chart pack', () => {
  const root = path.resolve(process.env.TEST_PACKAGE || 'godot/export/wechat/generated/project');
  const manifest = createRequire(import.meta.url)(path.join(root, 'production-manifest.js'));
  for (const [station, pack] of Object.entries({ core: { path: 'core/game.zip' }, ...manifest.stations })) {
    const file = pack.url ? path.join(path.dirname(root), pack.subpackage + '.pck') : path.join(root, pack.path);
    const entries = readPack(readFileSync(file)).entries;
    const previews = [...entries.keys()].filter(name => name.startsWith('assets/chart-play/previews/'));
    assert.equal(previews.length, station === 'chart' ? 30 : 0, station);
    for (const name of previews) {
      assert.match(name, /\/j(0[1-9]|[12]\d|30)\.png\.import$/);
      const texture = entries.get(name).data.toString().match(/path="res:\/\/([^"]+)"/);
      assert(texture && entries.has(texture[1]), name);
    }
  }
});

test('Packing download groups preserve five product stations and map-side guide access', () => {
  assert.deepEqual(Object.keys(stations), ['packing', 'signal', 'chart', 'bridge', 'convoy']);
  assert(stationPacks.includes('packing-board'));
  for (const name of [
    'scenes/packing/packing_route.gdc', 'scenes/packing/packing_route.tscn.remap',
    'scenes/packing/packing_route_batch.gd', 'scenes/packing/packing_route_return.tres',
    'assets/packing-route/map.tres', 'assets/guides/packing.tres', 'assets/guides/packing-1.png.import',
    'wechat/packing-route-rails.png',
  ]) assert.equal(owner(name), 'packing', name);
  for (const name of [
    'scenes/packing/packing_board.gdc', 'scenes/packing/packing_board.tscn.remap',
    'assets/packing-play/partners/manifest.tres', 'assets/packing-play/partners/face-0.png.import',
    'assets/packing-play/hangar.png', 'assets/packing-play/cloth.mp3',
  ]) assert.equal(owner(name), 'packing-board', name);
  for (const name of ['scenes/packing/packing_attempt.gd', 'assets/packing-route/catalog.tres',
    'assets/packing-play/star-voyage.mp3']) assert.equal(owner(name), 'core', name);
});

test('exported map opens its route and guide without board assets; board payload is separate', () => {
  const root = path.resolve(process.env.TEST_PACKAGE || 'godot/export/wechat/generated/project');
  const manifest = createRequire(import.meta.url)(path.join(root, 'production-manifest.js'));
  const read = station => {
    const entry = manifest.stations[station];
    assert(entry, 'Missing emitted station pack ' + station);
    const file = entry.url ? path.join(path.dirname(root), entry.subpackage + '.pck') : path.join(root, entry.path);
    return readPack(readFileSync(file)).entries;
  };
  const map = read('packing'), board = read('packing-board');
  for (const name of ['scenes/packing/packing_route.tscn.remap', 'assets/packing-route/map.tres.remap',
    'assets/guides/packing.tres.remap', 'assets/guides/packing-1.png.import']) {
    assert(map.has(name), name);
    assert(!board.has(name), 'Duplicated map entry ' + name);
  }
  for (const name of ['scenes/packing/packing_board.tscn.remap',
    'assets/packing-play/partners/manifest.tres.remap', 'assets/packing-play/hangar.png.import']) {
    assert(board.has(name), name);
    assert(!map.has(name), 'Map still downloads board entry ' + name);
  }
  for (const name of map.keys()) assert(!board.has(name), 'Duplicate entry ' + name);
  assert.equal(manifest.audio['res://assets/packing-play/cloth.mp3'].split('/')[0], 'pack-packing-board');
});
