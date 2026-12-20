'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { hostAudio } = require('../host/audio');
const { saveMirror, encodeBase64, decodeBase64, isNotFoundError } = require('../host/saves');
const { sha256 } = require('../host/sha256');
const packageRoot = process.env.TEST_PACKAGE || path.join(__dirname, '../generated/project');
const { stationPackLoader } = require(path.join(packageRoot, 'station-packs'));
function stationPackFile(station) {
  const entry = require(path.join(packageRoot, 'production-manifest')).stations[station];
  return entry.url ? path.join(path.dirname(packageRoot), entry.subpackage + '.pck') : path.join(packageRoot, entry.path);
}

function fixture() {
  const files = new Map();
  const directories = new Set();
  const accessSync = name => {
    if (!files.has(name) && !directories.has(name)) {
      const error = Error('accessSync:fail no such file or directory ' + name);
      error.code = 'ENOENT';
      throw error;
    }
  };
  const readFileSync = name => {
    accessSync(name);
    return files.get(name);
  };
  const fs = {
    accessSync, readFileSync,
    readdirSync: name => [...new Set([...files.keys()].filter(key => key.startsWith(name + '/'))
      .map(key => key.slice(name.length + 1).split('/')[0]))],
    mkdirSync(name) {
      while (name.length > 1) {
        directories.add(name);
        name = name.slice(0, name.lastIndexOf('/'));
      }
    },
    writeFileSync: (name, bytes) => files.set(name, bytes),
    renameSync(old, name) { files.set(name, readFileSync(old)); files.delete(old); },
    unlinkSync(name) { files.delete(name); },
  };
  const wx = {
    env: { USER_DATA_PATH: '/wechat' },
    getFileSystemManager: () => fs,
    loadSubpackage({ success }) { queueMicrotask(success); return {}; },
  };
  return { wx, fs, files };
}
const silent = () => {};
const saveRoot = '/wechat/packabunchas-godot';

function seedOriginalSaves(fs, files) {
  fs.mkdirSync(saveRoot + '/star-chart-puzzle', true);
  files.set(saveRoot + '/packing-v2.cfg', Buffer.from('original-cabin'));
  files.set(saveRoot + '/onboarding.cfg', Buffer.from('original-onboarding'));
  for (let level = 1; level <= 30; level++) {
    const id = String(level).padStart(2, '0');
    files.set(`${saveRoot}/star-chart-puzzle/j${id}.cfg`, Buffer.from(`original-chart-${id}`));
  }
  return new Map(files);
}

function assertOriginalSaves(files, original) {
  assert.equal(files.size, 32);
  for (const [name, bytes] of original) assert(files.get(name).equals(bytes), name);
}

test('only explicit WeChat and Node not-found errors classify as absence', () => {
  for (const error of [
    Object.assign(Error('missing'), { errno: 1300002 }),
    Object.assign(Error('missing'), { code: 'ENOENT' }),
    { errMsg: 'accessSync:fail no such file or directory' },
    Error('accessSync:fail ENOENT'),
  ]) assert.equal(isNotFoundError(error), true);
  for (const error of [null, {}, Error('missing save'), Error('fail'), Error('permission denied'),
    Error('system error'), Error('timeout'), { errno: 1300001 },
    Object.assign(Error('ENOENT text must not override code'), { code: 'EACCES' }),
    Object.assign(Error('no such file or directory text must not override errno'), { errno: 1300001 })]) {
    assert.equal(isNotFoundError(error), false);
  }
});

test('first install restores zero files for every supported not-found shape, then saves', () => {
  for (const missing of [
    Object.assign(Error('accessSync failed'), { code: 'ENOENT' }),
    Object.assign(Error('accessSync failed'), { errno: 1300002 }),
    Object.assign(Error(saveRoot), { code: 'ENOENT' }),
    { errno: 1300002, code: 'ENOENT' },
    { errMsg: 'accessSync:fail ENOENT', message: 'no such file or directory ' + saveRoot },
    { errno: 1300002, code: 'ENOENT', errMsg: 'accessSync:fail no such file or directory ' + saveRoot },
    Error('accessSync:fail ENOENT'),
    { errMsg: 'accessSync:fail no such file or directory' },
    { errMsg: 'accessSync:fail no such file or directory ' + saveRoot },
    Error('no such file or directory wxfile://usr/packabunchas-godot'),
  ]) {
    const { wx, fs, files } = fixture();
    fs.accessSync = name => { throw missing; };
    const events = [];
    const mirror = saveMirror(wx, (event, value) => events.push([event, value]));
    const restored = [];
    mirror.restore({ copyToFS: (name, bytes) => restored.push([name, bytes]) });
    assert.deepEqual(restored, []);
    assert.deepEqual(events.find(([event]) => event === 'save_files_restored'), ['save_files_restored', { count: 0 }]);
    const bytes = Uint8Array.of(1, 2, 3);
    assert(mirror.commit('packing-v2.cfg', encodeBase64(bytes)));
    assert.deepEqual(new Uint8Array(files.get(saveRoot + '/packing-v2.cfg')), bytes);
    assert.equal(mirror.flush(), true);
  }
});

test('a new installation can start and save without recognizing a missing-directory error string', () => {
  const { wx, fs, files } = fixture();
  const access = fs.accessSync;
  fs.accessSync = name => {
    try { access(name); } catch { throw Error('accessSync:fail (unrecognized missing path)'); }
  };
  const events = [];
  const mirror = saveMirror(wx, (event, payload) => events.push([event, payload]));
  mirror.restore({ copyToFS: () => assert.fail('no save files on first launch') });
  assert.deepEqual(events.at(-1), ['save_files_restored', { count: 0 }]);
  for (const key of ['preferences.cfg', 'star-chart-puzzle/j01.cfg']) {
    assert.equal(mirror.commit(key, 'AQI='), true, key);
    assert.deepEqual([...new Uint8Array(files.get(saveRoot + '/' + key))], [1, 2]);
  }
  assert.deepEqual(events.filter(([event]) => event === 'save_directory_initialized').map(([, row]) => row.path),
    ['.']);
  const copied = [];
  fs.mkdirSync = () => assert.fail('an existing save must not be initialized again');
  saveMirror(wx, silent).restore({ copyToFS: name => copied.push(name) });
  assert.equal(copied.length, 2);
});

test('first launch requires successful directory creation and verification before writes', () => {
  for (const stage of ['parent', 'create', 'access', 'list']) {
    const { wx, fs, files } = fixture();
    const list = fs.readdirSync;
    const access = fs.accessSync;
    fs.accessSync = name => {
      if (stage === 'access') throw Error('accessSync:fail');
      try { access(name); } catch { throw Error('accessSync:fail'); }
    };
    fs.readdirSync = name => {
      if ((stage === 'parent' && name === '/wechat') || (stage === 'list' && name === saveRoot)) throw Error('read error');
      return list(name);
    };
    if (stage === 'create') fs.mkdirSync = () => { throw Error('create failed'); };
    const mirror = saveMirror(wx, silent);
    assert.throws(() => mirror.restore({ copyToFS: silent }), { code: 'SAVE_RESTORE_FAILED' }, stage);
    assert.equal(mirror.commit('preferences.cfg', 'AQI='), false);
    assert.equal(mirror.flush(), false);
    assert.equal(files.size, 0);
  }
});

test('a directory appearing during initialization is scanned, never treated as an empty install', () => {
  const { wx, fs, files } = fixture();
  const access = fs.accessSync;
  const mkdir = fs.mkdirSync;
  fs.accessSync = name => {
    try { access(name); } catch { throw Error('accessSync:fail'); }
  };
  fs.mkdirSync = (name, recursive) => {
    assert.equal(name, saveRoot);
    assert.equal(recursive, false);
    mkdir(name);
    files.set(saveRoot + '/preferences.cfg', Uint8Array.of(99));
  };
  const copied = [];
  saveMirror(wx, silent).restore({ copyToFS: (name, data) => copied.push([name, ...data]) });
  assert.deepEqual(copied, [['/userfs/packabunchas/preferences.cfg', 99]]);
});

test('first chart write after an empty restore creates both folders without probing missing paths', () => {
  const { wx, fs, files } = fixture();
  const mirror = saveMirror(wx, silent);
  mirror.restore({ copyToFS: silent });
  fs.accessSync = () => { throw Error('accessSync:fail'); };
  assert.equal(mirror.commit('star-chart-puzzle/j01.cfg', 'AQI='), true);
  assert.equal(files.size, 1);
});

