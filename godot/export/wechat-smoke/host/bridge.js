'use strict';
const { backingSize, startupPixelRect } = require('./startup-screen');
const { createRewardedVideoAdMock } = require('./rewarded-ad-mock');

// Diagnostic-only bridge. No production save keys, real ad unit, DOM shim, or rewards.
function createBridge(wx, options = {}) {
  const schedule = options.setTimeout || setTimeout;
  const cancel = options.clearTimeout || clearTimeout;
  const sink = options.log || ((row) => console.log('[wechat-smoke]', JSON.stringify(row)));
  const callbacks = new Map();
  const bindings = [];
  const pending = new Map();
  const rows = [];
  let nextId = 0;
  let hidden = false;
  let disposed = false;
  let ready = false;

  function report(event, value) {
    let payload = value;
    if (typeof value === 'string') {
      try { payload = JSON.parse(value); } catch (_) { payload = { text: value }; }
    }
    const row = { event, payload: payload === undefined ? {} : payload };
    if (options.elapsedMs) row.elapsedMs = options.elapsedMs();
    rows.push(row);
    if (rows.length > 200) rows.shift();
    sink(row);
    return row;
  }
  function emit(event, payload) {
    const row = options.traceTouches === false && event.startsWith('touch_') ? { event, payload } : report(event, payload);
    const json = JSON.stringify(row);
    for (const [fn, acceptsTouch] of callbacks) {
      if (!acceptsTouch && event.startsWith('touch_')) continue;
      try { fn(json); } catch (error) { report('callback_error', { message: String(error) }); }
    }
  }
  function bind(on, off, fn) {
    if (wx && typeof wx[on] === 'function') {
      wx[on](fn);
      bindings.push(() => { if (typeof wx[off] === 'function') wx[off](fn); });
    } else report('api_missing', { api: on });
  }
  function windowInfo() {
    if (!wx || typeof wx.getWindowInfo !== 'function') throw new Error('wx.getWindowInfo unavailable');
    const raw = wx.getWindowInfo();
    const width = Number(raw.windowWidth);
    const height = Number(raw.windowHeight);
    if (!(width > 0 && height > 0)) throw new Error('Invalid window dimensions');
    const safe = raw.safeArea;
    const clamp = (v, max) => Math.max(0, Math.min(max, Number(v) || 0));
    const left = safe ? clamp(safe.left, width) : 0;
    const top = safe ? clamp(safe.top, height) : 0;
    const right = safe ? Math.max(left, clamp(safe.right, width)) : width;
    const bottom = safe ? Math.max(top, clamp(safe.bottom, height)) : height;
    let menuButtonRect = null;
    if (typeof wx.getMenuButtonBoundingClientRect === 'function') {
      try {
        const rect = wx.getMenuButtonBoundingClientRect();
        if (rect && ['left', 'top', 'right', 'bottom'].every((key) => Number.isFinite(rect[key]))
            && rect.right > rect.left && rect.bottom > rect.top) menuButtonRect = rect;
      } catch (error) { report('capsule_read_error', { message: String(error) }); }
    }
    const safeArea = { left, top, right, bottom, width: right - left, height: bottom - top };
    const adjustedTop = Math.min(bottom, menuButtonRect ? Math.max(top, clamp(menuButtonRect.bottom + 8, height)) : top);
    return { windowWidth: width, windowHeight: height, pixelRatio: Number(raw.pixelRatio) || 1,
      safeAreaKnown: !!safe, safeAreaRaw: safe || null, menuButtonRect, safeArea,
      adjustedSafeArea: { ...safeArea, top: adjustedTop, height: bottom - adjustedTop } };
  }
  function audioState() {
    if (options.audio) return options.audio.getState();
    // We do not own Godot's AudioContext. Creating an unrelated context would prove nothing.
    return { state: 'unknown', audibleVerified: false, lifecycleHidden: hidden,
      reason: 'Godot audio context is not exposed to the diagnostic host' };
  }
  function finish(id, status) {
    const request = pending.get(id);
    if (!request) return;
    pending.delete(id);
    cancel(request.timer);
    request.ad.offClose(request.onClose);
    request.ad.offError(request.onError);
    request.ad.destroy();
    const result = { requestId: id, mode: request.mode, status,
      rewardGranted: status === 'completed', mock: true };
    report('reward_mock_result', result);
    try { request.callback(JSON.stringify(result)); }
    catch (error) { report('callback_error', { message: String(error) }); }
  }
  function requestReward(mode, callback) {
    if (disposed) throw new Error('Bridge disposed');
    if (!['completed', 'cancelled', 'failed', 'timeout'].includes(mode)) throw new Error('Unknown reward mock mode');
    if (typeof callback !== 'function') throw new Error('Reward callback required');
    const id = ++nextId;
    const ad = createRewardedVideoAdMock({ mode, schedule, cancel });
    const request = { mode, callback, timer: null, ad,
      onClose: (result) => {
        report('reward_mock_close', { requestId: id, isEnded: result && result.isEnded === true, mock: true });
        finish(id, result && result.isEnded === true ? 'completed' : 'cancelled');
      },
      onError: (error) => {
        report('reward_mock_sdk_error', { requestId: id, ...error, mock: true });
        finish(id, 'failed');
      } };
    pending.set(id, request);
    ad.onClose(request.onClose);
    ad.onError(request.onError);
    report('reward_mock_requested', { requestId: id, mode, mock: true });
    request.timer = schedule(() => finish(id, 'timeout'), options.timeoutMs || 3000);
    ad.load().then(() => {
      if (!pending.has(id)) return;
      report('reward_mock_loaded', { requestId: id, mock: true });
      return ad.show().then(() => {
        if (pending.has(id)) report('reward_mock_shown', { requestId: id, mock: true });
      });
    }).catch((error) => {
      if (!pending.has(id)) return; // onError may already have settled the same SDK failure.
      report('reward_mock_promise_error', { requestId: id, message: String(error.errMsg || error), mock: true });
      finish(id, 'failed');
    });
    return id;
  }
  for (const [suffix, event] of [['Start', 'start'], ['Move', 'move'], ['End', 'end'], ['Cancel', 'cancel']]) {
    bind(`onTouch${suffix}`, `offTouch${suffix}`, (e) => {
      if (hidden) return;
      options.onTouch?.('touch_' + event, e.touches?.length || 0);
      if (options.traceTouches === false) {
        let accepted = false;
        for (const acceptsTouch of callbacks.values()) {
          if (acceptsTouch) { accepted = true; break; }
        }
        if (!accepted) return;
      }
      const points = (list) => Array.from(list || []).map((t) => ({ identifier: t.identifier,
        x: Number(t.clientX), y: Number(t.clientY) })).filter((t) => Number.isFinite(t.x) && Number.isFinite(t.y));
      emit(`touch_${event}`, { touches: points(e.touches), changedTouches: points(e.changedTouches),
        coordinateSpace: 'window-logical-pixels', timestamp: e.timeStamp || 0 });
    });
  }
  bind('onHide', 'offHide', () => {
    hidden = true;
    options.audio?.setHidden(true);
    emit('touch_cancel', { touches: [], changedTouches: [], cancelAll: true });
    emit('lifecycle_hide', { hidden });
    for (const id of Array.from(pending.keys())) finish(id, 'cancelled');
    emit('audio_state', audioState());
  });
  bind('onShow', 'offShow', () => {
    hidden = false;
    options.audio?.setHidden(false);
    emit('lifecycle_show', { hidden });
    emit('audio_state', audioState());
  });
  bind('onWindowResize', 'offWindowResize', () => {
    options.onWindowResize?.();
    try { emit('window_resize', windowInfo()); } catch (error) { report('window_error', { message: String(error) }); }
  });
  bind('onError', 'offError', (error) => report('host_error', { message: String(error) }));
  bind('onUnhandledRejection', 'offUnhandledRejection', (e) => report('host_rejection', { message: String(e.reason) }));

  return {
    report, requestReward,
    getWindowInfoJson: () => JSON.stringify(windowInfo()),
    getStartupRectJson() {
      const info = windowInfo();
      const [width, height] = backingSize(info);
      const [x, y, w, h] = startupPixelRect(info);
      return JSON.stringify([x / width, y / height, w / width, h / height]);
    },
    getAudioStateJson: () => JSON.stringify(audioState()),
    setAudioActive(active) {
      if (!options.audio) return false;
      options.audio.setActive(active === true);
      return true;
    },
    readSave(key) {
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(key)) throw new Error('Invalid diagnostic save key');
      try {
        const value = wx.getStorageSync(`packabunchas:wechat-smoke:${key}`);
        return typeof value === 'string' && value !== '' ? value : null;
      } catch (error) { report('storage_read_error', { message: String(error) }); return null; }
    },
    writeSave(key, value) {
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(key) || typeof value !== 'string' || value.length > 16384) return false;
      try { wx.setStorageSync(`packabunchas:wechat-smoke:${key}`, value); return true; }
      catch (error) { report('storage_write_error', { message: String(error) }); return false; }
    },
    subscribe(fn, acceptsTouch = true) {
      if (typeof fn !== 'function') throw new Error('Event callback required');
      callbacks.set(fn, acceptsTouch);
      return true;
    },
    unsubscribe(fn) { callbacks.delete(fn); },
    setSceneReady() { if (!ready) { ready = true; report('godot_scene_ready', { source: 'scene_callback' }); } },
    isSceneReady: () => ready,
    getReports: () => rows.slice(),
    dispose() {
      disposed = true;
      bindings.forEach((off) => off());
      for (const id of Array.from(pending.keys())) finish(id, 'cancelled');
      callbacks.clear();
    },
  };
}

module.exports = { createBridge };
