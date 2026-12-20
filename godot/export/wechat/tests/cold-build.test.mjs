import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readPack, writePack } from '../split-pck.mjs';
import { runWithSingleThreadedImport } from '../build-support.mjs';

const source = path.resolve(import.meta.dirname, '../../..');
const engine = process.env.GODOT_BIN || '/Applications/Godot.app/Contents/MacOS/Godot';
const webTemplate = path.resolve(process.env.WEB_TEMPLATE || path.join(os.homedir(),
  'Library/Application Support/Godot/export_templates/4.7.2.stable/web_nothreads_release.zip'));
const seededMasks = new Set(['sky-opening.png', 'cloud-opening.png', 'water-mask.png',
  'warm-reflections.png', 'skiff-return-water.png', 'sky-extension-opening.png']);
const masks = [...seededMasks, 'cloud-1.png', 'cloud-2.png', 'cloud-3.png', 'cloud-4.png'].sort();
const chartSizeLimits = { '1024x1536': 768, '1200x1200': 768, '1200x1600': 960, '1200x1500': 960 };
const chartCounts = {};

function files(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const relative = prefix + entry.name;
    return entry.isDirectory() ? files(path.join(directory, entry.name), relative + '/') : [relative];
  });
}

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 600000, maxBuffer: 64 * 1024 * 1024, env });
  const output = (result.stdout || '') + (result.stderr || '');
  assert(!result.error && result.status === 0, `${command} ${args.join(' ')} failed: ${result.error || result.signal || result.status}\n${output.slice(-16000)}`);
  return output;
}

function copyVariant(root, name, cold) {
  const home = path.join(root, name);
  const project = path.join(home, 'godot');
  mkdirSync(project, { recursive: true });
  for (const item of ['app', 'assets', 'scenes', 'shared', 'default_bus_layout.tres', 'project.godot',
    'export/wechat', 'export/wechat-smoke', 'export/web']) {
    cpSync(path.join(source, item), path.join(project, item), { recursive: true, filter(input) {
      const relative = path.relative(source, input).split(path.sep).join('/');
      if (relative.split('/').includes('.godot') || relative.endsWith('/generated')) return false;
      if (relative === 'export/wechat/tests' || relative.startsWith('export/wechat/tests/')) return false;
      if (relative === 'export/wechat/project.private.config.json') return false;
      if (cold && relative.endsWith('.import')) {
        return relative.startsWith('assets/') && seededMasks.has(relative.slice(7, -7));
      }
      return true;
    } });
  }
  if (cold) {
    // Reproduce the only sidecars seeded by sync_assets.mjs on a clean checkout.
    for (const name of seededMasks) {
      writeFileSync(path.join(project, 'assets', name + '.import'),
        '[remap]\n\nimporter="texture"\ntype="CompressedTexture2D"\n\n[params]\ncompress/mode=0\nmipmaps/generate=false\n');
    }
  }
  return { home, project };
}

function prepare(variant) {
  const staging = path.join(variant.home, 'prepared');
  mkdirSync(staging);
  const env = { ...process.env, GODOT_BIN: engine };
  delete env.WECHAT_QA_FLOW;
  delete env.WECHAT_TEST_THREE_FREE_HINTS;
  run(process.execPath, [path.join(variant.project, 'export/wechat/prepare.mjs'), staging, webTemplate], env);
  return staging;
}

function importProject(project) {
  const file = path.join(project, 'project.godot');
  const original = readFileSync(file, 'utf8');
  runWithSingleThreadedImport(project, () => {
    const output = run(engine, ['--headless', '--path', project, '--import']);
    assert(!/SCRIPT ERROR:|^ERROR:/m.test(output), output.slice(-16000));
  });
  assert.equal(readFileSync(file, 'utf8'), original, 'Import must restore the staged project settings');
}

function parameter(project, relative, key) {
  const source = readFileSync(path.join(project, relative + '.import'), 'utf8');
  const match = source.match(new RegExp('^' + key + '=(.*)$', 'm'));
  assert(match, `${relative} lacks ${key}`);
  return match[1];
}