test('a transient listing failure after first mkdir can retry even if the directory now exists', () => {
  const { wx, fs, files } = fixture();
  const mirror = saveMirror(wx, silent);
  mirror.restore({ copyToFS: silent });
  const mkdir = fs.mkdirSync;
  const list = fs.readdirSync;
  fs.mkdirSync = name => {
    mkdir(name);
    fs.mkdirSync = () => { throw Error('EEXIST'); };
  };
  fs.readdirSync = () => { fs.readdirSync = list; throw Error('timeout'); };
  assert.equal(mirror.commit('preferences.cfg', 'AQI='), false);
  assert.equal(files.size, 0);
  assert.equal(mirror.commit('preferences.cfg', 'AQI='), true);
});

test('an unscanned chart save appearing at first write survives retries until a fresh restore', () => {
  const { wx, fs, files } = fixture();
  fs.mkdirSync(saveRoot);
  const mirror = saveMirror(wx, silent);
  mirror.restore({ copyToFS: silent });
  const key = 'star-chart-puzzle/j01.cfg';
  const file = saveRoot + '/' + key;
  fs.mkdirSync(saveRoot + '/star-chart-puzzle');
  files.set(file, Uint8Array.of(42));
  for (let i = 0; i < 2; i++) assert.equal(mirror.commit(key, 'AQI='), false);
  assert.deepEqual([...files.get(file)], [42]);
  mirror.restore({ copyToFS: (_, data) => assert.deepEqual([...data], [42]) });
  assert.equal(mirror.commit(key, 'AQI='), true);
});

test('save writes stay latched until a restore completes', () => {
  const { wx, files } = fixture();
  const events = [];
  const mirror = saveMirror(wx, (event, value) => events.push([event, value]));
  assert.equal(mirror.flush(), false);
  assert.deepEqual(events, []);
  assert.equal(mirror.commit('packing-v2.cfg', encodeBase64(Uint8Array.of(9))), false);
  assert.equal(mirror.flush(), false);
  assert.equal(files.size, 0);
  assert.deepEqual(events, [['save_write_rejected', { operation: 'commit', path: 'packing-v2.cfg' }]]);
});

test('a failed restore blocks and reports a pending flush until restore succeeds', () => {
  const { wx, fs, files } = fixture();
  const original = seedOriginalSaves(fs, files);
  const events = [];
  const mirror = saveMirror(wx, (event, value) => events.push([event, value]), { schedule: silent, cancel: silent });
  mirror.restore({ copyToFS: silent });
  const bytes = Uint8Array.of(9);
  assert(mirror.commit('packing-v2.cfg', encodeBase64(bytes), false));
  assert.throws(() => mirror.restore({ copyToFS() { throw Error('copy failed'); } }), { code: 'SAVE_RESTORE_FAILED' });
  assert.equal(mirror.flush(), false);
  assert.deepEqual(events.at(-1), ['save_write_rejected', { operation: 'flush', pending: 1 }]);
  assertOriginalSaves(files, original);
  mirror.restore({ copyToFS: silent });
  assert(mirror.flush());
  assert.deepEqual(new Uint8Array(files.get(saveRoot + '/packing-v2.cfg')), bytes);
});

test('SHA-256 matches Node across empty, short and multiblock inputs', () => {
  for (const input of [Buffer.alloc(0), Buffer.from('abc'), Buffer.alloc(56, 7), Buffer.alloc(65539, 52)]) {
    assert.equal(sha256(Uint8Array.from(input).buffer), createHash('sha256').update(input).digest('hex'));
  }
});

test('save mirror restarts without either WeChat base64 API and restores exact bytes', () => {
  const { wx, fs } = fixture();
  assert.equal(wx.base64ToArrayBuffer, undefined);
  assert.equal(wx.arrayBufferToBase64, undefined);
  const bridge = saveMirror(wx, silent);
  bridge.restore({ copyToFS: silent });
  const paths = ['preferences.cfg', 'onboarding.cfg', 'packing-v2.cfg', 'home-journey.cfg'];
  for (let level = 1; level <= 30; level++) {
    const id = String(level).padStart(2, '0');
    paths.push('signal-weaving.s' + id + '.cfg');
    for (const prefix of ['bridge-workshop.b', 'starport-convoy.c', 'star-chart-puzzle/j']) {
      const key = prefix + id + '.cfg';
      paths.push(key, key + '.confirmed', key + '.recovery', key + '.recovery.15', key + '.recovery.15.confirmed');
      if (level < 10) paths.push(prefix + level + '.cfg');
    }
  }
  const expected = new Map(paths.map((name, i) => [name, Buffer.from('进度\u0000' + i + 'x'.repeat(i))]));
  const base64 = expected.get(paths[0]).toString('base64');
  for (const [name, bytes] of expected) assert(bridge.commit(name, bytes.toString('base64')), name);
  for (const key of ['packing-p01.cfg', 'signal-s01.cfg']) {
    const bytes = readFileSync(path.join(__dirname, '../../../tests/fixtures/legacy', key));
    fs.writeFileSync('/wechat/packabunchas-godot/' + key, bytes);
    assert.equal(bridge.commit(key, base64), false);
    paths.push(key);
    expected.set(key, bytes);
  }
  for (const key of ['signal-weaving.s00.cfg','signal-weaving.s31.cfg','signal-weaving.s1.cfg','packing-v2/p01.cfg','star-chart-puzzle/j00.cfg','star-chart-puzzle/j31.cfg','star-chart-puzzle/j001.cfg','onboarding.cfg.tmp','onboarding-other.cfg','nested/onboarding.cfg']) assert(!bridge.commit(key, base64));
  assert(!bridge.commit('preferences.cfg', 'bad!'));
  assert(!bridge.commit('../preferences.cfg', base64));
  assert(!bridge.commit('preferences.cfg.tmp', base64));
  fs.renameSync = () => { throw Error('disk full'); };
  assert(!bridge.commit('preferences.cfg', Buffer.from('bad').toString('base64')));
  const restored = new Map();
  saveMirror(wx, silent).restore({ copyToFS: (path, bytes) => restored.set(path, Buffer.from(bytes)) });
  assert.deepEqual([...restored.keys()].sort(), paths.map(path => '/userfs/packabunchas/' + path).sort());
  for (const [name, bytes] of expected) assert.deepEqual(restored.get('/userfs/packabunchas/' + name), bytes);
});

for (const scenario of ['root-access', 'chart-access', 'readdir', 'readFile']) {
  test(`${scenario} failure aborts restore and preserves all 32 original saves`, () => {
    const { wx, fs, files } = fixture();
    const original = seedOriginalSaves(fs, files);
    const access = fs.accessSync;
    const readdir = fs.readdirSync;
    const readFile = fs.readFileSync;
    if (scenario === 'root-access' || scenario === 'chart-access') {
      const blocked = scenario === 'root-access' ? saveRoot : saveRoot + '/star-chart-puzzle';
      fs.accessSync = name => {
        if (name === blocked) throw Object.assign(Error('accessSync:fail permission denied'), { errno: 1300001 });
        return access(name);
      };
    } else if (scenario === 'readdir') {
      fs.readdirSync = name => {
        if (name === saveRoot) throw Error('readdirSync:fail system error');
        return readdir(name);
      };
    } else {
      fs.readFileSync = name => {
        if (name.endsWith('/j17.cfg')) throw Error('readFileSync:fail timeout');
        return readFile(name);
      };
    }
    const events = [];
    const copied = [];
    const mirror = saveMirror(wx, (event, value) => events.push([event, value]));
    assert.throws(() => mirror.restore({ copyToFS: (name, bytes) => copied.push([name, bytes]) }), error => {
      assert.equal(error.code, 'SAVE_RESTORE_FAILED');
      assert.match(error.message, /Save restore failed/);
      return true;
    });
    assert.equal(copied.length, 0);
    assert.equal(mirror.commit('packing-v2.cfg', Buffer.from('replacement').toString('base64')), false);
    assert.equal(mirror.flush(), false);
    assertOriginalSaves(files, original);
    const diagnostic = events.find(([event]) => event === 'save_restore_failed');
    assert(diagnostic, scenario + ' reports a restore diagnostic');
    assert.equal(diagnostic[1].stage, scenario === 'root-access' || scenario === 'chart-access' ? 'access'
      : scenario === 'readdir' ? 'readdir' : 'readFile');
    assert(!events.some(([event]) => event === 'save_files_restored'));
    assert.deepEqual(events.filter(([event]) => event === 'save_write_rejected'),
      [['save_write_rejected', { operation: 'commit', path: 'packing-v2.cfg' }]]);
  });
}

