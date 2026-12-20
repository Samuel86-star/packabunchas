'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createBootStatus } = require('../boot-status');

function fixture(previous, { restart = true, restartFail = false } = {}) {
  const rows = [];
  const calls = [];
  let watchdog;
  const wx = {
    getStorageSync: () => previous,
    setStorageSync: (key, value) => calls.push(['save', key, value.stage]),
    removeStorageSync: key => calls.push(['clear', key]),
    showLoading: ({ title }) => calls.push(['loading', title]),
    hideLoading: () => calls.push(['hide']),
    showModal: options => calls.push(['modal', options.content, options]),
    showToast: ({ title }) => calls.push(['toast', title]),
    getDeviceInfo: () => ({ system: 'iOS 18.7' }),
    getAppBaseInfo: () => ({ version: '8.0.1', SDKVersion: '3.18.1' }),
  };
  if (restart) wx.restartMiniProgram = ({ fail } = {}) => {
    calls.push(['restart']);
    if (restartFail) fail?.({ errMsg: 'restartMiniProgram:fail unavailable' });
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

test('save restore failures show Chinese protection guidance and restart on confirm', () => {
  const { boot, calls } = fixture();
  boot.observe({ event: 'save_restore_failed', payload: { stage: 'access', message: 'permission denied' } });
  const modal = calls.find(call => call[0] === 'modal');
  assert.equal(modal[2].title, '存档读取异常');
  assert.equal(modal[2].confirmText, '重新启动');
  assert.match(modal[1], /读取本地存档异常.*保护已有进度.*暂停进入.*重新启动重试/);
  assert.doesNotMatch(modal[1], /permission denied/);
  modal[2].success({ confirm: true });
  assert.equal(calls.filter(call => call[0] === 'restart').length, 1);
});

test('save failure without restart API directs the player through the top-right menu', () => {
  const { boot, calls } = fixture(undefined, { restart: false });
  boot.fail(Object.assign(new Error('Save restore failed'), { code: 'SAVE_RESTORE_FAILED' }));
  const modal = calls.find(call => call[0] === 'modal');
  modal[2].success({ confirm: true });
  const fallback = calls.filter(call => call[0] === 'modal').at(-1);
  assert.match(fallback[1], /右上角.*重新进入/);
});

test('restart API failure is reported and falls back to manual re-entry guidance', () => {
  const { boot, rows, calls } = fixture(undefined, { restartFail: true });
  boot.observe({ event: 'save_restore_failed', payload: { stage: 'readFile', message: 'I/O error' } });
  calls.find(call => call[0] === 'modal')[2].success({ confirm: true });
  assert(rows.some(row => row.event === 'boot_restart_failed'));
  assert.match(calls.filter(call => call[0] === 'modal').at(-1)[1], /右上角.*重新进入/);
});

test('runtime-only save failure with Error prefix still shows save protection guidance', () => {
  const { boot, calls } = fixture();
  boot.observe({ event: 'runtime_start_failed', payload: { message: 'Error: Save restore failed during access: denied' } });
  const modal = calls.find(call => call[0] === 'modal');
  assert.equal(modal[2].title, '存档读取异常');
  assert.match(modal[1], /保护已有进度/);
});

test('dismissing the save restart action presents manual re-entry guidance', () => {
  const { boot, calls } = fixture();
  boot.observe({ event: 'save_restore_failed', payload: { stage: 'access', message: 'denied' } });
  calls.find(call => call[0] === 'modal')[2].success({ confirm: false });
  assert.equal(calls.filter(call => call[0] === 'restart').length, 0);
  assert.match(calls.filter(call => call[0] === 'modal').at(-1)[1], /右上角.*重新进入/);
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
