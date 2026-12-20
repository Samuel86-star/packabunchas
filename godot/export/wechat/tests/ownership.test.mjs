import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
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

test('hidden station keeps its owner even when release does not ship the pack', () => {
  for (const name of ['scenes/bridge-workshop/bridge_board.gdc', 'assets/bridge-play/bridge_layer.mp3',
    'assets/stations/bridge.tres.remap', 'assets/guides/bridge-1.png.import']) assert.equal(owner(name), 'bridge', name);
  for (const name of ['scenes/bridge-workshop/bridge_attempt.gd.uid', 'assets/bridge-play/levels.tres.remap',
    'scenes/star-chart-puzzle/chart_art.gdc',
    'assets/bridge-play/bridge_steam_puff.png.import', 'assets/bridge-play/trial_triangle.png.import',
    'scenes/home/baked/bridge.png.import', 'scenes/home/baked/bridge-face.png.import']) assert.equal(owner(name), 'core', name);
});

if (process.env.TEST_PACKAGE) test('delivered files, station registry, import targets and diagnostic API match build mode', () => {
  const root = path.resolve(process.env.TEST_PACKAGE);
  const require = createRequire(import.meta.url);
  const manifest = require(path.join(root, 'production-manifest.js'));
  const { qa } = manifest;
  const ids = ['packing', 'packing-board', 'convoy', 'chart', 'signal', ...(qa ? ['bridge'] : [])];
  assert.deepEqual(Object.keys(manifest.stations).sort(), ids.sort());
  const folders = ['core', 'runtime', ...ids.map(id => 'pack-' + id)].sort();
  const game = JSON.parse(readFileSync(path.join(root, 'game.json')));
  assert.deepEqual(game.subpackages.map(entry => entry.name).sort(), folders);
  for (const entry of game.subpackages) assert.equal(entry.root, entry.name + '/');
  for (const name of ['pack-bridge', 'rewarded-ad-mock.js', 'bridge-core.js']) {
    assert.equal(existsSync(path.join(root, name)), qa, name);
  }
  const bridge = require(path.join(root, 'bridge.js')).createBridge(null, { log() {} });
  assert.equal(typeof bridge.requestReward, qa ? 'function' : 'undefined');
  bridge.dispose();
  if (!qa) {
    assert(!existsSync(path.resolve(root, '../pack-bridge.pck')));
    assert.doesNotMatch(readFileSync(path.join(root, 'bridge.js'), 'utf8'), /requestReward|rewarded-ad-mock|reward_mock/);
  }
  const core = readPack(readFileSync(path.join(root, 'core/game.zip'))).entries;
  for (const name of ['scenes/bridge-workshop/bridge_attempt.gd.remap', 'assets/bridge-play/levels.tres.remap',
    'scenes/star-chart-puzzle/chart_art.gd.remap',
    'assets/bridge-play/bridge_steam_puff.png.import', 'assets/bridge-play/trial_triangle.png.import',
    'scenes/home/baked/bridge.png.import', 'scenes/home/baked/bridge-face.png.import']) {
    const target = core.get(name)?.data.toString().match(/path="res:\/\/([^"]+)"/)?.[1];
    assert(target && core.has(target), name);
  }
  for (const name of ['wechat/ad_bridge.gd.remap', 'wechat/ad_bridge.gdc', 'wechat/qa_flow.gdc']) {
    assert.equal(core.has(name), qa, name);
  }
  for (const [id, entry] of Object.entries({ core: { path: 'core/game.zip' }, ...manifest.stations })) {
    const file = entry.url ? path.resolve(root, '..', entry.subpackage + '.pck') : path.join(root, entry.path);
    const entries = id === 'core' ? core : readPack(readFileSync(file)).entries;
    for (const name of entries.keys()) {
      if (owner(name) === 'bridge') assert.equal(id, 'bridge', name);
      if (!qa) assert.doesNotMatch(name, /ad_bridge|bridge_canyon_workshop|bridge-tile|bridge_board/);
    }
    if (id === 'bridge') assert(entries.has('scenes/bridge-workshop/bridge_board.tscn.remap'));
  }
});