test('ambiguous access failures and conflicting codes preserve all 32 original saves', () => {
  for (const failure of [
    Object.assign(Error('accessSync:fail ENOENT'), { code: 'EACCES' }),
    Object.assign(Error('accessSync:fail no such file or directory'), { errno: 1300001 }),
    { errno: 1300002, code: 'EACCES' },
    { errno: 1300001, code: 'ENOENT' },
    { errno: -2, code: 'ENOENT' },
    { errMsg: 'accessSync:fail ENOENT', message: 'permission denied, not ENOENT' },
    { code: 'ENOENT', errMsg: 'accessSync:fail permission denied, not ENOENT' },
    { errno: 1300002, message: 'accessSync:fail timeout' },
    { errno: 1300002, code: 'ENOENT', errMsg: 'accessSync:fail ENOENT', message: 'EACCES' },
    { errMsg: 'accessSync:fail permission denied /wechat/ENOENT/packabunchas-godot' },
    Error('permission denied, not ENOENT'),
    Error('accessSync:fail permission denied, not no such file or directory'),
    Error('accessSync:fail ENOENT or permission denied'),
  ]) {
    assert.equal(isNotFoundError(failure), false, String(failure.errMsg || failure.message || JSON.stringify(failure)));
    const { wx, fs, files } = fixture();
    const original = seedOriginalSaves(fs, files);
    const access = fs.accessSync;
    fs.accessSync = name => {
      if (name === saveRoot) {
        fs.accessSync = access; // A transient fault must not allow the next write through.
        throw failure;
      }
      return access(name);
    };
    const mirror = saveMirror(wx, silent);
    assert.throws(() => mirror.restore({ copyToFS: silent }), error => error.code === 'SAVE_RESTORE_FAILED');
    assert.equal(mirror.commit('packing-v2.cfg', Buffer.from('replacement').toString('base64')), false);
    assert.equal(mirror.flush(), false);
    assertOriginalSaves(files, original);
  }
});

for (const stage of ['copy', 'readFile']) {
  test(`external SAVE_RESTORE_FAILED during ${stage} is sanitized and reported once to the protection UI`, () => {
    const { createBootStatus } = require('../../wechat-smoke/host/boot-status');
    const { wx, fs, files } = fixture();
    const original = seedOriginalSaves(fs, files);
    const key = 'star-chart-puzzle/j17.cfg';
    const failure = Object.assign(Error(`QA refusal ${saveRoot}/${key} /userfs/packabunchas/${key}`),
      { code: 'SAVE_RESTORE_FAILED' });
    const read = fs.readFileSync;
    if (stage === 'readFile') fs.readFileSync = name => {
      if (name.endsWith('/' + key)) throw failure;
      return read(name);
    };
    const dialogs = [];
    wx.showModal = options => dialogs.push(options.title);
    const boot = createBootStatus(wx, { elapsedMs: () => 0, log: silent, setTimeout: silent, clearTimeout: silent });
    const events = [];
    const mirror = saveMirror(wx, (event, payload) => {
      events.push([event, payload]);
      boot.observe({ event, payload });
    });
    assert.throws(() => mirror.restore({ copyToFS(name) {
      if (stage === 'copy' && name.endsWith('/' + key)) throw failure;
    } }), error => {
      assert.notEqual(error, failure);
      assert.equal(error.code, 'SAVE_RESTORE_FAILED');
      assert.doesNotMatch(error.message, /\/userfs\/packabunchas|\/wechat/);
      return true;
    });
    assert.deepEqual(dialogs, ['存档读取异常']);
    assert.equal(events.length, 1);
    const [[event, diagnostic]] = events;
    assert.equal(event, 'save_restore_failed');
    assert.equal(diagnostic.stage, stage);
    assert.equal(diagnostic.path, key);
    assert.match(diagnostic.message, /QA refusal/);
    assert.doesNotMatch(diagnostic.message, /\/userfs\/packabunchas|\/wechat/);
    assert.equal(mirror.commit('packing-v2.cfg', encodeBase64(Uint8Array.of(42))), false);
    assert.equal(mirror.flush(), false);
    assertOriginalSaves(files, original);
  });
}

for (const missing of [
  Object.assign(Error('accessSync:fail no such file or directory'), { code: 'ENOENT' }),
  Object.assign(Error('accessSync:fail missing directory'), { errno: 1300002 }),
]) {
  test('an enumerated chart directory that access reports missing is contradictory', () => {
    const { wx, fs, files } = fixture();
    const original = seedOriginalSaves(fs, files);
    const access = fs.accessSync;
    fs.accessSync = name => {
      if (name === saveRoot + '/star-chart-puzzle') throw missing;
      return access(name);
    };
    const mirror = saveMirror(wx, silent);
    assert.throws(() => mirror.restore({ copyToFS: silent }), error => error.code === 'SAVE_RESTORE_FAILED');
    assert.equal(mirror.commit('packing-v2.cfg', Buffer.from('replacement').toString('base64')), false);
    assert.equal(mirror.flush(), false);
    assertOriginalSaves(files, original);
  });
}

test('copy failures report a sanitized copy stage and keep the write latch closed', () => {
  const { wx, fs, files } = fixture();
  const original = seedOriginalSaves(fs, files);
  const events = [];
  const mirror = saveMirror(wx, (event, value) => events.push([event, value]));
  let copies = 0;
  assert.throws(() => mirror.restore({ copyToFS() {
    copies++;
    if (copies === 2) throw Error(`QA copy refusal /userfs/packabunchas ${saveRoot} ${wx.env.USER_DATA_PATH}`);
  } }), error => error.code === 'SAVE_RESTORE_FAILED');
  const diagnostic = events.find(([event]) => event === 'save_restore_failed');
  assert.equal(diagnostic[1].stage, 'copy');
  assert.match(diagnostic[1].message, /QA copy refusal/);
  assert.doesNotMatch(diagnostic[1].message, /\/userfs\/packabunchas|\/wechat/);
  assert(diagnostic[1].message.length <= 160);
  assert.equal(mirror.commit('packing-v2.cfg', Buffer.from('replacement').toString('base64')), false);
  assert.equal(mirror.flush(), false);
  assertOriginalSaves(files, original);
});

test('parent-directory read errors enter save_sync_failed without replacing old bytes', () => {
  const { wx, fs, files } = fixture();
  const original = seedOriginalSaves(fs, files);
  const events = [];
  const guarded = saveMirror(wx, (event, value) => events.push([event, value]));
  guarded.restore({ copyToFS: silent });
  fs.accessSync = name => {
    if (name === saveRoot) throw Error(`QA checkpoint refusal ${saveRoot} ${wx.env.USER_DATA_PATH} /userfs/packabunchas`);
  };
  assert.equal(guarded.commit('packing-v2.cfg', Buffer.from('replacement').toString('base64')), false);
  assertOriginalSaves(files, original);
  assert.equal(events.at(-1)[0], 'save_sync_failed');
  assert.match(events.at(-1)[1].message, /QA checkpoint refusal/);
  assert.doesNotMatch(events.at(-1)[1].message, /\/userfs\/packabunchas|\/wechat/);
  assert(events.at(-1)[1].message.length <= 160);
});

test('base64 marshals arbitrary binary and all padding lengths', () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (const input of [bytes.subarray(0, 0), bytes.subarray(0, 1), bytes.subarray(0, 2), bytes]) {
    const encoded = encodeBase64(input);
    assert.equal(encoded, Buffer.from(input).toString('base64'));
    assert.deepEqual(decodeBase64(encoded), input);
  }
  for (const broken of ['AA=A', 'A===', 'AA', 'AAA?', '=AAA']) {
    assert.throws(() => decodeBase64(broken), /base64/);
  }
});

test('preview pack keeps the four fixed-scale Home sprites at their source dimensions', async () => {
  const { readPack } = await import('../split-pck.mjs');
  const { entries } = readPack(readFileSync(path.join(packageRoot, 'core/game.zip')));
  for (const name of ['packing-actor-backfill', 'packing-ramp-backfill', 'packing-doorframe-occlusion', 'platform-clean']) {
    const source = readFileSync(path.join(__dirname, '../../../assets', name + '.png'));
    const texture = [...entries].find(([key]) => key.includes('/' + name + '.png-') && key.endsWith('.ctex'))?.[1].data;
    assert.equal(texture?.toString('ascii', 0, 4), 'GST2', name);
    assert.deepEqual([texture.readUInt32LE(8), texture.readUInt32LE(12)],
      [source.readUInt32BE(16), source.readUInt32BE(20)], name);
  }
});

