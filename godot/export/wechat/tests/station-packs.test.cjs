'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');
const { sha256 } = require('../host/sha256');
// Exercise the source loader with the same bootstrap function exposed by build.mjs.
const bootstrap = { exports: {} };
vm.runInNewContext(readFileSync(require.resolve('../../wechat-smoke/host/bootstrap'), 'utf8')
  + '\nmodule.exports.loadSubpackage = loadSubpackage;', { module: bootstrap, setTimeout, clearTimeout });
const moduleFixture = { exports: {} };
vm.runInNewContext(readFileSync(require.resolve('../host/station-packs'), 'utf8'), {
  module: moduleFixture, Date, setTimeout, clearTimeout,
  require: name => name === './bootstrap' ? bootstrap.exports : { sha256 },
});
const { stationPackLoader } = moduleFixture.exports;

function fixture(remote = false, options = {}) {
  const bytes = Uint8Array.of(1, 2, 3).buffer;
  const files = new Map([['pack-packing-board/game.zip', bytes]]);
  const downloads = [], packages = [], copies = [], reads = [], reports = [];
  let aborts = 0;
  const catalog = { 'packing-board': {
    subpackage: 'pack-packing-board', path: 'pack-packing-board/game.zip',
    bytes: bytes.byteLength, sha256: sha256(bytes),
    ...(remote ? { url: 'https://cdn.test/board.pck', audioLocal: true } : {}),
  } };
  const fs = {
    readFileSync(path) { reads.push(path); if (!files.has(path)) throw Error('missing'); return files.get(path); },
    writeFileSync(path, value) { files.set(path, value); },
    renameSync(from, to) { files.set(to, files.get(from)); files.delete(from); },
  };
  const wx = {
    env: { USER_DATA_PATH: '/user' }, getFileSystemManager: () => fs,
    loadSubpackage(options) { packages.push(options); },
    downloadFile(options) { downloads.push(options); return { abort() { aborts++; } }; },
  };
  const engine = { copyToFS: (...args) => copies.push(args) };
  const report = (event, payload) => reports.push({ event, payload });
  const loader = stationPackLoader(wx, catalog, report, options);
  return { bytes, files, downloads, packages, copies, reads, reports, catalog, wx, engine, loader, report,
    get aborts() { return aborts; } };
}
const flush = () => new Promise(resolve => setImmediate(resolve));

test('prefetch is explicit, coalesces with selection and stages only on selection', async () => {
  const f = fixture();
  assert.equal(f.packages.length, 0, 'creating the loader must not prefetch unselected stations');
  const first = f.loader.prefetch('packing-board');
  const second = f.loader.prefetch('packing-board');
  assert.equal(f.packages.length, 1);
  assert.equal(f.reads.length, 0);
  assert.equal(f.copies.length, 0);
  const selected = f.loader.request('packing-board', f.engine);
  assert.equal(selected, f.loader.request('packing-board', f.engine));
  f.packages[0].success();
  assert.equal(await first, true);
  assert.equal(await second, true);
  assert.equal(await selected, '/wechat-packs/packing-board.pck');
  assert.equal(f.packages.length, 1);
  assert.equal(f.copies.length, 1);
  assert.equal(f.loader.isMounted('packing-board'), false);
  f.loader.markMounted('packing-board');
  assert.equal(f.loader.isMounted('packing-board'), true);
});

test('leaving a route during prefetch neither stages a pack nor decodes assets', async () => {
  const f = fixture();
  const pending = f.loader.prefetch('packing-board');
  f.packages[0].success();
  assert.equal(await pending, true);
  assert.equal(f.copies.length, 0);
  assert.equal(f.reads.length, 0, 'local prefetch only downloads the package');
  assert.equal(f.loader.isMounted('packing-board'), false);
  assert.equal(await f.loader.request('packing-board', f.engine), '/wechat-packs/packing-board.pck');
  assert.equal(f.packages.length, 1, 'a later visit reuses the completed download');
});

test('failed speculative download does not poison explicit selection or retry', async () => {
  const f = fixture();
  const first = f.loader.prefetch('packing-board');
  f.packages[0].fail({ errMsg: 'offline' });
  assert.equal(await first, false);
  const retry = f.loader.request('packing-board', f.engine);
  f.packages[1].success();
  assert.equal(await retry, '/wechat-packs/packing-board.pck');
  assert.equal(f.reports.filter(row => row.event === 'station_pack_prefetch_failed').length, 1);
  assert.equal(f.reports.filter(row => row.event === 'station_pack_failed').length, 0);
});

