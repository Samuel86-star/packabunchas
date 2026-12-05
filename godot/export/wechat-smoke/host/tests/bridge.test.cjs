'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createBridge } = require('../bridge');
const { createRewardedVideoAdMock } = require('../rewarded-ad-mock');
const { createMusic } = require('../music');
const { probeLocalWasm, probeGodotCompile, inspectEnvironment, probeWebGL } = require('../bootstrap');

function fixture(options = {}) {
  const handlers = {};
  const store = new Map();
  const timers = new Map();
  const rows = [];
  const events = [];
  let timerId = 0;
  let now = 0;
  const wx = {
    createRewardedVideoAd: () => { throw new Error('Real advertising SDK must never be called'); },
    getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 3,
      safeArea: { left: 0, top: 47, right: 390, bottom: 810 } }),
    getStorageSync: (key) => store.get(key),
    setStorageSync: (key, value) => store.set(key, value),
  };
  for (const event of ['TouchStart', 'TouchMove', 'TouchEnd', 'TouchCancel', 'Hide', 'Show', 'WindowResize', 'Error', 'UnhandledRejection']) {
    wx[`on${event}`] = (fn) => { handlers[event] = fn; };
    wx[`off${event}`] = (fn) => { if (handlers[event] === fn) delete handlers[event]; };
  }
  const bridge = createBridge(wx, { log: (row) => rows.push(row),
    setTimeout: (fn, delay) => { const id = ++timerId; timers.set(id, { fn, at: now + delay }); return id; },
    clearTimeout: (id) => timers.delete(id), ...options });
  bridge.subscribe((json) => events.push(JSON.parse(json)));
  return { wx, bridge, handlers, store, timers, rows, events,
    tick: async (ms) => {
      const end = now + ms;
      while (true) {
        for (let i = 0; i < 12; i++) await Promise.resolve();
        const next = Array.from(timers.entries()).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) break;
        now = next[1].at;
        timers.delete(next[0]);
        next[1].fn();
      }
      now = end;
    } };
}

test('production touch moves reach the engine without reaching the console or diagnostic buffer', () => {
  const f = fixture({ traceTouches: false });
  const point = { identifier: 0, clientX: 123, clientY: 234 };
  for (let index = 0; index < 480; index++) {
    f.handlers.TouchMove({ touches: [point], changedTouches: [point] });
  }
  assert.equal(f.events.filter(row => row.event === 'touch_move').length, 480);
  assert.equal(f.rows.length, 0);
  assert.equal(f.bridge.getReports().length, 0);
  f.handlers.Hide();
  assert(f.rows.some(row => row.event === 'lifecycle_hide'));
});

test('native loop resumes after foreground only while music is enabled', () => {
  const actions = [];
  const callbacks = {};
  const player = {
    paused: true,
    onPlay: listener => { callbacks.play = listener; },
    onPause: listener => { callbacks.pause = listener; },
    onError() {},
    play() { this.paused = false; actions.push('play'); callbacks.play(); },
    pause() { this.paused = true; actions.push('pause'); callbacks.pause(); },
  };
  const host = { createInnerAudioContext: () => player };
  const music = createMusic(host, 'runtime/godot/star-voyage.mp3', () => {});
  music.setActive(false);
  assert.deepEqual(actions, []);
  music.setActive(true);
  music.setHidden(true);
  music.setHidden(false);
  music.setActive(false);
  music.setHidden(true);
  music.setHidden(false);
  assert.deepEqual(actions, ['play', 'pause', 'play', 'pause']);
  assert.equal(player.loop, true);
  assert.equal(music.getState().state, 'paused');
});

test('all four reward mock branches settle exactly once; only completion grants mock flag', async () => {
  const f = fixture();
  const results = [];
  const ids = ['completed', 'cancelled', 'failed', 'timeout'].map((mode) => f.bridge.requestReward(mode, (json) => results.push(JSON.parse(json))));
  assert.deepEqual(ids, [1, 2, 3, 4]);
  assert.equal(results.length, 0);
  await f.tick(3000); await f.tick(3000);
  results.sort((a, b) => a.requestId - b.requestId);
  assert.deepEqual(results.map((r) => r.status), ['completed', 'cancelled', 'failed', 'timeout']);
  assert.deepEqual(results.map((r) => r.rewardGranted), [true, false, false, false]);
  assert.ok(results.every((r) => r.mock));
  assert.deepEqual(f.rows.filter((r) => r.event === 'reward_mock_loaded').map((r) => r.payload.requestId), [1, 2, 4]);
  assert.deepEqual(f.rows.filter((r) => r.event === 'reward_mock_close').map((r) => r.payload.isEnded), [true, false]);
  assert.equal(f.rows.find((r) => r.event === 'reward_mock_sdk_error').payload.errCode, 1004);
  assert.equal(f.rows.filter((r) => r.event === 'reward_mock_shown').length, 3);
  assert.throws(() => f.bridge.requestReward('unknown', () => {}));
});