test('each released chart uses the reviewed cell resolution in the station PCK', async () => {
  const { readPack } = await import('../split-pck.mjs');
  const { entries } = readPack(readFileSync(stationPackFile('chart')));
  const cuts = require('../../../../art/source/star-chart-puzzle/cut-config.json');
  const cellPixels = { '2x3': 256, '3x3': 256, '3x4': 240, '4x4': 192, '4x5': 192 };
  const puzzles = Object.values(cuts.puzzles);
  assert.equal(puzzles.length, 30);
  for (const { image, cols, rows } of puzzles) {
    const remap = entries.get('assets/chart-play/' + image + '.import');
    assert.ok(remap, image);
    const imported = /^path="res:\/\/([^"]+)"/m.exec(remap.data.toString());
    assert.ok(imported, image);
    const texture = entries.get(imported[1])?.data;
    const cell = cellPixels[cols + 'x' + rows];
    assert.equal(texture?.toString('ascii', 0, 4), 'GST2', image);
    assert.deepEqual([texture.readUInt32LE(8), texture.readUInt32LE(12)], [cell * cols, cell * rows], image);
  }
});

test('station loader coalesces mount requests and retries a failed CDN checksum', async () => {
  const { wx, files } = fixture();
  const bytes = Uint8Array.of(1, 2, 3).buffer;
  let localLoads = 0;
  let downloads = 0;
  const load = wx.loadSubpackage;
  wx.loadSubpackage = config => { localLoads++; return load(config); };
  wx.downloadFile = ({ success }) => {
    downloads++;
    success({ tempFilePath: 'download', statusCode: 200 });
  };
  const cdn = { url: 'https://example.test/chart.pck', bytes: 3, sha256: sha256(bytes) };
  const catalog = {
    packing: { subpackage: 'packing', path: 'local', bytes: 3 }, chart: cdn,
  };
  files.set('local', bytes);
  files.set('download', Uint8Array.of(0, 0, 0).buffer);
  const staged = [];
  const engine = { copyToFS: (path, data) => staged.push([path, data]) };
  const loader = stationPackLoader(wx, catalog, silent);
  const pending = loader.request('packing', engine);
  assert.equal(loader.request('packing', engine), pending);
  assert.equal(await pending, '/wechat-packs/packing.pck');
  assert.equal(localLoads, 1);
  assert(!loader.isMounted('packing'));
  loader.markMounted('packing');
  assert(loader.isMounted('packing'));
  assert.equal(await loader.request('chart', engine), '');
  files.set('download', bytes);
  assert.equal(await loader.request('chart', engine), '/wechat-packs/chart.pck');
  assert.equal(await stationPackLoader(wx, catalog, silent).request('chart', engine), '/wechat-packs/chart.pck');
  assert.equal(downloads, 2);
  assert.equal(staged.length, 3);
});

test('first touch fades in music and preference and lifecycle gate playback', () => {
  const node = {
    paused: true, play() { this.paused = false; }, pause() { this.paused = true; },
    onPlay() {}, onError() {}, onEnded() {}, destroy() { this.destroyed = true; },
  };
  const audio = hostAudio({ createInnerAudioContext: () => node }, { 'res://a.mp3': 'core/audio/a.mp3' }, silent);
  audio.play('bgm', 'res://a.mp3', 'Music', 0.5, 1, 0, true, false, silent);
  assert(node.paused);
  audio.unlock();
  assert(!node.paused);
  assert.equal(node.volume, 0);
  audio.setHidden(true);
  assert(node.paused);
  audio.setPreference('Music', false);
  audio.setHidden(false);
  assert(node.paused);
  audio.setPreference('Music', true);
  assert(!node.paused);
  audio.stop('bgm');
  assert(node.destroyed);
});

test('finished effects recycle an audio context without keeping prior listeners', () => {
  let allocated = 0;
  let ended = 0;
  const callbacks = new Map();
  const node = {
    paused: true,
    play() { this.paused = false; },
    stop() { this.paused = true; },
    onEnded(fn) { callbacks.set('ended', fn); },
    offEnded(fn) { assert.equal(callbacks.get('ended'), fn); callbacks.delete('ended'); },
    onError(fn) { callbacks.set('error', fn); },
    offError(fn) { assert.equal(callbacks.get('error'), fn); callbacks.delete('error'); },
    onPlay(fn) { callbacks.set('play', fn); },
    offPlay(fn) { assert.equal(callbacks.get('play'), fn); callbacks.delete('play'); },
  };
  const audio = hostAudio({ createInnerAudioContext() { allocated++; return node; } },
    { 'res://a.mp3': 'pack-signal/audio/a.mp3' }, silent);
  audio.unlock();
  for (const id of ['first', 'second']) {
    audio.play(id, 'res://a.mp3', 'SFX', 0.5, 1, 0, false, false, () => ended++);
    callbacks.get('ended')();
    assert.equal(callbacks.size, 0);
  }
  assert.equal(allocated, 1);
  assert.equal(ended, 2);
});

test('music gain updates, pause and hiding preserve fades and resume volume', t => {
  const ticks = new Map();
  let next = 0;
  t.mock.method(global, 'setInterval', fn => { ticks.set(++next, fn); return next; });
  t.mock.method(global, 'clearInterval', id => ticks.delete(id));
  const node = {
    paused: true, play() { this.paused = false; }, pause() { this.paused = true; },
    onPlay() {}, onError() {}, onEnded() {}, destroy() {},
  };
  const audio = hostAudio({ createInnerAudioContext: () => node }, { bgm: 'core/audio/bgm.mp3' }, silent);
  audio.unlock();
  audio.play('bgm', 'bgm', 'Music', 0.5, 1, 3, true, false, silent);
  assert.equal(node.startTime, 3);
  assert.equal(node.loop, true);
  [...ticks.values()][0]();
  audio.update('bgm', 0.8, false);
  for (let i = 0; i < 7; i++) [...ticks.values()][0]();
  assert.equal(node.volume, 0.8);
  assert.equal(ticks.size, 0);
  audio.update('bgm', 0.3, true);
  assert(node.paused);
  audio.setHidden(true);
  audio.update('bgm', 0.2, false);
  assert(node.paused);
  audio.setHidden(false);
  assert(!node.paused);
  assert.equal(node.volume, 0.2);
  audio.stop('bgm');
});

test('all shipped stations resolve their tracks without engine audio duplication', async () => {
  const { readPack } = await import('../split-pck.mjs');
  const manifest = require(path.join(packageRoot, 'production-manifest'));
  const tracks = Object.entries(manifest.audio);
  const sources = readdirSync(path.join(__dirname, '../../../assets'), { recursive: true })
    .filter(name => /\.(mp3|wav|ogg)$/.test(name))
    .filter(name => manifest.stations.bridge || !name.startsWith('bridge-play/'))
    .map(name => 'res://assets/' + name.split(path.sep).join('/').replace(/\.(wav|ogg)$/, '.mp3'));
  assert.deepEqual(Object.keys(manifest.audio).sort(), sources.sort());
  assert.equal(new Set(tracks.map(([, local]) => local)).size, sources.length);
  for (const cue of ['chart_select', 'chart_page']) {
    assert.equal(manifest.audio['res://assets/chart-play/' + cue + '.mp3'], 'core/audio/chart-play/' + cue + '.mp3');
  }
  const played = [];
  const audio = hostAudio({ createInnerAudioContext: () => ({
    paused: true, play() { this.paused = false; played.push(this.src); this.onplay(); },
    pause() { this.paused = true; }, destroy() {},
    onPlay(fn) { this.onplay = fn; }, onEnded() {}, onError() {},
  }) }, manifest.audio, silent);
  audio.unlock();
  for (const [key, local] of tracks) {
    assert(readFileSync(path.join(packageRoot, local)).length > 0, key);
    audio.play(key, key, 'SFX', 0.5, 1, 0, false, false, silent);
    audio.stop(key);
  }
  assert.deepEqual(played.sort(), tracks.map(([, local]) => local).sort());
  for (const station of ['core', ...Object.keys(manifest.stations)]) {
    const pack = readFileSync(station === 'core' ? path.join(packageRoot, 'core/game.zip') : stationPackFile(station));
    const directory = Number(pack.readBigUInt64LE(32));
    assert.notEqual(pack.toString('utf8', directory + 8, directory + 14), 'res://');
    for (const name of readPack(pack).entries.keys()) {
      assert(!/\.(?:mp3str|sample|oggstr|mp3|wav|ogg)(?:\.import)?$/.test(name), station + '/' + name);
    }
  }
});