test('CDN prefetch verifies bytes, retains only a file path, and shares download with selection', async () => {
  const f = fixture(true);
  const pending = f.loader.prefetch('packing-board');
  const selected = f.loader.request('packing-board', f.engine);
  f.packages[0].success();
  await flush();
  assert.equal(f.downloads.length, 1);
  f.files.set('download', f.bytes);
  f.downloads[0].success({ statusCode: 200, tempFilePath: 'download' });
  assert.equal(await pending, true);
  assert.equal(await selected, '/wechat-packs/packing-board.pck');
  assert.equal(f.packages.length, 1, 'CDN mode still loads the board audio subpackage once');
  assert.equal(f.copies.length, 1);
  const next = stationPackLoader(f.wx, f.catalog, f.report).prefetch('packing-board');
  f.packages[1].success();
  assert.equal(await next, true);
  assert.equal(f.downloads.length, 1, 'verified persistent cache avoids another CDN transfer');
  assert.equal(f.copies.length, 1, 'cached prefetch does not stage or mount');
});

test('bad CDN checksum can be retried after a speculative failure', async () => {
  const f = fixture(true);
  const pending = f.loader.prefetch('packing-board');
  f.packages[0].success();
  await flush();
  f.files.set('download', Uint8Array.of(0, 0, 0).buffer);
  f.downloads[0].success({ statusCode: 200, tempFilePath: 'download' });
  assert.equal(await pending, false);
  assert.equal(f.copies.length, 0);
  const retry = f.loader.request('packing-board', f.engine);
  f.packages[1].success();
  await flush();
  f.files.set('download', f.bytes);
  f.downloads[1].success({ statusCode: 200, tempFilePath: 'download' });
  assert.equal(await retry, '/wechat-packs/packing-board.pck');
});

test('old whole-packing manifests resolve board requests and mounted state to packing', async () => {
  const f = fixture();
  f.catalog.packing = f.catalog['packing-board'];
  delete f.catalog['packing-board'];
  const first = f.loader.request('packing', f.engine);
  assert.equal(f.loader.request('packing-board', f.engine), first);
  f.packages[0].success();
  assert.equal(await first, '/wechat-packs/packing.pck');
  f.loader.markMounted('packing');
  assert.equal(f.loader.isMounted('packing-board'), true);
  assert.equal(await f.loader.prefetch('packing-board'), true);
  assert.equal(f.packages.length, 1);
});

test('legacy CDN-only entries do not require a local subpackage', async () => {
  const f = fixture(true);
  delete f.catalog['packing-board'].audioLocal;
  delete f.catalog['packing-board'].subpackage;
  const selected = f.loader.request('packing-board', f.engine);
  await flush();
  assert.equal(f.packages.length, 0);
  f.files.set('download', f.bytes);
  f.downloads[0].success({ statusCode: 200, tempFilePath: 'download' });
  assert.equal(await selected, '/wechat-packs/packing-board.pck');
});

test('CDN timeout aborts, ignores late success and permits a clean retry', async () => {
  const timers = new Map();
  let nextTimer = 0;
  const f = fixture(true, {
    timeoutMs: 25,
    schedule(callback, delay) { assert.equal(delay, 25); timers.set(++nextTimer, callback); return nextTimer; },
    cancel(id) { timers.delete(id); },
  });
  const first = f.loader.request('packing-board', f.engine);
  f.packages[0].success();
  await flush();
  assert.equal(f.downloads.length, 1);
  assert.equal(timers.size, 1, 'old code must expose a missing download timeout');
  timers.get(1)();
  timers.delete(1);
  assert.equal(await first, '');
  assert.equal(f.aborts, 1);
  assert.equal(f.copies.length, 0);

  f.files.set('late-download', f.bytes);
  f.downloads[0].success({ statusCode: 200, tempFilePath: 'late-download' });
  await flush();
  assert.equal(f.copies.length, 0, 'late success must not stage the cancelled pack');
  assert.equal([...f.files.keys()].some(name => name.startsWith('/user/station-')), false,
    'late success must not write the persistent pack cache');

  const retry = f.loader.request('packing-board', f.engine);
  f.packages[1].success();
  await flush();
  assert.equal(f.downloads.length, 2, 'timed-out request must not poison the loading map');
  f.files.set('retry-download', f.bytes);
  f.downloads[1].success({ statusCode: 200, tempFilePath: 'retry-download' });
  assert.equal(await retry, '/wechat-packs/packing-board.pck');
  assert.equal(f.copies.length, 1);
});

test('an omitted station cannot mount, prefetch, or fall back to core', async () => {
  const f = fixture();
  assert.equal(await f.loader.prefetch('bridge'), false);
  assert.equal(await f.loader.request('bridge', f.engine), '');
  assert.equal(f.loader.isMounted('bridge'), false);
  for (const calls of [f.downloads, f.packages, f.reads, f.copies]) assert.equal(calls.length, 0);
});