function comparePrepared(cold, hot, afterImport = false) {
  const images = files(cold).filter(name => /\.(png|jpg)$/.test(name)).sort();
  assert(images.length > 0);
  assert.deepEqual(files(hot).filter(name => /\.(png|jpg)$/.test(name)).sort(), images);
  for (const name of images) {
    if (!afterImport && name.startsWith('wechat/')) continue;
    const keys = name.startsWith('assets/packing-play/partners/')
      ? ['compress/mode', 'compress/lossy_quality', 'mipmaps/generate']
      : ['compress/mode', 'compress/lossy_quality', 'process/size_limit', 'mipmaps/generate'];
    for (const key of keys) {
      assert.equal(parameter(cold, name, key), parameter(hot, name, key), `${afterImport ? 'imported' : 'prepared'} ${name} ${key}`);
    }
  }
  for (const project of [cold, hot]) {
    const sheet = 'assets/signal-play/letter_blank.png';
    assert.equal(parameter(project, sheet, 'process/size_limit'), '800', sheet);
    assert.equal(parameter(project, sheet, 'mipmaps/generate'), 'false', sheet);
  }
  for (let id = 1; id <= 30; id++) {
    const name = `assets/chart-play/j${String(id).padStart(2, '0')}.png`;
    const input = readFileSync(path.join(cold, name));
    const dimensions = input.readUInt32BE(16) + 'x' + input.readUInt32BE(20);
    const expected = chartSizeLimits[dimensions];
    assert(expected, dimensions);
    if (!afterImport) chartCounts[expected] = (chartCounts[expected] || 0) + 1;
    assert.equal(parameter(cold, name, 'process/size_limit'), String(expected), name);
    assert.equal(parameter(hot, name, 'process/size_limit'), String(expected), name);
    const preview = name.replace('chart-play/', 'chart-play/previews/');
    for (const project of [cold, hot]) {
      assert(readFileSync(path.join(project, preview)).equals(input), preview + ' must use the same signed painting');
      assert.equal(parameter(project, preview, 'process/size_limit'), '192', preview);
      assert.equal(parameter(project, preview, 'compress/mode'), '1', preview);
    }
  }
  for (const name of masks) {
    const relative = 'assets/' + name;
    const input = readFileSync(path.join(cold, relative));
    const maximum = Math.max(input.readUInt32BE(16), input.readUInt32BE(20));
    const expected = ['water-mask.png', 'warm-reflections.png'].includes(name) ? 640
      : name === 'skiff-return-water.png' ? 0 : Math.floor(Math.min(maximum, 1920) / 2);
    for (const project of [cold, hot]) {
      assert.equal(parameter(project, relative, 'compress/mode'), '0', relative);
      assert.equal(parameter(project, relative, 'compress/lossy_quality'), '0.84', relative);
      assert.equal(parameter(project, relative, 'process/size_limit'), String(expected), relative);
      assert.equal(parameter(project, relative, 'mipmaps/generate'), 'false', relative);
    }
  }
  const fonts = files(cold).filter(name => name.endsWith('.ttf')).sort();
  assert.equal(fonts.length, 4);
  assert.deepEqual(files(hot).filter(name => name.endsWith('.ttf')).sort(), fonts);
  for (const name of fonts) {
    for (const project of [cold, hot]) {
      const sidecar = readFileSync(path.join(project, name + '.import'), 'utf8');
      assert.match(sidecar, /^importer="font_data_dynamic"$/m, name);
      assert.match(sidecar, /^type="FontFile"$/m, name);
      assert.equal(parameter(project, name, 'allow_system_fallback'), 'false', name);
    }
  }
  assert(readFileSync(path.join(cold, 'owners.json')).equals(readFileSync(path.join(hot, 'owners.json'))));
  const owners = JSON.parse(readFileSync(path.join(cold, 'owners.json'), 'utf8'));
  assert.equal(owners['shared/gesture_paint.gd'], 'core');
  for (const name of ['scenes/bridge-workshop/bridge_attempt.gd', 'assets/bridge-play/levels.tres',
    'scenes/star-chart-puzzle/chart_art.gd',
    'assets/bridge-play/bridge_steam_puff.png', 'assets/bridge-play/trial_triangle.png',
    'scenes/home/baked/bridge.png', 'scenes/home/baked/bridge-face.png']) {
    assert.equal(owners[name], 'core', name);
    for (const project of [cold, hot]) assert(existsSync(path.join(project, name)), name);
  }
  assert(!Object.values(owners).includes('bridge'));
  for (const project of [cold, hot]) {
    for (const name of ['wechat/ad_bridge.gd', 'scenes/bridge-workshop/bridge_board.gd',
      'scenes/bridge-workshop/bridge_board.gd.uid', 'assets/stations/bridge-tile.png.import',
      'assets/bridge-play/bridge_layer.mp3', 'assets/guides/bridge.tres']) {
      assert(!existsSync(path.join(project, name)), name);
    }
  }
  for (const file of ['packing_board_art.gd', 'packing_gesture_paint.gd']) {
    assert.equal(owners['scenes/packing/' + file], 'packing-board', file + ' must not leak into other stations');
  }
  return { images: images.length, fonts };
}