test('move snapshots are merged for 300 ms, and exit/background/checkpoint writes are immediate', () => {
  const { wx, fs, files } = fixture();
  const timers = new Map();
  let nextId = 0;
  const mirror = saveMirror(wx, silent, {
    schedule(callback, delay) { assert.equal(delay, 300); timers.set(++nextId, callback); return nextId; },
    cancel(id) { timers.delete(id); },
  });
  const name = 'packing-v2.cfg';
  mirror.restore({ copyToFS: silent });
  const savePath = '/wechat/packabunchas-godot/' + name;
  const encode = n => encodeBase64(Uint8Array.of(n));
  const read = () => new Uint8Array(files.get(savePath))[0];
  const rename = fs.renameSync;
  let moves = 0;
  fs.renameSync = (a, b) => { moves++; rename(a, b); };
  assert(mirror.commit(name, encode(10), false));
  assert(mirror.commit(name, encode(20), false));
  assert.equal(timers.size, 1);
  assert.equal(moves, 0);
  [...timers.values()][0]();
  assert.equal(read(), 20);
  assert.equal(moves, 1);
  assert(mirror.commit(name, encode(30), false));
  assert(mirror.commit(name, encode(40)));
  assert.equal(read(), 40);
  assert.equal(timers.size, 0);
  assert(mirror.commit(name, encode(50), false));
  fs.renameSync = () => { throw new Error('disk full'); };
  assert.equal(mirror.flush(), false);
  assert.equal(read(), 40);
  fs.renameSync = rename;
  assert.equal(mirror.flush(), true);
  const restored = {};
  saveMirror(wx, silent).restore({ copyToFS: (key, bytes) => { restored[key] = new Uint8Array(bytes)[0]; } });
  assert.deepEqual(restored, { ['/userfs/packabunchas/' + name]: 50 });
});

test('chart gesture authorization and claim checkpoints bypass the 300 ms merge queue', () => {
  const { wx, fs, files } = fixture();
  const timers = new Map();
  const events = [];
  const mirror = saveMirror(wx, (event, value) => events.push([event, value]), {
    schedule(callback, delay) { timers.set(delay, callback); return delay; },
    cancel(id) { timers.delete(id); },
  });
  const key = 'star-chart-puzzle/j07.cfg';
  mirror.restore({ copyToFS: silent });
  const destination = '/wechat/packabunchas-godot/' + key;
  const payload = encodeBase64(Uint8Array.of(7, 11, 19));
  for (const phase of ['authorize', 'request', 'receipt', 'claim']) {
    assert.equal(mirror.commit(key, payload, true), true, phase);
    assert.deepEqual(new Uint8Array(files.get(destination)), Uint8Array.of(7, 11, 19), phase + ' commits synchronously');
    assert.equal(timers.size, 0, phase + ' leaves no delayed write');
  }
  assert.equal(events.filter(([event]) => event === 'save_file_committed').length, 4);
});

test('failed merged saves retry 300/1000/3000 ms then sleep without dropping pending bytes', () => {
  const { wx, fs, files } = fixture();
  const timers = new Map();
  const delays = [];
  let nextId = 0;
  const mirror = saveMirror(wx, silent, {
    schedule(callback, delay) { delays.push(delay); timers.set(++nextId, callback); return nextId; },
    cancel(id) { timers.delete(id); },
  });
  const key = 'packing-v2.cfg';
  mirror.restore({ copyToFS: silent });
  const destination = '/wechat/packabunchas-godot/' + key;
  const rename = fs.renameSync;
  fs.renameSync = () => { throw new Error('disk full'); };
  mirror.commit(key, encodeBase64(Uint8Array.of(77)), false);
  assert.deepEqual(delays, [300]);
  for (const expected of [300, 1000, 3000]) {
    const callbacks = [...timers.values()];
    assert.equal(callbacks.length, 1);
    timers.clear();
    callbacks[0]();
    assert.equal(delays.at(-1), expected);
  }
  const finalRetry = [...timers.values()];
  assert.equal(finalRetry.length, 1);
  timers.clear();
  finalRetry[0]();
  assert.equal(timers.size, 0, 'three failed retries must stop the timer');
  assert.equal(files.has(destination), false);
  assert.equal(mirror.flush(), false, 'an explicit flush still attempts the retained bytes');
  assert.equal(timers.size, 0, 'exhausted retries must not spin');
  fs.renameSync = rename;
  assert.equal(mirror.flush(), true, 'a later explicit or lifecycle flush still retries pending bytes');
  assert.equal(new Uint8Array(files.get(destination))[0], 77);
});

function frameGateFixture(onSleep, sample) {
  const { createFrameGate } = require('../host/frame-gate');
  const state = { now: 0, native: null, rendered: 0, timer: null, active: false, sleeps: 0 };
  state.gate = createFrameGate({
    now: () => state.now,
    request(fn) { assert.equal(state.native, null); state.native = fn; },
    timeout(fn, delay) { state.timer = { fn, at: state.now + delay }; return 1; },
    cancel() { state.timer = null; },
    sample(fn, timestamp, isActive) {
      state.active = isActive;
      if (sample) sample(fn, timestamp, isActive);
      else fn(timestamp);
    },
    onSleep: onSleep ? () => { state.sleeps++; onSleep(); } : undefined,
  });
  state.tick = at => {
    state.now = at;
    if (state.timer?.at <= state.now) { const { fn } = state.timer; state.timer = null; fn(); }
    if (state.native) { const callback = state.native; state.native = null; callback(state.now); }
  };
  state.frame = () => { state.rendered++; state.gate.request(state.frame); };
  return state;
}

test('120 Hz native callbacks are hard-capped to 60 engine callbacks per second', () => {
  const f = frameGateFixture();
  f.gate.request(f.frame);
  for (let n = 0; n <= 240; n++) f.tick(n * 1000 / 120);
  const before = f.rendered;
  for (let n = 241; n <= 480; n++) f.tick(n * 1000 / 120);
  const callbacks = f.rendered - before;
  assert(callbacks >= 119 && callbacks <= 120, 'expected 60 fps over the second two-second window, got ' + callbacks / 2);
});

test('still reaches zero Hz and every wake path resumes the retained engine callback', () => {
  const f = frameGateFixture();
  f.gate.setActivity('still', false);
  f.gate.request(f.frame);
  f.tick(0);
  assert.equal(f.rendered, 1, 'the first still frame must paint');
  for (let n = 1; n <= 120; n++) f.tick(n * 1000 / 120);
  const settled = f.rendered;
  for (let n = 121; n <= 240; n++) f.tick(n * 1000 / 120);
  assert.equal(f.rendered - settled, 0, 'engineCallbacks must be zero after the wake tail');
  assert.equal(f.native, null);
  assert.equal(f.timer, null);

  f.gate.touch('touch_start', 1);
  assert(f.native, 'touch must request an immediate frame');
  f.tick(2010);
  assert.equal(f.rendered, settled + 1);
  assert(f.active);
  f.gate.touch('touch_end', 0);
  for (let n = 1; n <= 60; n++) f.tick(2010 + n * 1000 / 120);
  const afterTouch = f.rendered;
  for (let n = 61; n <= 120; n++) f.tick(2010 + n * 1000 / 120);
  assert.equal(f.rendered, afterTouch, 'touch tail must return to zero Hz');

  f.gate.setActivity('breathing', false);
  assert(f.native, 'activity change must wake a sleeping page');
  f.tick(3020);
  assert.equal(f.rendered, afterTouch + 1);
  f.gate.setActivity('still', false);
  f.tick(3030);
  assert.equal(f.rendered, afterTouch + 2);
  const afterActivity = f.rendered;
  f.tick(3500);
  assert.equal(f.rendered, afterActivity);

  f.gate.setHidden(true);
  f.gate.setHidden(false);
  assert(f.native, 'foreground resume must request a frame');
  f.tick(3510);
  assert.equal(f.rendered, afterActivity + 1);
  for (let n = 1; n <= 60; n++) f.tick(3510 + n * 1000 / 120);
  const afterShow = f.rendered;
  f.gate.wake();
  assert(f.native, 'explicit asynchronous completion must wake the retained callback');
  f.tick(4020);
  assert.equal(f.rendered, afterShow + 1);
  f.tick(4500);
  assert.equal(f.rendered, afterShow + 1, 'an explicit wake paints once then returns to sleep');
});

test('breathing retains 15 Hz after its wake frame', () => {
  const f = frameGateFixture();
  f.gate.setActivity('breathing', false);
  f.gate.request(f.frame);
  f.tick(0);
  f.tick(1000);
  const before = f.rendered;
  for (let n = 1; n <= 300; n++) f.tick(1000 + n * 1000 / 60);
  assert(f.rendered - before >= 74 && f.rendered - before <= 76, 'settled order feedback uses 15 idle frames per second');
  assert(!f.active);
});