test('background cancels requests, cancels drag, suppresses hidden touches, resumes event stream', async () => {
  const f = fixture();
  const results = [];
  f.bridge.requestReward('completed', (json) => results.push(JSON.parse(json)));
  f.handlers.Hide(); await f.tick(3000);
  assert.equal(results[0].status, 'cancelled');
  assert.equal(results.length, 1);
  assert.equal(f.events.find((r) => r.event === 'touch_cancel').payload.cancelAll, true);
  const touches = { touches: [{ identifier: 9, clientX: 30, clientY: 40 }] };
  f.handlers.TouchStart(touches);
  assert.equal(f.events.filter((r) => r.event === 'touch_start').length, 0);
  f.handlers.Show(); f.handlers.TouchStart(touches);
  assert.deepEqual(f.events.find((r) => r.event === 'touch_start').payload.touches, [{ identifier: 9, x: 30, y: 40 }]);
  assert.equal(JSON.parse(f.bridge.getAudioStateJson()).audibleVerified, false);
  f.bridge.dispose();
  assert.equal(Object.keys(f.handlers).length, 0);
});

test('background during shown ad removes close listener and never awards a late completion', async () => {
  const f = fixture();
  const results = [];
  f.bridge.requestReward('completed', (json) => results.push(JSON.parse(json)));
  await f.tick(20);
  assert.ok(f.rows.some((r) => r.event === 'reward_mock_shown'));
  f.handlers.Hide();
  await f.tick(4000);
  assert.equal(results.length, 1);
  assert.equal(results[0].status, 'cancelled');
  assert.equal(f.rows.filter((r) => r.event === 'reward_mock_close').length, 0);
});

test('SDK-shaped Mock rejects show before load; no-fill emits onError and rejects load', async () => {
  const premature = createRewardedVideoAdMock({ mode: 'completed' });
  await assert.rejects(premature.show(), /not ready/);
  premature.destroy();
  const ad = createRewardedVideoAdMock({ mode: 'failed' });
  const errors = [];
  ad.onError((e) => errors.push(e));
  await assert.rejects(ad.load(), (e) => e.errCode === 1004);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].mock, true);
  ad.destroy();
});

test('touch and safe area stay in logical coordinates, DPR is not applied twice', () => {
  const f = fixture();
  const info = JSON.parse(f.bridge.getWindowInfoJson());
  assert.equal(info.pixelRatio, 3);
  assert.deepEqual(info.safeArea, { left: 0, top: 47, right: 390, bottom: 810, width: 390, height: 763 });
  assert.equal(info.menuButtonRect, null);
  assert.equal(info.safeAreaRaw.top, 47);
  assert.deepEqual(info.adjustedSafeArea, info.safeArea);
  f.wx.getMenuButtonBoundingClientRect = () => ({ left: 281, top: 51, right: 383, bottom: 83, width: 102, height: 32 });
  const adjusted = JSON.parse(f.bridge.getWindowInfoJson());
  assert.equal(adjusted.safeArea.top, 47);
  assert.equal(adjusted.adjustedSafeArea.top, 91);
  assert.equal(adjusted.menuButtonRect.bottom, 83);
  assert.equal(adjusted.adjustedSafeArea.height, 719);
  f.handlers.TouchEnd({ changedTouches: [{ identifier: 1, clientX: 195, clientY: 422 }] });
  assert.equal(f.events.at(-1).payload.changedTouches[0].x, 195);
  f.handlers.WindowResize();
  assert.equal(f.events.at(-1).event, 'window_resize');
  f.wx.getWindowInfo = () => ({ windowWidth: 320, windowHeight: 568, pixelRatio: 2 });
  assert.equal(JSON.parse(f.bridge.getWindowInfoJson()).safeAreaKnown, false);
  f.wx.getMenuButtonBoundingClientRect = () => { throw new Error('unavailable'); };
  assert.equal(JSON.parse(f.bridge.getWindowInfoJson()).menuButtonRect, null);
  assert.equal(f.rows.at(-1).event, 'capsule_read_error');
});

test('diagnostic storage is isolated and write failures are observable', () => {
  const f = fixture();
  f.store.set('preferences-v1', 'real user record');
  assert.equal(f.bridge.readSave('preferences-v1'), null);
  assert.equal(f.bridge.writeSave('preferences-v1', '{"schema":1}'), true);
  assert.equal(f.bridge.readSave('preferences-v1'), '{"schema":1}');
  assert.equal(f.store.get('preferences-v1'), 'real user record');
  assert.equal(f.bridge.writeSave('../real', 'x'), false);
  f.wx.setStorageSync = () => { throw new Error('disk full'); };
  assert.equal(f.bridge.writeSave('preferences-v1', 'new'), false);
  assert.equal(f.bridge.readSave('preferences-v1'), '{"schema":1}');
  assert.equal(f.rows.at(-1).event, 'storage_write_error');
});

