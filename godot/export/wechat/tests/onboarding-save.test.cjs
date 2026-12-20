'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { saveMirror, encodeBase64 } = require('../host/saves');

function fixture(initial = {}) {
  const files = new Map(Object.entries(initial).map(([key, value]) => [key, Buffer.from(value)]));
  const writes = [];
  const fs = {
    accessSync(path) {
      if (path === '/mock/packabunchas-godot' || path === '/mock') return;
      const key = path.replace('/mock/packabunchas-godot/', '');
      if (key === 'star-chart-puzzle' && [...files.keys()].some(name => name.startsWith(key + '/'))) return;
      if (!files.has(key)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    },
    readdirSync(path) {
      if (path === '/mock') return ['packabunchas-godot'];
      if (path === '/mock/packabunchas-godot') return [...new Set([...files.keys()].map(key => key.split('/')[0]))];
      if (path === '/mock/packabunchas-godot/star-chart-puzzle') return [...files.keys()].filter(key => key.startsWith('star-chart-puzzle/')).map(key => key.split('/')[1]);
      throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    },
    readFileSync(path) {
      const key = path.replace('/mock/packabunchas-godot/', '');
      if (!files.has(key)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
      return files.get(key);
    },
    writeFileSync(path, bytes) {
      const key = path.replace('/mock/packabunchas-godot/', '');
      files.set(key, Buffer.from(bytes));
      writes.push(key);
    },
    renameSync(source, destination) {
      const from = source.replace('/mock/packabunchas-godot/', '');
      const to = destination.replace('/mock/packabunchas-godot/', '');
      if (!files.has(from)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
      files.set(to, files.get(from));
      files.delete(from);
    },
    unlinkSync(path) {
      files.delete(path.replace('/mock/packabunchas-godot/', ''));
    },
    mkdirSync() {},
  };
  const wx = { env: { USER_DATA_PATH: '/mock' }, getFileSystemManager: () => fs };
  const mirror = saveMirror(wx, () => {}, { schedule: () => 0, cancel: () => {}, now: () => 1 });
  return { files, writes, fs, mirror };
}

test('onboarding.cfg is restored and committed without widening other paths', () => {
  const original = Buffer.from('[onboarding]\nrecord={"version":1,"direct_p01_shown":true,"station_entered":false}\n');
  const { files, mirror } = fixture({ 'onboarding.cfg': original });
  const copied = {};
  mirror.restore({ copyToFS(path, bytes) { copied[path] = Buffer.from(bytes); } });
  assert.deepEqual(copied['/userfs/packabunchas/onboarding.cfg'], original, 'exact onboarding file must reach Godot');

  const payload = encodeBase64(Buffer.from('next'));
  assert.equal(mirror.commit('onboarding.cfg', payload), true, 'exact onboarding file must commit');
  assert.deepEqual(files.get('onboarding.cfg'), Buffer.from('next'));
  for (const denied of ['onboarding.cfg.evil', 'onboarding-other.cfg', '../onboarding.cfg', 'nested/onboarding.cfg']) {
    assert.equal(mirror.commit(denied, payload), false, denied);
  }
});

test('onboarding restore failure prevents commit', () => {
  const { mirror } = fixture();
  const failing = {
    env: { USER_DATA_PATH: '/mock' },
    getFileSystemManager: () => ({
      accessSync() { throw Object.assign(new Error('permission denied'), { code: 'EACCES' }); },
      readdirSync() { throw Object.assign(new Error('permission denied'), { code: 'EACCES' }); },
    }),
  };
  const blocked = saveMirror(failing, () => {});
  assert.throws(() => blocked.restore({ copyToFS() {} }), /Save restore failed/);
  assert.equal(blocked.commit('onboarding.cfg', encodeBase64(Buffer.from('x'))), false);
  assert.equal(mirror.commit('onboarding.cfg', encodeBase64(Buffer.from('x'))), false, 'unrestored fixture also rejects');
});

test('restore-only history copies reach Godot but remain rejected for commit', () => {
  const names = [
    'onboarding.cfg.tmp', 'onboarding.cfg.recovery.1.confirmed',
    'packing-v2.cfg.recovery.1', 'packing-v2.cfg.confirmed', 'packing-v2.cfg.tmp',
    'home-journey.cfg.confirmed', 'home-journey.cfg.tmp', 'preferences.cfg.tmp',
    'signal-weaving.s01.cfg.recovery.2.confirmed', 'packing-p01.cfg.recovery',
    'star-chart-puzzle/j01.cfg.confirmed.tmp', 'onboarding.cfg.confirmed.tmp', 'onboarding.cfg.commit-1.tmp',
  ];
  const original = Object.fromEntries(names.map((name, index) => [name, Buffer.from([index + 1, 255])]));
  const { mirror } = fixture(original);
  const copied = {};
  mirror.restore({ copyToFS(path, bytes) { copied[path] = Buffer.from(bytes); } });
  for (const name of names) {
    assert.deepEqual(copied['/userfs/packabunchas/' + name], original[name], 'restore must preserve uncertain history: ' + name);
    assert.equal(mirror.commit(name, encodeBase64(Buffer.from('replacement'))), false, 'restore-only path cannot commit: ' + name);
  }
});


test('commit preserves a restored historical temporary file byte-for-byte', () => {
  const historical = Buffer.from('interrupted-first-write');
  const historicalCommit = Buffer.from('interrupted-commit-one');
  const { files, mirror } = fixture({ 'onboarding.cfg.tmp': historical, 'onboarding.cfg.commit-1.tmp': historicalCommit });
  mirror.restore({ copyToFS() {} });
  assert.equal(mirror.commit('onboarding.cfg', encodeBase64(Buffer.from('confirmed-fact'))), true);
  assert.deepEqual(files.get('onboarding.cfg.tmp'), historical, 'successful commit cannot consume the old temporary copy');
  assert.deepEqual(files.get('onboarding.cfg.commit-1.tmp'), historicalCommit, 'sequence restart cannot overwrite an old commit temporary');
  assert.deepEqual(files.get('onboarding.cfg'), Buffer.from('confirmed-fact'));
});

test('onboarding commit refusal preserves old bytes and bounded retry succeeds', () => {
  const original = Buffer.from('known-true-fact');
  const { files, fs, mirror } = fixture({ 'onboarding.cfg': original });
  mirror.restore({ copyToFS() {} });
  const write = fs.writeFileSync;
  let refused = true;
  fs.writeFileSync = (path, bytes) => {
    if (refused && path.includes('/onboarding.cfg.commit-')) throw new Error('host denied replace');
    write(path, bytes);
  };
  assert.equal(mirror.commit('onboarding.cfg', encodeBase64(Buffer.from('new-fact'))), false);
  assert.deepEqual(files.get('onboarding.cfg'), original);
  refused = false;
  assert.equal(mirror.commit('onboarding.cfg', encodeBase64(Buffer.from('new-fact'))), true);
  assert.deepEqual(files.get('onboarding.cfg'), Buffer.from('new-fact'));
});

test('host commit rejects silent short writes and mutated staged bytes without touching original', () => {
  const original = Buffer.from('[onboarding]\nrecord={"version":1,"direct_p01_shown":true,"station_entered":false}\n');
  const next = Buffer.from('[onboarding]\nrecord={"version":1,"direct_p01_shown":true,"station_entered":true}\n');
  const { files, fs, mirror } = fixture({ 'onboarding.cfg': original });
  mirror.restore({ copyToFS() {} });

  const realWrite = fs.writeFileSync;
  fs.writeFileSync = (path, bytes) => {
    const truncated = Buffer.from(new Uint8Array(bytes)).subarray(0, 55);
    realWrite(path, truncated);
  };
  assert.equal(mirror.commit('onboarding.cfg', encodeBase64(next)), false, 'short write must fail verification');
  assert.deepEqual(files.get('onboarding.cfg'), original, 'short write must preserve original bytes');
  assert.equal([...files.keys()].some(key => key.includes('.commit-')), false, 'failed short write cleans up temp');

  fs.writeFileSync = (path, bytes) => {
    const mutated = Buffer.from(new Uint8Array(bytes));
    mutated[mutated.length - 1] ^= 0xff;
    realWrite(path, mutated);
  };
  assert.equal(mirror.commit('onboarding.cfg', encodeBase64(next)), false, 'mutated staged bytes must fail verification');
  assert.deepEqual(files.get('onboarding.cfg'), original, 'mutated staged bytes must preserve original bytes');
  assert.equal([...files.keys()].some(key => key.includes('.commit-')), false, 'failed mutated write cleans up temp');

  fs.writeFileSync = realWrite;
  assert.equal(mirror.commit('onboarding.cfg', encodeBase64(next)), true, 'retry succeeds after host writes recover');
  assert.deepEqual(files.get('onboarding.cfg'), next);
});

test('failed immediate checkpoint short-write preserves an earlier valid deferred pending write', () => {
  const original = Buffer.from('[progress]\ncleared=[1]\n');
  const validPending = Buffer.from('[progress]\ncleared=[1,2]\n');
  const failedNext = Buffer.from('[progress]\ncleared=[1,2,3]\n');
  const { files, fs, mirror } = fixture({ 'packing-v2.cfg': original });
  mirror.restore({ copyToFS() {} });

  // Queue an earlier valid deferred write (checkpoint = false)
  assert.equal(mirror.commit('packing-v2.cfg', encodeBase64(validPending), false), true);
  assert.deepEqual(files.get('packing-v2.cfg'), original, 'deferred write not flushed yet');

  // Now an immediate checkpoint write hits a silent short-write and fails
  const realWrite = fs.writeFileSync;
  fs.writeFileSync = (path, bytes) => {
    realWrite(path, Buffer.from(new Uint8Array(bytes)).subarray(0, 10));
  };
  assert.equal(mirror.commit('packing-v2.cfg', encodeBase64(failedNext), true), false, 'short-write checkpoint must fail');
  assert.deepEqual(files.get('packing-v2.cfg'), original, 'failed checkpoint must preserve on-disk original');

  // Once writes recover, flush() must still commit the earlier valid deferred write (not drop it or write failedNext)
  fs.writeFileSync = realWrite;
  assert.equal(mirror.flush(), true, 'flush commits preserved earlier valid pending write');
  assert.deepEqual(files.get('packing-v2.cfg'), validPending, 'earlier valid pending write must survive failed checkpoint');
});