test('clock uses a 1 Hz timer without rAF idle spinning', () => {
  const f = frameGateFixture();
  f.gate.setActivity('clock', false);
  f.gate.request(f.frame);
  f.tick(0);
  assert.equal(f.rendered, 1, 'first clock frame paints');
  f.tick(500);
  assert.equal(f.rendered, 1, 'no rAF callback runs between minute-clock ticks');
  assert.equal(f.native, null, 'clock waits on a timer, not a native frame');
  assert(f.timer, 'clock has a low-frequency timer');
  f.tick(1000);
  assert.equal(f.rendered, 2, 'one engine callback runs after one second');
  assert.equal(f.native, null);
  assert(f.timer, 'the next one-second tick is timer-driven');
  assert(!f.active);
  f.tick(2000);
  assert.equal(f.rendered, 3);
});

test('hint callbacks wake a zero Hz retained engine callback before reporting', () => {
  const vm = require('node:vm');
  const events = [];
  let hintReport;
  const pending = () => new Promise(() => {});
  const noop = () => {};
  const bridge = { report(event, value) { events.push(['report', event, value]); }, getWindowInfoJson: () => '{}' };
  const gate = { wake() { events.push(['wake']); }, request: noop, touch: noop, setActivity: noop, setHidden: noop };
  const modules = {
    './boot-status': { createBootStatus: () => ({ observe: noop, fail: noop }) },
    './bridge': { createBridge: () => bridge },
    './startup-screen': { paintStartupScreen: () => ({ stage: noop, update: noop, finish: noop }) },
    './entropy': { prepareEntropy: pending },
    './bootstrap': { loadSubpackage: pending, probeLocalWasm: pending },
    './runtime-adapter': { startRuntime: noop },
    './saves': { saveMirror: () => ({}) },
    './audio': { hostAudio: () => ({ unlock: noop }) },
    './station-packs': { stationPackLoader: () => ({}) },
    './frame-gate': { createFrameGate: () => gate },
    './performance': { createPerformance: () => ({}) },
    './hint-channels': { createHintChannels(wx, config, report) { hintReport = report; return { hintChannelBusy: () => false }; } },
    './chart-images': require('../host/chart-images'),
    './production-manifest': { hints: {}, audio: {}, stations: {}, quietPreview: true },
  };
  vm.runInNewContext(readFileSync(require.resolve('../host/game.js'), 'utf8'), {
    require(name) { assert(name in modules, name); return modules[name]; },
    console: { log: noop }, Date, setTimeout,
    wx: { onTouchStart: noop, onHide: noop, onShow: noop, createCanvas: () => ({}) },
  }, { filename: 'production-game.js' });
  events.length = 0;
  assert.equal(typeof hintReport, 'function');
  hintReport('hint_channel_result', { status: 'video_complete' });
  bridge.requestChartImage('', status => events.push(['image', status]));
  assert.deepEqual(events, [
    ['wake'],
    ['report', 'hint_channel_result', { status: 'video_complete' }],
    ['wake'],
    ['image', 'unavailable'],
  ]);
});

test('ambient Home holds smooth 30 fps even with mobile frame CPU cost', () => {
  const { createFrameGate } = require('../host/frame-gate');
  let now = 0;
  let native = null;
  let rendered = 0;
  let timer = null;
  const gate = createFrameGate({
    now: () => now,
    request(fn) { assert.equal(native, null); native = fn; },
    timeout(fn, delay) { timer = { fn, at: now + delay }; return 1; },
    cancel() { timer = null; },
    sample(fn, timestamp) { fn(timestamp); },
  });
  const frame = () => {
    rendered++;
    now += 18;
    gate.request(frame);
  };
  gate.setActivity('ambient', false);
  gate.request(frame);
  for (let n = 0; n <= 300; n++) {
    now = n * 1000 / 60;
    if (timer?.at <= now) { const { fn } = timer; timer = null; fn(); }
    if (native) { const callback = native; native = null; callback(now); }
  }
  assert(rendered >= 145 && rendered <= 155, 'expected ~30 fps over 5 s, got ' + rendered);
});


test('touch without an accepting subscriber wakes the gate without touch JSON serialization', t => {
  const { createBridge } = require('../../wechat-smoke/host/bridge');
  const handlers = {};
  const wx = {
    onTouchStart(fn) { handlers.start = fn; },
    offTouchStart() {},
  };
  const wakes = [];
  const bridge = createBridge(wx, {
    traceTouches: false,
    log: silent,
    onTouch: (event, count) => wakes.push([event, count]),
  });
  let calls = 0;
  const subscriber = () => { calls++; };
  bridge.subscribe(subscriber, false);
  const stringify = t.mock.method(JSON, 'stringify', () => { throw new Error('unexpected touch serialization'); });
  handlers.start({ touches: [{ identifier: 1, clientX: 20, clientY: 30 }], changedTouches: [], timeStamp: 10 });
  assert.equal(stringify.mock.callCount(), 0);
  assert.equal(calls, 0);
  assert.deepEqual(wakes, [['touch_start', 1]]);
  bridge.dispose();
});


test('disabled production performance leaves WebGL methods and frame callbacks unwrapped', () => {
  const { createPerformance } = require('../host/performance');
  const perf = createPerformance(() => 0, () => assert.fail('production performance must not report'), false);
  const gl = { drawElements() {}, drawArrays() {}, bufferSubData() {} };
  const original = { ...gl };
  perf.attach(gl);
  for (const name of Object.keys(original)) assert.equal(gl[name], original[name], name);
  let callbacks = 0;
  assert.equal(perf.frame(() => { callbacks++; return 'engine-result'; }, 0, true), 'engine-result');
  assert.equal(callbacks, 1);
});


test('performance logs aggregate actual GL draws and uploads at five-second intervals', () => {
  const { createPerformance } = require('../host/performance');
  let now = 0;
  const logs = [];
  const perf = createPerformance(() => now, (event, row) => logs.push({ event, ...row }), true);
  const gl = { drawElements() {}, drawArrays() {}, bufferSubData() {} };
  perf.attach(gl);
  perf.setMemory(100, 80);
  for (let i = 0; i < 50; i++) {
    now = i * 100;
    perf.frame(() => { gl.drawElements(0, 6); gl.bufferSubData(); now += 2; }, now, true);
  }
  assert.equal(logs.length, 0);
  now = 5000;
  perf.frame(() => {}, now, false);
  assert.equal(logs[0].event, 'perf_window');
  assert.equal(logs[0].avgRenderFps, 10);
  assert.equal(logs[0].avgDrawCalls, 1);
  assert.equal(logs[0].avgVertices, 6);
  assert.equal(logs[0].bufferSubDataPerSec, 10);
  assert.equal(logs[0].maxFrameMs, 2);
  assert.equal(logs[0].maxFrameAgeMs, 5000, 'the first longest callback started five seconds before this report');
  assert.equal(logs[0].videoBytes, 100);
  assert.equal(logs[0].textureBytes, 80);
  for (now = 5100; now <= 10000; now += 100) perf.frame(() => {}, now, false);
  assert.equal(logs.length, 2);
  assert.equal(logs[1].idleRatio, 1);
  assert.equal(logs[1].avgRenderFps, 0);
  assert.equal(logs[1].maxFrameAgeMs, null, 'an empty-cost window inherits no earlier peak');
});

test('performance separates expensive draws from idle callbacks and measures active stalls', () => {
  const { createPerformance } = require('../host/performance');
  let now = 0;
  const logs = [];
  const perf = createPerformance(() => now, (event, row) => logs.push({ event, ...row }), true);
  const gl = { drawElements() {}, drawArrays() {} };
  perf.attach(gl);
  perf.startProbe('mixed');
  perf.frame(() => { gl.drawArrays(0, 0, 6); now += 60; }, 0, true);
  now = 80;
  perf.frame(() => { now += 1; }, now, true);
  now = 100;
  perf.frame(() => { now += 1; }, now, false);
  now = 225;
  perf.frame(() => { now += 1; }, now, false);
  now = 350;
  perf.frame(() => { gl.drawElements(0, 6); now += 40; }, now, true);
  now = 400;
  perf.frame(() => { now += 1; }, now, true);
  perf.endProbe('mixed');
  const row = logs[0];
  assert.equal(row.renderedFrames, 2);
  assert.equal(row.avgRenderCpuMs, 50, 'idle callbacks must not dilute draw CPU cost');
  assert.equal(row.activeFrames, 4);
  assert.equal(row.activeRenderedFrames, 2);
  assert.equal(row.avgActiveCpuMs, 25.5);
  assert.equal(row.maxActiveFrameIntervalMs, 80, '125 ms intentional idle gaps are excluded');
  assert.equal(row.activeIntervalsOver50Ms, 1);
  assert.equal(row.activeCallbackFps, 2000 / 130);
  now = 500;
  perf.startProbe('next');
  now = 900;
  perf.frame(() => {}, now, true);
  perf.endProbe('next');
  assert.equal(logs[1].maxActiveFrameIntervalMs, 0, 'probe excludes intervals that began before it');
  perf.resetWindow();
  now = 5000;
  perf.startProbe('resume');
  perf.frame(() => {}, now, true);
  perf.endProbe('resume');
  assert.equal(logs[2].activeIntervalsOver50Ms, 0, 'background time is not an active stall');
});