test('no DOM or wx is reported without manufacturing a browser or a device pass', () => {
  const env = inspectEnvironment({}, null);
  assert.equal(env.documentPresent, false);
  assert.equal(env.wxPresent, false);
  assert.equal(env.realWechatVerified, false);
  assert.equal(env.godotStarted, false);
  const bridge = createBridge(null, { log: () => {} });
  assert.throws(() => bridge.getWindowInfoJson());
  assert.equal(bridge.isSceneReady(), false);
  bridge.setSceneReady(); bridge.setSceneReady();
  assert.equal(bridge.getReports().filter((r) => r.event === 'godot_scene_ready').length, 1);
});

test('subpackage loads before local-path wasm instantiation, known wasm returns 42', async () => {
  const calls = [];
  const wx = { loadSubpackage: ({ name, success }) => { calls.push(name); success(); } };
  const wasm = { instantiate: async (path, imports) => {
    calls.push(path);
    return WebAssembly.instantiate(fs.readFileSync(require.resolve('../runtime/probe.wasm')), imports);
  } };
  const rows = [];
  assert.equal(await probeLocalWasm(wx, wasm, (event, payload) => rows.push({ event, payload })), 42);
  assert.deepEqual(calls, ['smoke-runtime', 'runtime/probe.wasm']);
  assert.deepEqual(rows.filter(row => row.event.startsWith('subpackage_')), [
    { event: 'subpackage_requested', payload: { name: 'smoke-runtime' } },
    { event: 'subpackage_loaded', payload: { name: 'smoke-runtime' } },
  ]);
  assert.equal(rows.at(-1).payload.godotStarted, false);
});

test('subpackage failure prevents wasm invocation; missing APIs fail clearly', async () => {
  let instantiated = false;
  await assert.rejects(probeLocalWasm({ loadSubpackage: ({ fail }) => fail({ errMsg: 'offline' }) },
    { instantiate: () => { instantiated = true; } }, () => {}), /offline/);
  assert.equal(instantiated, false);
  await assert.rejects(probeLocalWasm({}, {}, () => {}), /loadSubpackage/);
  await assert.rejects(probeLocalWasm({ loadSubpackage() {} }, {}, () => {}), /WXWebAssembly/);
});

test('real Godot compile probe distinguishes missing, failed, and compiled without claiming start', async () => {
  const rows = [];
  const report = (event, payload) => rows.push({ event, payload });
  assert.equal(await probeGodotCompile({}, 'runtime/godot/game.wasm.br', report), false);
  assert.equal(rows.at(-1).event, 'godot_wasm_compile_unavailable');
  assert.equal(await probeGodotCompile({ compile: async () => { throw new Error('unsupported'); } }, 'runtime/godot/game.wasm.br', report), false);
  assert.equal(rows.at(-1).event, 'godot_wasm_compile_failed');
  assert.equal(await probeGodotCompile({ compile: async (path) => assert.equal(path, 'runtime/godot/game.wasm.br') }, 'runtime/godot/game.wasm.br', report), true);
  assert.equal(rows.at(-1).payload.instantiated, false);
  await assert.rejects(probeGodotCompile({}, 'https://example.com/game.wasm', report), /packaged/);
});

test('secondary canvas probes WebGL2 version, releases context, and only falls back if absent', () => {
  const requested = [];
  let released = false;
  const gl = { VERSION: 1, SHADING_LANGUAGE_VERSION: 2,
    getParameter: (key) => key === 1 ? 'WebGL 2.0 (mock)' : 'GLSL ES 3.00 (mock)',
    getExtension: () => ({ loseContext: () => { released = true; } }) };
  const canvas = { getContext: (kind) => { requested.push(kind); return gl; } };
  const result = probeWebGL({ createCanvas: () => canvas }, () => {});
  assert.deepEqual(requested, ['webgl2']);
  assert.equal(result.webgl2, true);
  assert.equal(result.version, 'WebGL 2.0 (mock)');
  assert.equal(result.godotStarted, false);
  assert.equal(canvas.width, 1);
  assert.equal(released, true);
  requested.length = 0;
  canvas.getContext = (kind) => { requested.push(kind); return kind === 'webgl2' ? null : gl; };
  const fallback = probeWebGL({ createCanvas: () => canvas }, () => {});
  assert.deepEqual(requested, ['webgl2', 'webgl']);
  assert.equal(fallback.webgl2, false);
  assert.equal(fallback.webgl, true);
  assert.match(probeWebGL(null, () => {}).error, /unavailable/);
});

test('bridge records provided entry-relative elapsed time on every diagnostic', () => {
  let time = 0;
  const bridge = createBridge(null, { log: () => {}, elapsedMs: () => ++time });
  const first = bridge.report('environment', {});
  const second = bridge.report('subpackage_loaded', {});
  assert.equal(second.elapsedMs, first.elapsedMs + 1);
});