function readManifest(project) {
  const source = readFileSync(path.join(project, 'production-manifest.js'), 'utf8');
  return JSON.parse(source.slice(source.indexOf('=') + 1).trim().replace(/;$/, ''));
}

function readUidCache(data) {
  const count = data.readUInt32LE(0);
  const normalized = Buffer.from(data);
  const byId = new Map();
  const paths = [];
  let cursor = 4;
  for (let index = 0; index < count; index++) {
    const id = data.readBigUInt64LE(cursor).toString();
    normalized.writeBigUInt64LE(0n, cursor);
    cursor += 8;
    const length = data.readUInt32LE(cursor);
    cursor += 4;
    const resource = data.subarray(cursor, cursor + length).toString();
    cursor += length;
    byId.set(id, resource);
    paths.push(resource);
  }
  assert.equal(cursor, data.length, 'UID cache must contain only complete records');
  return { byId, paths, normalized };
}

function binaryUidOffsets(data) {
  assert.equal(data.toString('ascii', 0, 4), 'RSRC', 'Expected binary resource');
  assert.equal(data.readUInt32LE(4), 0, 'Expected little-endian binary resource');
  let cursor = 24;
  const readString = () => {
    const length = data.readUInt32LE(cursor);
    cursor += 4 + length;
    assert(cursor <= data.length, 'Binary resource string exceeds its payload');
  };
  readString(); // Main resource type.
  cursor += 8; // Import metadata offset.
  const flags = data.readUInt32LE(cursor);
  const offsets = [cursor + 4]; // Main resource UID.
  cursor += 12;
  if (flags & 8) readString(); // Optional script class.
  cursor += 11 * 4; // Reserved header fields.
  const stringCount = data.readUInt32LE(cursor);
  cursor += 4;
  for (let index = 0; index < stringCount; index++) readString();
  const externalCount = data.readUInt32LE(cursor);
  cursor += 4;
  for (let index = 0; index < externalCount; index++) {
    readString();
    readString();
    if (flags & 2) {
      offsets.push(cursor);
      cursor += 8;
    }
  }
  return offsets;
}

function nodeIdsRange(data) {
  const marker = Buffer.from('node_ids\0\x20\x00\x00\x00', 'binary');
  const at = data.indexOf(marker);
  if (at < 0) return null;
  assert.equal(at, data.lastIndexOf(marker), 'Expected one packed node_ids field');
  const count = data.readUInt32LE(at + marker.length);
  const start = at + marker.length + 4;
  assert(start + count * 4 <= data.length, 'node_ids exceeds its payload');
  return { start, count };
}