test('drag telemetry emits one semantic summary including release work, same-frame cancellation and background', () => {
  const { createPerformance } = require('../host/performance');
  let now = 0;
  const logs = [];
  const perf = createPerformance(() => now, (event, row) => logs.push({ event, ...row }), true);
  const gl = { drawElements() {}, drawArrays() {} };
  perf.attach(gl);
  perf.frame(() => { now += 5; }, 0, true);
  assert.equal(logs.length, 0, 'active animation alone is not a drag');
  now = 100;
  perf.frame(() => {
    perf.interaction({ phase: 'start', name: 'drag', level: 9 });
    gl.drawElements(0, 6);
    now += 5;
  }, now, true);
  now = 180;
  perf.frame(() => {
    perf.interaction({ phase: 'end', name: 'drag' });
    now += 70;
    gl.drawElements(0, 6);
    assert.equal(logs.length, 0, 'release summary waits for the complete frame');
  }, now, true);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].event, 'packing_interaction_perf');
  assert.equal(logs[0].level, 9);
  assert.equal(logs[0].activeFrames, 2);
  assert.equal(logs[0].maxFrameMs, 70);
  assert.equal(logs[0].maxActiveFrameIntervalMs, 80);
  perf.interaction({ phase: 'end', name: 'drag' });
  assert.equal(logs.length, 1, 'duplicate cancellation is ignored');
  now = 300;
  perf.frame(() => {
    perf.interaction({ phase: 'start', name: 'drag', level: 10 });
    perf.interaction({ phase: 'end', name: 'drag' });
    now += 3;
  }, now, true);
  assert.equal(logs[1].activeFrames, 1, 'same-frame motion/release is still sampled');
  assert.equal(logs[1].maxFrameMs, 3);
  assert.equal(logs[1].maxActiveFrameIntervalMs, 0, 'the previous drag interval cannot leak');
  now = 400;
  perf.interaction({ phase: 'start', name: 'drag', level: 11 });
  perf.interaction({ phase: 'end', name: 'drag', reason: 'background' });
  assert.equal(logs[2].reason, 'background');
  perf.resetWindow();
  now = 5000;
  perf.frame(() => {}, now, true);
  assert.equal(logs.length, 3, 'background drag cannot continue into the next foreground');
  const quiet = createPerformance(() => now, () => assert.fail('quiet build logs no interactions'), false);
  quiet.interaction({ phase: 'start', name: 'drag' });
  quiet.interaction({ phase: 'end', name: 'drag' });
});

test('chart and signal drag samples stay separate and locate the gap outside the previous callback', () => {
  const { createPerformance } = require('../host/performance');
  const logs = [];
  let now = 0;
  const perf = createPerformance(() => now, (event, row) => logs.push({ event, ...row }), true);
  const start = { phase: 'start', name: 'drag', level: 'J09' };
  const end = { phase: 'end', name: 'drag' };
  perf.frame(() => {
    perf.interaction(start, 'chart_interaction');
    now += 8;
  }, now, true);
  perf.interaction(end, 'signal_interaction');
  assert.equal(logs.length, 0);
  now = 85;
  perf.frame(() => {
    perf.interaction(end, 'chart_interaction');
    now += 20;
  }, now, true);
  assert.equal(logs[0].event, 'chart_interaction_perf');
  assert.equal(logs[0].level, 'J09');
  assert.equal(logs[0].maxActiveFrameIntervalMs, 85);
  assert.equal(logs[0].peakIntervalCpuMs, 8);
  assert.equal(logs[0].peakIntervalWaitMs, 77);
  assert.equal(logs[0].maxFrameMs, 20);
  perf.interaction({ ...start, level: 'S08' }, 'signal_interaction');
  perf.interaction({ ...end, reason: 'background' });
  perf.interaction(end, 'signal_interaction');
  assert.equal(logs.length, 2);
  assert.equal(logs[1].event, 'signal_interaction_perf');
  assert.equal(logs[1].reason, 'background');
  assert.equal(logs[1].peakIntervalWaitMs, null);
});

test('chart drag preserves the lift, move, release and following callback as separate measurements', () => {
  const logs = [];
  let now = 0;
  const perf = require('../host/performance').createPerformance(() => now,
    (event, row) => logs.push({ event, ...row }), true);
  const drag = payload => perf.interaction({ name: 'drag', ...payload }, 'chart_interaction');
  const lift = { selection: 'switch', selectMs: 3, refreshMs: 4 };
  const release = { result: 'valid', resolveMs: 8, refreshMs: 3 };
  perf.frame(() => { drag({ phase: 'start', level: 'J12' }); now += 52; }, 0, true);
  now = 53;
  perf.frame(() => { now += 9; }, now, true);
  now = 83;
  perf.frame(() => { drag({ phase: 'end', lift, release }); now += 19; }, now, true);
  assert.equal(logs.length, 1);
  const summary = logs[0];
  assert.equal(summary.event, 'chart_interaction_perf');
  assert.equal(summary.liftFrameMs, 52);
  assert.equal(summary.moveMaxFrameMs, 9);
  assert.equal(summary.releaseFrameMs, 19);
  assert.equal(summary.peakIntervalPhase, 'lift');
  assert.deepEqual(summary.lift, lift);
  assert.deepEqual(summary.release, release);
  now = 107;
  perf.frame(() => { now += 63; }, now, true);
  perf.frame(() => {}, now, true);
  assert.equal(logs.length, 2);
  assert.equal(logs[1].event, 'chart_after_release');
  assert.equal(logs[1].dragId, summary.dragId);
  assert.equal(logs[1].frameMs, 63);
  assert.equal(logs[1].waitMs, 5);
  assert.equal(summary.maxActiveFrameIntervalMs, 53);
  assert.equal(summary.peakIntervalWaitMs, 1);
  assert.equal(summary.maxFrameMs, 52);
});

test('chart reports unknown drawing work when native GL counters cannot be wrapped', () => {
  for (const locked of [false, true]) {
    const logs = [];
    const perf = require('../host/performance').createPerformance(() => 0, (_, row) => logs.push(row), true);
    const gl = { drawElements() {}, drawArrays() {} };
    perf.attach(locked ? Object.freeze(gl) : gl);
    for (const phase of ['start', 'end', null]) {
      perf.frame(() => {
        if (phase) perf.interaction({ name: 'drag', phase, level: 'J12' }, 'chart_interaction');
        gl.drawElements(0, 12);
      }, 0, true);
    }
    const [summary, next] = logs;
    for (const count of [summary.avgDrawCalls, summary.liftDrawCalls, summary.releaseDrawCalls, next.drawCalls]) {
      assert.equal(count, locked ? null : 1);
    }
    assert.equal(next.vertices, locked ? null : 12);
  }
});

test('a same-callback re-grab keeps both drags and only pairs the final release', () => {
  let now = 0;
  const logs = [];
  const perf = require('../host/performance').createPerformance(() => now,
    (event, row) => logs.push({ event, ...row }), true);
  const start = () => perf.interaction({ name: 'drag', phase: 'start', level: 'J12' }, 'chart_interaction');
  const end = result => perf.interaction({ name: 'drag', phase: 'end', release: { result } }, 'chart_interaction');
  perf.frame(start, now, true);
  now = 17;
  perf.frame(() => { end('outside'); start(); now += 9; }, now, true);
  now = 34;
  perf.frame(() => { now += 21; }, now, true);
  now = 56;
  perf.frame(() => end('valid'), now, true);
  now = 73;
  perf.frame(() => {}, now, true);
  assert.deepEqual(logs.map(x => [x.event, x.dragId, x.release?.result]), [
    ['chart_interaction_perf', 1, 'outside'], ['chart_interaction_perf', 2, 'valid'],
    ['chart_after_release', 2, undefined],
  ]);
  assert.equal(logs[0].releaseFrameMs, 9);
  assert.equal(logs[1].liftFrameMs, 9);
  assert.equal(logs[1].moveMaxFrameMs, 21);
});

