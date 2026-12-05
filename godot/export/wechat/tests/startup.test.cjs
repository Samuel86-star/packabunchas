'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function entry({ canvasError, manifest: overrides = {} } = {}) {
  const calls = [];
  const observed = {};
  const core = deferred(), runtime = deferred(), entropy = deferred();
  const noop = () => {};
  const bridge = { report: noop, getWindowInfoJson: () => '{}' };
  const splash = { stage: noop, update: row => calls.push(['progress', row.progress]), finish: () => calls.push('finish') };
  const perf = { attach: noop, interaction: noop, resetWindow: noop, setMemory: noop, startProbe: noop, endProbe: noop };
  const gate = { request: noop, touch: noop, setActivity: noop, setHidden: noop, wake: noop };
  const modules = {
    './boot-status': { createBootStatus: () => ({ observe: noop, fail: error => calls.push(['failed', error.message]) }) },
    './bridge': { createBridge: () => bridge },
    './startup-screen': { paintStartupScreen() { calls.push('paint'); return splash; } },
    './entropy': { prepareEntropy() { calls.push('entropy'); return entropy.promise; } },
    './bootstrap': {
      loadSubpackage(host, name, report, timeout, update) {
        assert.equal(name, 'core');
        calls.push('core');
        update({ progress: 40 }); // Cached progress can arrive synchronously.
        return core.promise;
      },
      probeLocalWasm() { calls.push('runtime'); return runtime.promise; },
    },
    './runtime-adapter': { async startRuntime(host, wasm, config, canvas, receivedBridge, elapsed, options) {
      calls.push('instantiate');
      observed.traceLateLinks = config.traceLateLinks;
      observed.measureGl = config.measureGl;
      assert.equal(receivedBridge, bridge);
      assert.equal(options.entropy, 'secure-reserve');
      const pack = await options.pack;
      if (pack.error) { calls.push(['failed-pack', pack.error.message]); return; }
      assert.equal(pack.path, 'core/game.zip');
      calls.push('mounted');
    } },
    './saves': { saveMirror: () => ({ commit: noop, flush: noop, restore: noop }) },
    './audio': { hostAudio: () => ({ unlock: noop }) },
    './station-packs': { stationPackLoader: () => ({}) },
    './frame-gate': { createFrameGate: () => gate },
    './performance': { createPerformance(now, report, enabled) { observed.performanceEnabled = enabled; return perf; } },
    './hint-channels': { createHintChannels: () => ({}) },
    './production-manifest': { buildId: 'fixture', audio: {}, stations: {}, qa: false, quietPreview: false, ...overrides },
  };
  vm.runInNewContext(readFileSync(require.resolve('../host/game.js'), 'utf8'), {
    require(name) { assert(name in modules, name); return modules[name]; },
    console: { log: noop }, Date, setTimeout,
    wx: { onTouchStart: noop, onHide: noop, onShow: noop, createCanvas() {
      calls.push('canvas');
      if (canvasError) throw canvasError;
      return {};
    } },
  }, { filename: 'production-game.js' });
  return { calls, core, runtime, entropy, observed };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

test('production entry starts both packages and entropy before canvas work; engine does not wait for core', async () => {
  const f = entry();
  assert.deepEqual(f.calls.slice(0, 5), ['core', 'entropy', 'runtime', 'canvas', 'paint']);
  assert.deepEqual(f.calls[5], ['progress', 14], 'cached download progress survives deferred splash creation');
  f.runtime.resolve();
  await flush();
  assert(!f.calls.includes('instantiate'), 'secure entropy must be ready before engine initialization');
  f.entropy.resolve('secure-reserve');
  await flush();
  assert(f.calls.includes('instantiate'), 'core IO remains overlapped with engine initialization');
  assert(!f.calls.includes('mounted'));
  f.core.resolve();
  await flush();
  assert.deepEqual(f.calls.slice(-2), ['mounted', 'finish']);
});

test('production disables frame and GL observers while QA retains the full collector', async () => {
  for (const qa of [false, true]) {
    const f = entry({ manifest: { qa, quietPreview: false } });
    f.runtime.resolve();
    f.entropy.resolve('secure-reserve');
    f.core.resolve();
    await flush();
    assert.equal(f.observed.performanceEnabled, qa);
    assert.equal(f.observed.traceLateLinks, qa);
    assert.equal(typeof f.observed.measureGl, 'function');
  }
});


test('runtime failure stays visible and prevents engine initialization', async () => {
  const f = entry();
  f.runtime.reject(new Error('runtime offline'));
  f.core.resolve();
  f.entropy.resolve('secure-reserve');
  await flush();
  assert(!f.calls.includes('instantiate'));
  assert.deepEqual(f.calls.slice(-2), [['failed', 'runtime offline'], 'finish']);
});

test('core failure remains a pack error instead of a successful mount', async () => {
  const f = entry();
  f.core.reject(new Error('core offline'));
  f.runtime.resolve();
  f.entropy.resolve('secure-reserve');
  await flush();
  assert(!f.calls.includes('mounted'));
  assert.deepEqual(f.calls.slice(-2), [['failed-pack', 'core offline'], 'finish']);
});

test('early canvas failure does not leave an unhandled runtime rejection', async () => {
  const f = entry({ canvasError: new Error('canvas unavailable') });
  f.runtime.reject(new Error('runtime offline'));
  f.core.reject(new Error('core offline'));
  f.entropy.resolve('secure-reserve');
  await flush();
  assert(!f.calls.includes('instantiate'));
  assert.deepEqual(f.calls.at(-1), ['failed', 'canvas unavailable']);
});
