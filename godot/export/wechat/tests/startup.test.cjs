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

function entry({ canvasError, manifest: overrides = {}, timeout = setTimeout, saveError = null } = {}) {
  const calls = [];
  const observed = { reports: [] };
  const core = deferred(), runtime = deferred(), entropy = deferred();
  const noop = () => {};
  const bridge = { report: (event, value) => observed.reports.push([event, value]), getWindowInfoJson: () => '{}' };
  const splash = { stage: noop, update: row => calls.push(['progress', row.progress]), finish: () => calls.push('finish') };
  const perf = { attach: noop, interaction: noop, resetWindow: () => calls.push('perf-reset'), setMemory: noop, startProbe: noop, endProbe: noop };
  const gate = { request: noop, touch: noop, setActivity: noop, setHidden: noop, wake: () => calls.push('wake') };
  const modules = {
    './boot-status': { createBootStatus: () => ({ observe: noop, fail: error => calls.push(['failed', error.message]) }) },
    './bridge': { createBridge: (host, options) => { observed.log = options.log; return bridge; } },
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
      config.configureEngine({});
      calls.push('mounted');
    } },
    './saves': { saveMirror: () => ({ commit: noop, flush: noop, restore() {
      calls.push('restore');
      if (saveError) throw saveError;
    } }) },
    './audio': { hostAudio: () => ({ unlock: noop }) },
    './station-packs': { stationPackLoader: () => ({}) },
    './frame-gate': { createFrameGate: () => gate },
    './performance': { createPerformance(now, report, enabled) { observed.performanceEnabled = enabled; return perf; } },
    './hint-channels': require('../host/hint-channels'),
    './chart-images': require('../host/chart-images'),
    './production-manifest': { buildId: 'fixture', audio: {}, stations: {}, qa: false, quietPreview: false, ...overrides },
  };
  vm.runInNewContext(readFileSync(require.resolve('../host/game.js'), 'utf8'), {
    require(name) { assert(name in modules, name); return modules[name]; },
    console: { log: noop }, Date, setTimeout: timeout,
    wx: { onTouchStart: noop, onHide: noop, onShow: noop, createCanvas() {
      calls.push('canvas');
      if (canvasError) throw canvasError;
      return {};
    } },
  }, { filename: 'production-game.js' });
  return { calls, core, runtime, entropy, observed, bridge };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

test('WeChat backing pixels cap DPR at 1.5 and keep the startup viewport aligned', () => {
  const { backingSize, plateViewport, startupPixelRect } = require('../../wechat-smoke/host/startup-screen');
  const info = { windowWidth: 428, windowHeight: 926, pixelRatio: 3,
    adjustedSafeArea: { left: 0, top: 100, right: 428, bottom: 892, width: 428 } };
  const [width, height] = backingSize(info);
  assert.deepEqual([width, height], [642, 1389]);
  const [left, top, plateWidth, plateHeight] = plateViewport(info);
  const [x, y, w, h] = startupPixelRect(info);
  assert.deepEqual([x, y, w, h], [Math.round(left * 1.5),
    height - Math.round(height - (top + plateHeight) * 1.5) - Math.round(plateHeight * 1.5),
    Math.round(plateWidth * 1.5), Math.round(plateHeight * 1.5)]);
});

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
    const f = entry({ manifest: { qa, perfTrace: false, quietPreview: false } });
    f.runtime.resolve();
    f.entropy.resolve('secure-reserve');
    f.core.resolve();
    await flush();
    assert.equal(f.observed.performanceEnabled, qa);
    assert.equal(f.observed.traceLateLinks, qa);
    assert.equal(typeof f.observed.measureGl, 'function');
  }
});

test('perfTrace enables frame and GL observers without enabling QA mode', async () => {
  const f = entry({ manifest: { qa: false, perfTrace: true, quietPreview: false } });
  f.runtime.resolve();
  f.entropy.resolve('secure-reserve');
  f.core.resolve();
  await flush();
  assert.equal(f.observed.performanceEnabled, true);
  assert.equal(f.observed.traceLateLinks, true, 'a device performance trace includes late shader stalls');
  assert.equal(typeof f.observed.measureGl, 'function');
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

test('godot_scene_ready resets the first performance window exactly once', () => {
  const f = entry();
  f.observed.log({ event: 'engine_start_stage', payload: { stage: 'call_main' } });
  assert.equal(f.calls.filter(call => call === 'perf-reset').length, 0);
  f.observed.log({ event: 'godot_scene_ready', payload: {} });
  assert.equal(f.calls.filter(call => call === 'perf-reset').length, 1,
    'scene-ready resets telemetry before the first gameplay window');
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


test('preview startup reports Git source metadata without changing the build ID field', () => {
  const source = { commit: 'abc123def456', dirty: true };
  const f = entry({ manifest: { source } });
  assert.equal(f.observed.reports[0][0], 'preview_build');
  assert.equal(f.observed.reports[0][1].id, 'fixture');
  assert.equal(f.observed.reports[0][1].source, source);
});

test('save restore failure aborts startup before Godot main and reaches boot failure UI', async () => {
  const saveError = Object.assign(new Error('Save restore failed during access'), { code: 'SAVE_RESTORE_FAILED' });
  const f = entry({ saveError });
  f.runtime.resolve();
  f.entropy.resolve('secure-reserve');
  f.core.resolve();
  await flush();
  assert(f.calls.includes('restore'));
  assert(!f.calls.includes('mounted'));
  assert.deepEqual(f.calls.slice(-2), [['failed', saveError.message], 'finish']);
});

test('save retries wake a static production page once per host deadline', () => {
  const timers = [];
  const f = entry({ manifest: { qa: false }, timeout: (callback, delay) => timers.push({ callback, delay }) });
  let ready = 0;
  f.bridge.scheduleSaveRetry(250, status => {
    assert.equal(status, 'ready');
    ready++;
  });
  assert.equal(ready, 0);
  assert.equal(f.calls.filter(call => call === 'wake').length, 0);
  assert.equal(timers.length, 1);
  assert.equal(timers[0].delay, 250);
  timers.shift().callback();
  assert.equal(ready, 1);
  assert.equal(f.calls.filter(call => call === 'wake').length, 1);
  assert.equal(timers.length, 0, 'one save retry must not become a repeating frame pump');
  assert.equal(f.bridge.waitQA, undefined);
});
test('QA waits keep static pages asleep until the host deadline and wake exactly once', () => {
  const timers = [];
  const f = entry({ manifest: { qa: true }, timeout: (callback, delay) => timers.push({ callback, delay }) });
  let resumed = 0;
  f.bridge.waitQA(350, () => { resumed++; });
  assert.equal(resumed, 0);
  assert.equal(f.calls.filter(call => call === 'wake').length, 0);
  assert.equal(timers.length, 1);
  assert.equal(timers[0].delay, 350);
  timers.shift().callback();
  assert.equal(resumed, 1);
  assert.equal(f.calls.filter(call => call === 'wake').length, 1);
  assert.equal(timers.length, 0, 'QA must not install a repeating frame pump');
  f.bridge.wakeQA();
  assert.equal(f.calls.filter(call => call === 'wake').length, 2);
  const production = entry();
  assert.equal(production.bridge.waitQA, undefined);
  assert.equal(production.bridge.wakeQA, undefined);
});