function compareBinaryResources(cold, hot, coldCache, hotCache, name) {
  const left = Buffer.from(cold);
  const right = Buffer.from(hot);
  const leftOffsets = binaryUidOffsets(left);
  const rightOffsets = binaryUidOffsets(right);
  assert.deepEqual(leftOffsets, rightOffsets, name + ' UID field layout');
  for (const offset of leftOffsets) {
    const leftId = left.readBigUInt64LE(offset).toString();
    const rightId = right.readBigUInt64LE(offset).toString();
    if (leftId === '0' || rightId === '0' || leftId === '18446744073709551615' || rightId === '18446744073709551615') {
      assert.equal(leftId, rightId, name + ' empty UID state');
      continue;
    }
    const leftPath = coldCache.byId.get(leftId);
    assert(leftPath && leftPath === hotCache.byId.get(rightId), name + ' UID remaps to the same resource path');
    if (leftId === rightId) continue;
    left.writeBigUInt64LE(0n, offset);
    right.writeBigUInt64LE(0n, offset);
  }
  const leftIds = nodeIdsRange(left);
  const rightIds = nodeIdsRange(right);
  assert.deepEqual(leftIds, rightIds, name + ' node_ids layout');
  if (leftIds) {
    const leftValues = Array.from({ length: leftIds.count }, (_, index) => left.readUInt32LE(leftIds.start + index * 4));
    const rightValues = Array.from({ length: rightIds.count }, (_, index) => right.readUInt32LE(rightIds.start + index * 4));
    assert.equal(new Set(leftValues).size, leftValues.length, name + ' cold node_ids are unique');
    assert.equal(new Set(rightValues).size, rightValues.length, name + ' hot node_ids are unique');
    for (let index = 0; index < leftIds.count; index++) {
      left.writeUInt32LE(index, leftIds.start + index * 4);
      right.writeUInt32LE(index, rightIds.start + index * 4);
    }
  }
  assert(left.equals(right), 'Unexpected non-UID payload difference: ' + name);
}

function comparePackedPayloads(coldFile, hotFile, sharedColdCache = null, sharedHotCache = null) {
  const cold = readPack(readFileSync(coldFile));
  const hot = readPack(readFileSync(hotFile));
  assert.deepEqual([...hot.entries.keys()], [...cold.entries.keys()]);
  const coldCacheEntry = cold.entries.get('.godot/uid_cache.bin');
  const hotCacheEntry = hot.entries.get('.godot/uid_cache.bin');
  assert.equal(Boolean(coldCacheEntry), Boolean(hotCacheEntry), 'UID cache presence must match');
  const coldCacheData = coldCacheEntry ? coldCacheEntry.data : sharedColdCache;
  const hotCacheData = hotCacheEntry ? hotCacheEntry.data : sharedHotCache;
  const coldCache = coldCacheData ? readUidCache(coldCacheData) : { byId: new Map(), paths: [] };
  const hotCache = hotCacheData ? readUidCache(hotCacheData) : { byId: new Map(), paths: [] };
  assert.deepEqual(coldCache.paths, hotCache.paths, 'UID cache paths and order');
  if (coldCacheEntry) assert(coldCache.normalized.equals(hotCache.normalized), 'UID cache differs beyond generated IDs');
  let generatedIdDifferences = 0;
  for (const [name, row] of cold.entries) {
    const other = hot.entries.get(name);
    const identical = row.digest.equals(other.digest);
    if (name.startsWith('.godot/exported/')) {
      compareBinaryResources(row.data, other.data, coldCache, hotCache, name);
      if (!identical) generatedIdDifferences++;
      continue;
    }
    if (identical) continue;
    if (name.endsWith('.import')) {
      const withoutUid = data => data.toString().replace(/^uid="[^"]*"$/m, '');
      assert.equal(withoutUid(row.data), withoutUid(other.data), `${name} differs beyond its generated UID`);
    } else if (name !== '.godot/uid_cache.bin') {
      assert.fail(`Unexpected non-UID payload difference: ${name}`);
    }
    generatedIdDifferences++;
  }
  return { entries: cold.entries.size, generatedIdDifferences };
}

function buildWechat(variant, prepared, template) {
  const out = path.join(variant.home, 'wechat-out');
  mkdirSync(out);
  const env = { ...process.env, GODOT_BIN: engine, WECHAT_BUILD_OUT: out };
  delete env.WECHAT_QA_FLOW;
  delete env.WECHAT_TEST_THREE_FREE_HINTS;
  delete env.WECHAT_CDN_MANIFEST;
  delete env.WECHAT_GAME_DIR; // Both variants are inspected under the default project/ directory.
  run(process.execPath, [path.join(variant.project, 'export/wechat/build.mjs'), webTemplate, template, prepared], env);
  return { out, manifest: readManifest(path.join(out, 'project')),
    measurements: JSON.parse(readFileSync(path.join(out, 'measurements.json'), 'utf8')) };
}

