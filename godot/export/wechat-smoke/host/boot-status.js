'use strict';

const STORAGE_KEY = 'packabunchas:wechat-smoke:boot-status';
const LABELS = {
  entry: '01 启动', canvas: '02 画布', subpackage: '03 分包', probe_wasm: '04 探针',
  attach_canvas: '05 适配', read_pack: '06 资源', instantiate: '07 引擎',
  pack_mount: '08 挂载', call_main: '09 运行', first_scene: '10 场景',
};

function createBootStatus(wx, { elapsedMs, log, setTimeout: schedule = setTimeout, clearTimeout: cancel = clearTimeout }) {
  let stage = 'entry';
  let settled = false;
  let timeout;
  let gl;
  let lastHostError;
  let previous;
  let device = '';

  function safe(fn) {
    try { return fn(); } catch (error) { log({ event: 'boot_ui_error', payload: { message: String(error) } }); }
  }

  function advance(next) {
    if (settled || !LABELS[next]) return;
    stage = next;
    const row = { stage, elapsedMs: elapsedMs() };
    log({ event: 'boot_stage', payload: row });
    safe(() => wx.setStorageSync?.(STORAGE_KEY, row));
  }

  function settle() {
    settled = true;
    cancel(timeout);
    safe(() => wx.removeStorageSync?.(STORAGE_KEY));
  }

  function fail(error) {
    if (settled) return;
    settle();
    const message = String(error?.errMsg || error?.message || error || '未知错误').slice(0, 230);
    const context = [device, gl, lastHostError,
      previous && LABELS[previous.stage] ? `上次停在 ${LABELS[previous.stage]}` : ''].filter(Boolean);
    log({ event: 'boot_failed', payload: { stage, message, elapsedMs: elapsedMs(), context } });
    const detail = [`${LABELS[stage]} · ${(elapsedMs() / 1000).toFixed(1)}s`, message, ...context].join('\n');
    safe(() => wx.showModal?.({ title: '冒烟启动失败', content: detail, showCancel: false, confirmText: '知道了', fail() {} }));
  }

  function ready(showToast) {
    if (settled) return;
    settle();
    if (showToast) safe(() => wx.showToast?.({ title: '已到大厅', icon: 'none', duration: 1600, fail() {} }));
  }

  function observe({ event, payload }) {
    if (settled) return;
    if (event === 'engine_start_stage') advance(payload.stage);
    if (event === 'webgl_capability') gl = `探针 WebGL2 ${payload.webgl2 ? '可用' : '不可用'}`;
    if (event === 'engine_gl_context') gl = `主画布 ${payload.api} ${payload.present ? '可用' : '不可用'}`;
    if (event === 'host_error' || event === 'host_rejection') lastHostError = String(payload.message).slice(0, 120);
    if (event === 'engine_alert' && /not to support WebGL 2|Unable to initialize WebGL 2/i.test(payload.message)) fail(payload.message);
    if (event === 'godot_scene_ready') ready(true);
    if (event === 'runtime_start_failed' || event === 'wx_wasm_probe_failed') fail(payload.message);
    if (event === 'load_failed') fail(`资源读取失败 · ${payload.resource}`);
    if (event === 'godot_scene_timeout') fail('Godot 场景就绪超时');
  }

  if (wx) {
    previous = safe(() => wx.getStorageSync?.(STORAGE_KEY));
    advance('entry');
    const system = safe(() => wx.getDeviceInfo?.());
    const app = safe(() => wx.getAppBaseInfo?.());
    device = [system?.system, app?.version && `微信 ${app.version}`, app?.SDKVersion && `基础库 ${app.SDKVersion}`].filter(Boolean).join(' / ');
    log({ event: 'boot_device', payload: { device, previous: previous || null } });
    timeout = schedule(() => fail('启动等待超过 45 秒'), 45000);
  }
  return { advance, observe, fail, ready };
}

module.exports = { createBootStatus };
