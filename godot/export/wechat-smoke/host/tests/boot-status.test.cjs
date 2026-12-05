'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createBootStatus } = require('../boot-status');

function fixture(previous) {
  const rows = [];
  const calls = [];
  let watchdog;
  const wx = {
    getStorageSync: () => previous,
    setStorageSync: (key, value) => calls.push(['save', key, value.stage]),
    removeStorageSync: key => calls.push(['clear', key]),
    showLoading: ({ title }) => calls.push(['loading', title]),
    hideLoading: () => calls.push(['hide']),
    showModal: ({ content }) => calls.push(['modal', content]),
    showToast: ({ title }) => calls.push(['toast', title]),
    getDeviceInfo: () => ({ system: 'iOS 18.7' }),
    getAppBaseInfo: () => ({ version: '8.0.1', SDKVersion: '3.18.1' }),
  };
  const boot = createBootStatus(wx, { elapsedMs: () => 888, log: row => rows.push(row),
    setTimeout: fn => { watchdog = fn; return 12; }, clearTimeout: id => calls.push(['cancel', id]) });
  return { boot, rows, calls, timeout: () => watchdog() };
}

test('iPhone diagnostics display stage, engine failure, and previous interrupted stage', () => {
  const { boot, rows, calls, timeout } = fixture({ stage: 'instantiate' });
  boot.observe({ event: 'engine_start_stage', payload: { stage: 'read_pack' } });
  boot.observe({ event: 'webgl_capability', payload: { webgl2: false } });
  boot.observe({ event: 'runtime_start_failed', payload: { message: 'readFileSync:fail' } });
  timeout();
  assert.deepEqual(calls.filter(([kind]) => kind === 'loading' || kind === 'hide'), []);
  const modals = calls.filter(call => call[0] === 'modal');
  assert.equal(modals.length, 1);
  assert.match(modals[0][1], /06 资源.+0\.9s\nreadFileSync:fail/);
  assert.match(modals[0][1], /iOS 18.7.*基础库 3.18.1/);
  assert.match(modals[0][1], /探针 WebGL2 不可用\n上次停在 07 引擎/);
  assert.equal(rows.find(row => row.event === 'boot_failed').payload.stage, 'read_pack');
});

test('scene-ready clears stale diagnostics and confirms arrival only once', () => {
  const { boot, calls, timeout } = fixture();
  boot.observe({ event: 'godot_scene_ready' });
  boot.observe({ event: 'godot_scene_ready' });
  timeout();
  assert.deepEqual(calls.filter(call => ['hide', 'toast', 'modal'].includes(call[0])), [['toast', '已到大厅']]);
});

test('startup stages never cover the canvas with a native loading overlay', () => {
  const { boot, calls } = fixture();
  boot.observe({ event: 'loading_frame_drawn' });
  boot.observe({ event: 'engine_start_stage', payload: { stage: 'first_scene' } });
  assert.deepEqual(calls.filter(call => ['loading', 'hide', 'toast'].includes(call[0])), []);
  boot.observe({ event: 'godot_scene_ready' });
  assert.deepEqual(calls.filter(call => ['hide', 'toast'].includes(call[0])), [['toast', '已到大厅']]);
});

test('a WebGL2 startup failure does not present a scene-ready toast', () => {
  const { boot, calls } = fixture();
  boot.observe({ event: 'engine_start_stage', payload: { stage: 'call_main' } });
  boot.observe({ event: 'engine_alert', payload: { message: 'Your browser seems not to support WebGL 2.' } });
  boot.observe({ event: 'godot_scene_ready' });
  assert.equal(calls.filter(call => call[0] === 'toast').length, 0);
  assert.match(calls.find(call => call[0] === 'modal')[1], /09 运行.*\n.*WebGL 2/);
});