function buildWeb(variant) {
  const out = variant.home + '-web-out';
  mkdirSync(out);
  const jpgs = ['assets/guides/warm-paper.jpg', 'assets/signal-play/envelope-emblem.jpg',
    'assets/signal-play/read-night-stars.jpg'];
  const originalJpgs = jpgs.map(name => readFileSync(path.join(variant.project, name)));
  const output = run(process.execPath, [path.join(variant.project, 'export/web/build.mjs')],
    { ...process.env, GODOT_BIN: engine, WEB_TEMPLATE: webTemplate, WEB_BUILD_OUT: out });
  const result = JSON.parse(output.slice(output.indexOf('{\n')));
  const packed = readPack(readFileSync(path.join(out, 'index.pck')));
  let jpgTextureBytes = 0;
  for (const [index, name] of jpgs.entries()) {
    assert(readFileSync(path.join(variant.project, name)).equals(originalJpgs[index]), 'Web build changed source JPG: ' + name);
    const remap = packed.entries.get(name + '.import');
    assert(remap, 'JPG is missing from Web export: ' + name);
    const target = remap.data.toString().match(/^path="res:\/\/([^"]+)"/m)?.[1];
    assert(target && packed.entries.has(target), 'JPG imported payload is missing: ' + name);
    jpgTextureBytes += packed.entries.get(target).data.length;
  }
  assert(jpgTextureBytes < originalJpgs.reduce((sum, bytes) => sum + bytes.length, 0),
    'Web JPG textures must not inflate into lossless mip chains');
  const checker = path.join(out, 'check-jpg.gd');
  writeFileSync(checker, `extends SceneTree
func _initialize() -> void:
\tassert(ProjectSettings.load_resource_pack(${JSON.stringify(path.join(out, 'index.pck'))}))
\tfor name: String in ${JSON.stringify(jpgs)}:
\t\tvar source := Image.load_from_file(${JSON.stringify(variant.project + '/')} + name)
\t\tvar texture := load("res://" + name) as Texture2D
\t\tassert(texture != null and texture.get_size() == Vector2(source.get_size()), name + " dimensions changed")
\t\tassert(not texture.get_image().has_mipmaps(), name + " retained mipmaps")
\tprint("PASS: exported JPG dimensions and mipmaps")
\tquit()
`);
  const checked = run(engine, ['--headless', '--path', variant.project, '--script', checker]);
  assert(!/SCRIPT ERROR:/.test(checked) && checked.includes('PASS: exported JPG dimensions and mipmaps'), checked);
  return { out, result, pckBytes: statSync(path.join(out, 'index.pck')).size,
    pckSha256: createHash('sha256').update(readFileSync(path.join(out, 'index.pck'))).digest('hex') };
}