test('a chart touch between callbacks keeps input work separate from the first paint', () => {
  const logs = [];
  let now = 0;
  const perf = require('../host/performance').createPerformance(() => now,
    (event, row) => logs.push({ event, ...row }), true);
  perf.interaction({ name: 'drag', phase: 'start', level: 'J12' }, 'chart_interaction');
  now = 12;
  perf.frame(() => { now += 15; }, now, true);
  now = 45;
  perf.interaction({ name: 'drag', phase: 'end' }, 'chart_interaction');
  assert.equal(logs[0].liftInFrame, false);
  assert.equal(logs[0].liftFrameMs, 15);
  assert.equal(logs[0].moveMaxFrameMs, null);
  assert.equal(logs[0].releaseFrameMs, null);
  assert.equal(logs[0].peakIntervalPhase, null);
  perf.interaction({ name: 'drag', phase: 'end', reason: 'background' });
  perf.frame(() => {}, 45, true);
  assert.equal(logs.length, 1);
});

test('chart samples isolate cancellation, idle, background and immediate re-grabs', () => {
  const logs = [];
  let now = 0;
  const perf = require('../host/performance').createPerformance(() => now,
    (event, row) => logs.push({ event, ...row }), true);
  const begin = () => perf.interaction({ phase: 'start', name: 'drag', level: 'J12' }, 'chart_interaction');
  const end = reason => perf.interaction({ phase: 'end', name: 'drag', reason }, 'chart_interaction');
  const tick = fn => {
    now += 13;
    perf.frame(() => { fn(); now += 4; }, now, true);
  };
  tick(() => { begin(); end('cancelled'); });
  tick(() => {});
  assert.equal(logs[0].peakIntervalPhase, null);
  assert.equal(logs[0].releaseFrameMs, null);
  tick(begin);
  tick(() => end('ended'));
  perf.markIdle();
  tick(begin);
  tick(() => end('ended'));
  perf.resetWindow();
  tick(begin);
  tick(() => end('ended'));
  tick(begin);
  tick(() => { now += 46; });
  tick(() => end('cancelled'));
  assert.equal(logs[4].peakIntervalPhase, 'move');
  assert.equal(logs[4].moveMaxFrameMs, 50);
  begin();
  end('background');
  tick(() => {});
  assert.equal(logs.length, 6);
  assert.equal(new Set(logs.map(row => row.dragId)).size, 6);
  assert(logs.every(row => row.event === 'chart_interaction_perf'));
});

test('skiff measures only visible callbacks including paced frames and splits trips on background', () => {
  const { createPerformance } = require('../host/performance');
  let now = 0;
  const logs = [];
  const perf = createPerformance(() => now, (event, row) => logs.push({ event, ...row }), true);
  const gl = { drawElements() {}, drawArrays() {} };
  perf.attach(gl);
  perf.frame(() => {}, now, false);
  now = 500;
  perf.frame(() => { perf.skiff(true); gl.drawArrays(1, 0, 4); now += 7; }, now, false);
  now = 566;
  perf.frame(() => { perf.skiff(true); now += 18; }, now, false);
  now = 600;
  perf.frame(() => { gl.drawArrays(1, 0, 4); }, now, true);
  perf.skiff(false, 'background');
  perf.skiff(false);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].event, 'home_skiff_perf');
  assert.equal(logs[0].reason, 'background');
  assert.equal(logs[0].frames, 3);
  assert.equal(logs[0].renderedFrames, 2);
  assert.equal(logs[0].callbackFps, 20);
  assert.equal(logs[0].intervalsOver50Ms, 1);
  assert.equal(logs[0].maxIntervalMs, 66);
  assert.equal(logs[0].peakIntervalCpuMs, 7);
  assert.equal(logs[0].peakIntervalWaitMs, 59);
  assert.equal(logs[0].maxFrameMs, 18);
  now += 60000;
  perf.resetWindow();
  perf.skiff(true);
  perf.frame(() => {}, now, false);
  now += 33;
  perf.frame(() => perf.skiff(false), now, false);
  assert.equal(logs[1].frames, 1);
  assert.equal(logs[1].callbackFps, null);
  assert.equal(logs[1].maxIntervalMs, 0);
  const quiet = createPerformance(() => now, () => assert.fail('disabled skiff trace'), false);
  quiet.skiff(true);
  quiet.frame(() => {}, now, false);
  quiet.skiff(false);
});

test('0 Hz onSleep closes active telemetry intervals without changing frame pacing', () => {
  const { createPerformance } = require('../host/performance');
  const logs = [];
  let f;
  const perf = createPerformance(() => f?.now ?? 0, (event, row) => logs.push({ event, ...row }), true);
  f = frameGateFixture(() => perf.markIdle(), (fn, timestamp, active) => perf.frame(fn, timestamp, active));
  perf.startProbe('sleep-boundary');
  f.gate.request(f.frame);
  f.tick(0);
  f.tick(16);
  f.gate.setActivity('still', false);
  f.tick(32);
  assert.equal(f.sleeps, 1, 'the retained still callback must emit one sleep notification');
  f.gate.touch('touch_start', 1);
  f.tick(11600);
  f.gate.touch('touch_end', 0);
  f.tick(11616);
  perf.endProbe('sleep-boundary');
  const result = logs.find(row => row.event === 'qa_perf_result');
  assert(result);
  assert.equal(result.maxActiveFrameIntervalMs, 16,
    'an 11,568 ms still sleep must not become an active-frame stall: ' + JSON.stringify(result));
  assert.equal(result.activeIntervalsOver50Ms, 0);
  f.gate.wake();
  f.tick(13000);
  assert.equal(f.sleeps, 2, 'a later completed sleep emits one new notification');
});

function measuredGate() {
  const { createPerformance } = require('../host/performance');
  let f, result;
  const perf = createPerformance(() => f?.now ?? 0, (event, row) => {
    if (event === 'qa_perf_result') result = row;
  }, true);
  f = frameGateFixture(() => perf.markIdle(), perf.frame);
  perf.startProbe('paced-wake');
  f.summary = () => { perf.endProbe('paced-wake'); return result; };
  return f;
}

for (const [page, wakeAt, next] of [['clock', 1257, 1267], ['breathing', 335, 350], ['ambient', 305, 317]]) {
  test(page + ' waits interrupted by a touch do not count as continuous active rendering', () => {
    const f = measuredGate();
    f.gate.setActivity(page, false);
    f.gate.touch('touch_end', 0);
    const frame = () => { f.rendered++; f.now += 2; f.gate.request(frame); };
    f.gate.request(frame);
    for (let n = 0; n * 1000 / 60 < wakeAt; n++) f.tick(Math.round(n * 1000 / 60));
    assert.equal(f.rendered, 18, 'the last active frame starts at 283 ms');
    f.now = wakeAt;
    f.gate.touch('touch_start', 1);
    assert.equal(f.timer, null);
    f.tick(next);
    f.tick(next + 17);
    assert.equal(f.rendered, 20);
    const result = f.summary();
    assert.equal(result.maxFrameMs, 2);
    assert.equal(result.activeFrames, 20);
    assert.equal(result.maxActiveFrameIntervalMs, 17);
    assert.equal(result.activeIntervalsOver50Ms, 0);
    assert.equal(result.activeCallbackFps, 18000 / 300);
  });
}

test('busy work interrupts a timer armed inside a frame and subsequent active stalls still count', () => {
  const f = measuredGate();
  f.gate.request(() => {
    f.gate.setActivity('clock', false);
    f.gate.request(f.frame);
  });
  f.tick(0);
  assert(f.timer);
  f.now = 500;
  f.gate.setActivity('clock', true);
  f.tick(517);
  f.tick(597);
  const result = f.summary();
  assert.equal(result.activeFrames, 3);
  assert.equal(result.maxActiveFrameIntervalMs, 80);
  assert.equal(result.activeIntervalsOver50Ms, 1);
});

test('a transient page change without an actual idle wait preserves a real active stall', () => {
  for (const page of ['clock', 'breathing', 'ambient']) {
    const f = measuredGate();
    f.gate.request(() => {
      f.gate.setActivity(page, false);
      f.gate.request(f.frame);
      f.gate.setActivity(page, true);
      f.now += 72;
    });
    f.tick(0);
    f.tick(80);
    const result = f.summary();
    assert.equal(result.maxFrameMs, 72, page);
    assert.equal(result.maxActiveFrameIntervalMs, 80, page);
    assert.equal(result.activeIntervalsOver50Ms, 1, page);
  }
});

test('a callback outlasting its 15 Hz timer and an early 120 Hz tick do not imply idle time', () => {
  for (const page of ['breathing', 'ambient']) {
    const f = measuredGate();
    f.gate.request(() => {
      f.gate.setActivity(page, false);
      f.gate.request(f.frame);
      if (page === 'breathing') f.now += 72;
    });
    f.tick(0);
    if (page === 'ambient') f.tick(8); // Even 60 Hz would have skipped this tick.
    f.gate.setActivity(page, true);
    f.tick(80);
    assert.equal(f.summary().maxActiveFrameIntervalMs, 80, page);
  }
});