test('cold and hot exports retain texture, font and package contracts', { timeout: 900000 }, () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'packabunchas-cold-build-'));
  try {
    const cold = copyVariant(root, 'cold', true);
    const hot = copyVariant(root, 'hot', false);
    assert.deepEqual(files(cold.project).filter(name => name.endsWith('.import')).sort(),
      [...seededMasks].map(name => 'assets/' + name + '.import').sort(),
      'Cold source contains only the six sync_assets seed sidecars');
    const hotMask = readFileSync(path.join(hot.project, 'assets/water-mask.png.import'), 'utf8');
    const hotUid = hotMask.match(/^uid=.*$/m)?.[0];
    const hotSource = hotMask.match(/^source_file=.*$/m)?.[0];
    const coldPrepared = prepare(cold);
    const hotPrepared = prepare(hot);
    assert(!existsSync(path.join(coldPrepared, 'assets/packing-play/steam_puff.png.import')));
    assert(!existsSync(path.join(coldPrepared, 'assets/surround.png.import')));
    const prepared = comparePrepared(coldPrepared, hotPrepared);
    const hotPreparedMask = readFileSync(path.join(hotPrepared, 'assets/water-mask.png.import'), 'utf8');
    assert(hotUid && hotSource && hotPreparedMask.includes(hotUid) && hotPreparedMask.includes(hotSource),
      'Hot mask upsert preserves unrelated remap and dependency fields');
    importProject(coldPrepared);
    importProject(hotPrepared);
    comparePrepared(coldPrepared, hotPrepared, true);
    console.log('Cold/hot prepare+import parity', JSON.stringify({ images: prepared.images,
      fonts: prepared.fonts, chartSizeLimits: chartCounts, masks,
      ownersBytes: statSync(path.join(coldPrepared, 'owners.json')).size }));

    if (process.env.COLD_BUILD_FULL === '1') {
      assert(existsSync(webTemplate), 'Web export template is required for full comparison');
      assert(process.env.WECHAT_TEMPLATE && existsSync(process.env.WECHAT_TEMPLATE),
        'Set WECHAT_TEMPLATE to the pinned compatible r2 ZIP for full comparison');
      const coldWechat = buildWechat(cold, coldPrepared, process.env.WECHAT_TEMPLATE);
      const hotWechat = buildWechat(hot, hotPrepared, process.env.WECHAT_TEMPLATE);
      const packBytes = result => Object.fromEntries(Object.entries(result.manifest.stations).map(([name, entry]) => [name, entry.bytes]));
      assert.deepEqual(packBytes(coldWechat), packBytes(hotWechat));
      assert.deepEqual(coldWechat.measurements.packageBytes, hotWechat.measurements.packageBytes);
      assert.equal(coldWechat.measurements.totalBytes, hotWechat.measurements.totalBytes);
      assert.equal(coldWechat.measurements.corePck, hotWechat.measurements.corePck);
      const differentPacks = Object.keys(coldWechat.manifest.stations).filter(name =>
        coldWechat.manifest.stations[name].sha256 !== hotWechat.manifest.stations[name].sha256);
      const coldCore = path.join(coldWechat.out, 'project/core/game.zip');
      const hotCore = path.join(hotWechat.out, 'project/core/game.zip');
      const wechatPayloads = { core: comparePackedPayloads(coldCore, hotCore) };
      const coldCoreCache = readPack(readFileSync(coldCore)).entries.get('.godot/uid_cache.bin').data;
      const hotCoreCache = readPack(readFileSync(hotCore)).entries.get('.godot/uid_cache.bin').data;
      for (const [name, entry] of Object.entries(coldWechat.manifest.stations)) {
        wechatPayloads[name] = comparePackedPayloads(path.join(coldWechat.out, 'project', entry.path),
          path.join(hotWechat.out, 'project', hotWechat.manifest.stations[name].path), coldCoreCache, hotCoreCache);
      }
      const coldWeb = buildWeb(cold);
      const hotWeb = buildWeb(hot);
      const webPayload = comparePackedPayloads(path.join(coldWeb.out, 'index.pck'), path.join(hotWeb.out, 'index.pck'));
      assert.equal(coldWeb.result.optimizedTextures, hotWeb.result.optimizedTextures);
      assert(coldWeb.result.optimizedTextures > seededMasks.size);
      console.log('Cold/hot full build parity', JSON.stringify({ wechatPackBytes: packBytes(coldWechat),
        wechatPackageBytes: coldWechat.measurements.packageBytes, wechatTotalBytes: coldWechat.measurements.totalBytes,
        wechatCorePck: coldWechat.measurements.corePck, differentPacks, wechatPayloads,
        buildIdsEqual: coldWechat.manifest.buildId === hotWechat.manifest.buildId,
        webOptimizedTextures: coldWeb.result.optimizedTextures,
        webPckBytes: { cold: coldWeb.pckBytes, hot: hotWeb.pckBytes }, webPayload,
        webPckHashesEqual: coldWeb.pckSha256 === hotWeb.pckSha256 }));
    }
  } finally {
    if (process.env.COLD_BUILD_KEEP === '1') console.log('Cold build workspace preserved at ' + root);
    else rmSync(root, { recursive: true, force: true });
  }
});

test('binary comparison accepts generated IDs and rejects semantic edits', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'packabunchas-uid-guard-'));
  try {
    const generator = path.join(root, 'fixture.gd');
    const scene = path.join(root, 'fixture.scn');
    writeFileSync(generator, `extends SceneTree
func _initialize() -> void:
	var scene_root := Node.new()
	scene_root.name = "Root"
	var child := Node.new()
	child.name = "Child"
	scene_root.add_child(child)
	child.owner = scene_root
	var packed := PackedScene.new()
	var packed_ok := packed.pack(scene_root) == OK
	var saved := ResourceSaver.save(packed, OS.get_cmdline_user_args()[0]) == OK
	scene_root.free()
	quit(0 if packed_ok and saved else 1)
`);
    const output = run(engine, ['--headless', '--path', source, '--script', generator, '--', scene]);
    assert(!/SCRIPT ERROR:|^ERROR:/m.test(output), output);
    const original = readFileSync(scene);
    const ownUidOffset = binaryUidOffsets(original)[0];
    const write = (name, resource, cacheRecords = []) => {
      const header = Buffer.alloc(112);
      header.write('GDPC', 0, 'ascii');
      header.writeUInt32LE(4, 4);
      header.writeUInt32LE(2, 20);
      const cacheParts = [Buffer.alloc(4)];
      cacheParts[0].writeUInt32LE(cacheRecords.length);
      for (const [id, resourcePath] of cacheRecords) {
        const uid = Buffer.alloc(8);
        uid.writeBigUInt64LE(id);
        const pathBytes = Buffer.from(resourcePath);
        const length = Buffer.alloc(4);
        length.writeUInt32LE(pathBytes.length);
        cacheParts.push(uid, length, pathBytes);
      }
      const cache = Buffer.concat(cacheParts);
      const entries = new Map([
        ['.godot/exported/fixture.scn', { data: resource, digest: createHash('md5').update(resource).digest() }],
        ['.godot/uid_cache.bin', { data: cache, digest: createHash('md5').update(cache).digest() }],
      ]);
      const file = path.join(root, name);
      writeFileSync(file, writePack(header, entries));
      return file;
    };

    const coldNodes = Buffer.from(original);
    const hotNodes = Buffer.from(original);
    const ids = nodeIdsRange(hotNodes);
    assert(ids && ids.count > 0, 'Real PackedScene contains node_ids');
    for (let index = 0; index < ids.count; index++) hotNodes.writeUInt32LE(1000 + index * 17, ids.start + index * 4);
    assert.doesNotThrow(() => comparePackedPayloads(write('nodes-cold.pck', coldNodes), write('nodes-hot.pck', hotNodes)),
      'Random scene-local node IDs normalize without hiding other bytes');

    const coldUid = Buffer.from(original);
    const hotUid = Buffer.from(original);
    coldUid.writeBigUInt64LE(1n, ownUidOffset);
    hotUid.writeBigUInt64LE(2n, ownUidOffset);
    assert.doesNotThrow(() => comparePackedPayloads(
      write('uid-cold.pck', coldUid, [[1n, 'res://fixture.scn']]),
      write('uid-hot.pck', hotUid, [[2n, 'res://fixture.scn']])), 'Same-path UID reassignment is accepted');

    const sameUid = Buffer.from(original);
    sameUid.writeBigUInt64LE(1n, ownUidOffset);
    assert.throws(() => comparePackedPayloads(
      write('swap-cold.pck', sameUid, [[1n, 'res://a.scn'], [2n, 'res://b.scn']]),
      write('swap-hot.pck', sameUid, [[2n, 'res://a.scn'], [1n, 'res://b.scn']])),
    /same resource path/, 'Equal numeric UIDs must still resolve to the same path');

    const modified = Buffer.from(original);
    const childName = original.indexOf(Buffer.from('Child'));
    assert(childName >= 0, 'Real PackedScene contains the editable child name');
    modified.writeUInt8(modified[childName + 1] ^ 1, childName + 1);
    assert.throws(() => comparePackedPayloads(write('edit-cold.pck', original), write('edit-hot.pck', modified)),
      /Unexpected non-UID/, 'A legal same-length node-name edit reaches the exact byte assertion');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
