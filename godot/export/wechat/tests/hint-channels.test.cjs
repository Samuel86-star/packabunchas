'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createHintChannels } = require('../host/hint-channels');

function fixture(store = new Map(), { touches = false, externalBusy } = {}) {
  const listeners = { hide: [], show: [], touch: [] };
  const timers = new Map();
  const ads = [];
  const events = [];
  let clock = 0;
  let serial = 0;
  const wx = {
    shares: 0, refuseRead: false, refuseWrite: false,
    onHide(fn) { listeners.hide.push(fn); },
    onShow(fn) { listeners.show.push(fn); },
    getStorageSync(key) { if (wx.refuseRead) throw Error('read refused'); return store.get(key); },
    setStorageSync(key, value) { if (wx.refuseWrite) throw Error('write refused'); store.set(key, value); },
    shareAppMessage(options) { wx.shares++; wx.panel = options; assert.match(options.title, /星际拼客/); },
    createRewardedVideoAd({ adUnitId }) {
      assert.equal(adUnitId, 'adunit-test');
      const callbacks = {};
      const ad = {
        loads: 0, shows: 0, callbacks,
        onClose(fn) { callbacks.close = fn; }, offClose(fn) { if (callbacks.close === fn) delete callbacks.close; },
        onError(fn) { callbacks.error = fn; }, offError(fn) { if (callbacks.error === fn) delete callbacks.error; },
        load() { ad.loads++; return Promise.resolve(); },
        show() { ad.shows++; return Promise.resolve(); },
      };
      ads.push(ad);
      return ad;
    },
  };
  if (touches) wx.onTouchStart = fn => listeners.touch.push(fn);
  const options = {
    externalBusy,
    setTimeout(fn, delay) { timers.set(++serial, { fn, at: clock + delay }); return serial; },
    clearTimeout(id) { timers.delete(id); },
  };
  const config = { shareEnabled: true, rewardedAdUnitId: 'adunit-test' };
  return {
    wx, ads, store, options, config, events,
    host: createHintChannels(wx, config, (event, value) => events.push([event, value]), options),
    emit(name, event) { listeners[name].forEach(fn => fn(event)); },
    tick(ms) { clock += ms; for (const [id, timer] of timers) if (timer.at <= clock) { timers.delete(id); timer.fn(); } },
  };
}
const drained = () => new Promise(resolve => setImmediate(resolve));

test('submission defaults to share only and rejects QA settings, including a stale prepared project', async () => {
  const { hintConfig, checkHintSettings } = await import('../hint-config.mjs');
  for (const flag of [undefined, '', '1', ' true ']) {
    assert.deepEqual(hintConfig({ SHARE_FLAG: flag }), { shareEnabled: true, rewardedAdUnitId: '' });
  }
  for (const flag of ['0', 'false', 'no']) assert.throws(() => hintConfig({ SHARE_FLAG: flag }), /SHARE_FLAG/);
  const qa = { WECHAT_QA_FLOW: '1', WECHAT_TEST_THREE_FREE_HINTS: '1', SHARE_FLAG: '0',
    WECHAT_REWARDED_AD_UNIT_ID: 'adunit-test' };
  assert.throws(() => hintConfig({ WECHAT_REWARDED_AD_UNIT_ID: 'adunit-test' }), /WECHAT_REWARDED_AD_UNIT_ID/);
  assert.throws(() => hintConfig({ WECHAT_TEST_THREE_FREE_HINTS: '1' }), /WECHAT_TEST_THREE_FREE_HINTS/);
  assert.deepEqual(hintConfig(qa), { shareEnabled: false, rewardedAdUnitId: 'adunit-test' });
  assert.throws(() => hintConfig({ ...qa, WECHAT_REWARDED_AD_UNIT_ID: 'invalid' }), /WECHAT_REWARDED_AD_UNIT_ID/);
  const staged = '[playtest]\nthree_free_hints=true\n';
  checkHintSettings(staged, qa);
  checkHintSettings('[application]\n', {});
  for (const text of [staged, '  three_free_hints = true', 'playtest/three_free_hints.web=true']) {
    assert.throws(() => checkHintSettings(text, {}), /WECHAT_TEST_THREE_FREE_HINTS/);
  }
  assert.throws(() => checkHintSettings('', qa), /WECHAT_TEST_THREE_FREE_HINTS/);
});

test('only configured channels can start new SDK requests; an existing reward remains claimable', () => {
  for (const shareEnabled of [undefined, false, true]) {
    for (const rewardedAdUnitId of ['', 'adunit-test']) {
      const f = fixture();
      const host = createHintChannels(f.wx, { shareEnabled, rewardedAdUnitId }, () => {}, f.options);
      assert.equal(host.hintChannelConfigured('share'), shareEnabled === true);
      assert.equal(host.hintChannelConfigured('video'), Boolean(rewardedAdUnitId));
      for (const [channel, enabled] of [['share', shareEnabled], ['video', rewardedAdUnitId]]) {
        if (!enabled) assert.equal(host.startHintChannel(channel, 'off'), 'unavailable');
      }
      assert.equal(f.wx.shares, 0);
      assert.equal(f.ads.length, 0);
    }
  }
  const f = fixture();
  f.host.startHintChannel('share', 'earned');
  f.emit('hide'); f.emit('show');
  const disabled = createHintChannels(f.wx, {});
  assert.equal(disabled.hintChannelResult('share', 'earned'), 'share_return');
  assert.equal(disabled.ackHintChannel('share', 'earned'), true);
});

test('share is a direct SDK request; its hide/show earns a durable keyed receipt', () => {
  const f = fixture();
  f.emit('hide'); f.emit('show');
  assert.equal(f.host.hintChannelResult('share', 'one'), 'missing');
  assert.equal(f.host.startHintChannel('share', 'one'), 'waiting');
  assert.equal(f.host.startHintChannel('share', 'one'), 'waiting');
  assert.equal(f.wx.shares, 1);
  assert.equal(f.host.startHintChannel('share', 'two'), 'unavailable');
  f.emit('hide');
  assert.equal(f.host.hintChannelResult('share', 'one'), 'waiting');
  f.emit('show');
  assert.equal(f.host.hintChannelResult('share', 'one'), 'share_return');
  assert.equal(f.host.hintChannelResult('share', 'two'), 'missing');
  const cold = fixture(f.store);
  assert.equal(cold.host.startHintChannel('share', 'one'), 'share_return');
  assert.equal(cold.wx.shares, 0);
  assert(cold.host.ackHintChannel('share', 'one'));
  assert.equal(cold.host.hintChannelResult('share', 'one'), 'missing');
  assert.equal(fixture(f.store).host.startHintChannel('share', 'one'), 'cancel');
});

test('missing or reordered panel events yield one return without relying on delivery', () => {
  for (const mode of ['show', 'touch', 'touch-after-hide', 'timer', 'callback', 'long-hide', 'no-listeners']) {
    const f = fixture(undefined, { touches: !['timer', 'no-listeners'].includes(mode) });
    if (mode === 'no-listeners') {
      delete f.wx.onHide;
      delete f.wx.onShow;
      f.host = createHintChannels(f.wx, f.config, (event, data) => f.events.push([event, data]), f.options);
    }
    assert.equal(f.host.startHintChannel('share', mode), 'waiting');
    if (mode.endsWith('hide')) {
      f.emit('hide');
      f.wx.panel.fail();
      f.tick(120000);
      assert.equal(f.host.hintChannelResult('share', mode), 'waiting');
    }
    if (mode.startsWith('touch')) f.emit('touch');
    else if (mode === 'callback') f.wx.panel.cancel();
    else if (mode === 'timer' || mode === 'no-listeners') f.tick(1500);
    else f.emit('show');
    assert.equal(f.host.hintChannelResult('share', mode), 'share_return', mode);
    f.emit('hide'); f.emit('show'); f.wx.panel.complete(); f.tick(15000);
    assert.equal(f.host.startHintChannel('share', mode), 'share_return');
    assert.equal(f.wx.shares, 1);
    assert.equal(f.events.filter(([event]) => event === 'hint_channel_result').length, 1);
  }
});

test('cold return recovers a dispatched share but not an unconfirmed legacy start', () => {
  const f = fixture();
  f.host.startHintChannel('share', 'cold');
  f.emit('hide');
  const cold = fixture(f.store);
  cold.emit('show');
  assert.equal(cold.host.hintChannelResult('share', 'cold'), 'share_return');
  assert.equal(cold.host.startHintChannel('share', 'cold'), 'share_return');
  assert.equal(cold.wx.shares, 0);
  assert(cold.host.ackHintChannel('share', 'cold'));
  assert.equal(fixture(f.store).host.hintChannelResult('share', 'cold'), 'missing');
});

test('a missing show after hide resumes the lifecycle bridge only for an active share', () => {
  const { createBridge } = require('../../wechat-smoke/host/bridge');
  const f = fixture(undefined, { touches: true });
  const bridge = createBridge(f.wx, { log() {} });
  const returns = [];
  const touch = () => f.emit('touch', { touches: [], changedTouches: [] });
  f.options.onMissingShow = () => bridge.resumeAfterShare();
  bridge.subscribe(json => {
    if (JSON.parse(json).event === 'lifecycle_show') returns.push(f.host.hintChannelResult('share', 'one'));
  });
  f.host.startHintChannel('share', 'one');
  f.emit('hide'); f.wx.panel.cancel();
  assert.deepEqual(returns, []);
  touch(); touch();
  assert.deepEqual(returns, ['share_return']);
  f.emit('hide'); touch();
  assert.equal(returns.length, 1);
  bridge.dispose();
});

test('a callback before hide does not strand input if show is missing', () => {
  const { createBridge } = require('../../wechat-smoke/host/bridge');
  for (const callback of ['success', 'fail', 'cancel', 'complete']) {
    const f = fixture(undefined, { touches: true });
    const bridge = createBridge(f.wx, { log() {} });
    let restored = 0;
    f.options.onMissingShow = () => { bridge.resumeAfterShare(); restored++; };
    f.host.startHintChannel('share', 'order');
    f.wx.panel[callback]();
    f.emit('hide');
    f.emit('touch', { touches: [], changedTouches: [] });
    assert.equal(restored, 1, callback);
    assert.equal(JSON.parse(bridge.getAudioStateJson()).lifecycleHidden, false);
    assert.equal(f.host.hintChannelAvailable('share'), true);
    assert.equal(f.host.hintChannelResult('share', 'order'), 'share_return');
    f.emit('show');
    assert.equal(f.events.filter(([event]) => event === 'hint_channel_result').length, 1);
    bridge.dispose();
  }
});

test('image sharing blocks new hint SDK operations only; the local busy check cannot recurse', async () => {
  let busy = true;
  const f = fixture(undefined, { externalBusy: () => busy || f.host.hintChannelBusy() });
  for (const channel of ['video', 'share']) {
    assert.equal(f.host.hintChannelConfigured(channel), true);
    assert.equal(f.host.hintChannelAvailable(channel), false);
    assert.equal(f.host.startHintChannel(channel, 'blocked'), 'unavailable');
  }
  assert.equal(f.store.size + f.wx.shares + f.ads.length, 0);
  assert.equal(f.host.hintChannelBusy(), false);
  busy = false;
  f.host.startHintChannel('share', 'one');
  assert.equal(f.host.hintChannelBusy(), true);
  f.emit('hide'); f.emit('show');
  assert.equal(f.host.hintChannelBusy(), false);
  busy = true;
  assert.equal(f.host.startHintChannel('share', 'one'), 'share_return');
  assert.equal(f.host.ackHintChannel('share', 'one'), true);
  busy = false;
  assert.equal(f.host.startHintChannel('video', 'next'), 'waiting');
  await drained();
  assert.equal(f.host.hintChannelBusy(), true);
  f.ads[0].callbacks.close({ isEnded: false });
  assert.equal(f.host.hintChannelBusy(), false);
});

test('the bridge touch that opens the panel does not cancel it and repeat shows cannot grant twice', () => {
  const { createBridge } = require('../../wechat-smoke/host/bridge');
  const f = fixture(undefined, { touches: true });
  const bridge = createBridge(f.wx, { log() {}, traceTouches: false });
  const starts = [];
  bridge.subscribe(json => {
    if (JSON.parse(json).event === 'touch_start') starts.push(f.host.startHintChannel('share', 'one'));
  });
  f.emit('touch', { touches: [], changedTouches: [] });
  assert.deepEqual(starts, ['waiting']);
  assert.equal(f.host.hintChannelBusy(), true);
  f.emit('hide'); f.emit('show'); f.emit('show');
  f.emit('touch', { touches: [], changedTouches: [] });
  assert.deepEqual(starts, ['waiting', 'share_return']);
  assert.equal(f.wx.shares, 1);
  assert.equal(f.events.filter(([event]) => event === 'hint_channel_result').length, 1);
  bridge.dispose();
});

test('cancel, fail and rejected promises count once after dispatch, a thrown launch stays retryable', async () => {
  for (const mode of ['throw', 'synchronous', 'async', 'cancel', 'complete', 'rejected', 'rejected-cancel']) {
    const expected = mode === 'throw' ? 'failed' : 'share_return';
    const f = fixture();
    const message = { errMsg: 'shareAppMessage:fail secret-order' };
    const cancelled = { errMsg: 'shareAppMessage:fail cancel' };
    const open = f.wx.shareAppMessage;
    f.wx.shareAppMessage = panel => {
      open(panel);
      if (mode === 'throw') throw Error(message.errMsg);
      if (mode === 'synchronous') panel.fail(message);
      if (mode.startsWith('rejected')) return Promise.reject(mode === 'rejected' ? message : cancelled);
    };
    const result = f.host.startHintChannel('share', 'secret-order');
    if (['throw', 'synchronous'].includes(mode)) assert.equal(result, expected);
    if (mode === 'async') { f.emit('hide'); f.wx.panel.fail(message); }
    if (mode.startsWith('rejected')) {
      await drained();
      assert.equal(f.host.hintChannelResult('share', 'secret-order'), 'share_return');
    }
    if (mode === 'cancel') f.wx.panel.cancel();
    if (mode === 'complete') f.wx.panel.complete(cancelled);
    f.emit('hide'); f.emit('show');
    await drained();
    assert.equal(f.host.hintChannelResult('share', 'secret-order'), expected, mode);
    assert.equal(fixture(f.store).host.startHintChannel('share', 'secret-order'), expected);
    assert.equal(f.wx.shares, 1);
    assert.equal(f.events.filter(([event]) => event === 'hint_channel_result').length, 1);
    assert.doesNotMatch(JSON.stringify(f.events), /secret-order/);
  }
});

test('SDK completion grants once and stale callbacks cannot settle a new request', async () => {
  const f = fixture();
  f.wx.shareAppMessage = panel => { f.wx.panel = panel; return Promise.resolve(); };
  f.host.startHintChannel('share', 'first');
  const old = f.wx.panel;
  old.success({ errMsg: 'shareAppMessage:ok' });
  old.complete({ errMsg: 'shareAppMessage:ok' });
  await drained();
  assert.equal(f.host.hintChannelResult('share', 'first'), 'share_return');
  f.emit('show');
  assert.equal(f.host.hintChannelResult('share', 'first'), 'share_return');
  assert.equal(f.host.startHintChannel('share', 'second'), 'waiting');
  f.emit('hide');
  old.fail(Error('late')); old.cancel();
  assert.equal(f.host.hintChannelResult('share', 'second'), 'waiting');
  f.emit('show');
  await drained();
  f.wx.panel.fail(Error('too late'));
  assert.equal(f.host.hintChannelResult('share', 'second'), 'share_return');
  assert.equal(f.host.hintChannelResult('share', 'first'), 'share_return');
});

test('a synchronous lifecycle return cannot mask a launch failure', () => {
  const f = fixture();
  f.wx.shareAppMessage = () => {
    f.emit('hide'); f.emit('show');
    throw Error('share launch failed');
  };
  assert.equal(f.host.startHintChannel('share', 'throw-after-show'), 'failed');
  assert.equal(f.host.hintChannelBusy(), false);
  assert.equal(fixture(f.store).host.startHintChannel('share', 'throw-after-show'), 'failed');
});

test('unsettled SDK promise cannot veto a return and late resolution cannot grant twice', async () => {
  const f = fixture(undefined, { touches: true });
  let resolve;
  f.wx.shareAppMessage = () => new Promise(done => { resolve = done; });
  f.host.startHintChannel('share', 'hung');
  f.emit('hide'); f.tick(100000); f.emit('show');
  assert.equal(f.host.hintChannelResult('share', 'hung'), 'share_return');
  f.tick(15000);
  assert.equal(f.host.hintChannelResult('share', 'hung'), 'share_return');
  assert.equal(f.host.hintChannelBusy(), false);
  resolve();
  await drained();
  assert.equal(f.host.hintChannelResult('share', 'hung'), 'share_return');
});

test('lifecycle subscribers observe the stored return receipt and keep video alive through background', async () => {
  const { createBridge } = require('../../wechat-smoke/host/bridge');
  const f = fixture();
  // game.js installs hint listeners before the existing lifecycle bridge.
  const bridge = Object.assign(createBridge(f.wx, { log() {} }), f.host);
  const observed = [];
  bridge.subscribe(json => {
    if (JSON.parse(json).event === 'lifecycle_show') observed.push(bridge.hintChannelResult('share', 'ordered'));
  });
  bridge.startHintChannel('share', 'ordered');
  f.emit('hide'); f.emit('show');
  assert.deepEqual(observed, ['share_return']);
  bridge.startHintChannel('video', 'video');
  await drained();
  f.emit('hide'); f.emit('show');
  assert.equal(bridge.hintChannelResult('video', 'video'), 'waiting');
  f.ads[0].callbacks.close({ isEnded: true });
  assert.equal(bridge.hintChannelResult('video', 'video'), 'video_complete');
  bridge.dispose();
});

test('rewarded video requires config and strictly true isEnded; SDK show resolution is not reward', async () => {
  const f = fixture();
  const disabled = createHintChannels(f.wx, {}, () => {}, f.options);
  assert.equal(disabled.hintChannelAvailable('video'), false);
  assert.equal(disabled.startHintChannel('video', 'disabled'), 'unavailable');
  for (const [index, close] of [undefined, {}, { isEnded: false }, { isEnded: 1 }, { isEnded: true }].entries()) {
    const id = 'video-' + index;
    assert.equal(f.host.startHintChannel('video', id), 'waiting');
    await drained();
    const ad = f.ads.at(-1);
    assert.equal(ad.shows, 1);
    assert.equal(f.host.hintChannelResult('video', id), 'waiting');
    f.emit('hide'); f.emit('show');
    assert.equal(f.host.hintChannelResult('video', id), 'waiting');
    ad.callbacks.close(close);
    assert.equal(f.host.hintChannelResult('video', id), close?.isEnded === true ? 'video_complete' : 'cancel');
  }
});

test('late callbacks and rejected old promises cannot settle the next request', async () => {
  const f = fixture();
  f.host.startHintChannel('video', 'first');
  const first = f.ads[0];
  const staleClose = first.callbacks.close;
  const staleError = first.callbacks.error;
  assert.equal(f.host.startHintChannel('video', 'second'), 'unavailable');
  first.callbacks.close({ isEnded: false });
  f.host.startHintChannel('video', 'second');
  staleClose({ isEnded: true }); staleError(Error('late'));
  await drained();
  assert.equal(first.shows, 0, 'a settled request must never show after its load resolves');
  assert.equal(f.host.hintChannelResult('video', 'first'), 'cancel');
  assert.equal(f.host.hintChannelResult('video', 'second'), 'waiting');
  f.ads[1].callbacks.close({ isEnded: true });
  assert.equal(f.host.hintChannelResult('video', 'second'), 'video_complete');
});

test('one startup deadline covers both load and show, releases the slot and isolates late callbacks', async () => {
  for (const stage of ['load', 'show']) {
    const f = fixture();
    const create = f.wx.createRewardedVideoAd;
    let resume;
    f.wx.createRewardedVideoAd = args => {
      const ad = create(args);
      ad[stage] = () => new Promise(resolve => { resume = resolve; });
      return ad;
    };
    assert.equal(f.host.startHintChannel('video', stage), 'waiting');
    const { close, error } = f.ads[0].callbacks;
    f.tick(8000);
    await drained();
    f.tick(6999);
    assert.equal(f.host.hintChannelResult('video', stage), 'waiting');
    f.tick(1);
    assert.equal(f.host.hintChannelResult('video', stage), 'failed');
    assert.equal(fixture(f.store).host.hintChannelResult('video', stage), 'failed');
    assert.deepEqual(f.ads[0].callbacks, {});
    assert.equal(f.host.hintChannelAvailable('share'), true);
    f.wx.createRewardedVideoAd = create;
    assert.equal(f.host.startHintChannel('video', 'next'), 'waiting');
    resume();
    close({ isEnded: true });
    error(Error('stale'));
    await drained();
    if (stage === 'load') assert.equal(f.ads[0].shows, 0);
    assert.equal(f.host.hintChannelResult('video', stage), 'failed');
    assert.equal(f.host.hintChannelResult('video', 'next'), 'waiting');
    f.ads[1].callbacks.close({ isEnded: true });
    assert.equal(f.host.hintChannelResult('video', 'next'), 'video_complete');
  }
});

test('show resolution ends the startup deadline and a long viewing still requires a completed close', async () => {
  const f = fixture();
  const host = createHintChannels(f.wx, f.config, () => {}, { ...f.options, videoStartTimeoutMs: 100 });
  host.startHintChannel('video', 'slow');
  f.tick(100);
  assert.equal(host.hintChannelResult('video', 'slow'), 'failed');
  host.startHintChannel('video', 'long');
  f.tick(99);
  await drained();
  f.emit('hide');
  f.tick(120000);
  f.emit('show');
  assert.equal(host.hintChannelResult('video', 'long'), 'waiting');
  const close = f.ads[1].callbacks.close;
  close({ isEnded: true });
  close({ isEnded: false });
  assert.equal(host.hintChannelResult('video', 'long'), 'video_complete');
});

test('SDK errors, rejected load/show and synchronous failure never grant a receipt', async () => {
  for (const mode of ['create', 'load', 'show', 'event']) {
    const f = fixture();
    const create = f.wx.createRewardedVideoAd;
    f.wx.createRewardedVideoAd = args => {
      if (mode === 'create') throw Error('create failed');
      const ad = create(args);
      if (mode === 'load' || mode === 'show') ad[mode] = () => Promise.reject(Error(mode + ' failed'));
      return ad;
    };
    f.host.startHintChannel('video', mode);
    if (mode === 'event') f.ads[0].callbacks.error({ errMsg: 'SDK error' });
    await drained();
    assert.equal(f.host.hintChannelResult('video', mode), 'failed');
    assert.equal(fixture(f.store).host.hintChannelResult('video', mode), 'failed');
  }
});

test('write failure blocks launch, and earned receipts wait in memory until persistence succeeds', async () => {
  const f = fixture();
  f.wx.refuseWrite = true;
  assert.equal(f.host.startHintChannel('share', 'blocked'), 'failed');
  assert.equal(f.wx.shares, 0);
  f.wx.refuseWrite = false;
  f.host.startHintChannel('video', 'earned');
  await drained();
  f.wx.refuseWrite = true;
  f.ads[0].callbacks.close({ isEnded: true });
  assert.equal(f.host.hintChannelResult('video', 'earned'), 'waiting');
  assert.equal(f.host.ackHintChannel('video', 'earned'), false);
  assert.equal(f.host.startHintChannel('video', 'earned'), 'waiting');
  assert.equal(f.ads.length, 1);
  f.wx.refuseWrite = false;
  assert.equal(f.host.hintChannelResult('video', 'earned'), 'video_complete');
  assert.equal(fixture(f.store).host.hintChannelResult('video', 'earned'), 'video_complete');
  f.wx.refuseWrite = true;
  assert.equal(f.host.ackHintChannel('video', 'earned'), false);
  f.wx.refuseWrite = false;
  assert.equal(f.host.hintChannelResult('video', 'earned'), 'video_complete');
  assert(f.host.ackHintChannel('video', 'earned'));
});

test('legacy starts close while dispatched shares wait for durable writes', () => {
  const prefix = 'packabunchas:packing-hint:v1:';
  const cold = fixture(new Map([[prefix + 'share:stale', '{"status":"waiting"}']]));
  cold.wx.refuseWrite = true;
  for (let poll = 0; poll < 3; poll++) assert.equal(cold.host.hintChannelResult('share', 'stale'), 'cancel');
  assert.equal(cold.host.ackHintChannel('share', 'stale'), false);
  assert.equal(cold.wx.shares, 0);

  const cancelled = fixture();
  cancelled.host.startHintChannel('share', 'timeout');
  cancelled.wx.refuseWrite = true;
  cancelled.tick(15000);
  for (let poll = 0; poll < 3; poll++) assert.equal(cancelled.host.hintChannelResult('share', 'timeout'), 'waiting');
  assert.equal(cancelled.host.ackHintChannel('share', 'timeout'), false);
  assert.equal(cancelled.wx.shares, 1);
});

test('silent storage loss blocks launch and reward until a verified write, and an uncertain ack cannot resurrect it', () => {
  const f = fixture();
  const write = f.wx.setStorageSync;
  f.wx.setStorageSync = () => {};
  assert.equal(f.host.startHintChannel('share', 'blocked'), 'failed');
  assert.equal(f.wx.shares, 0);
  f.wx.setStorageSync = write;
  assert.equal(f.host.startHintChannel('share', 'earned'), 'waiting');
  f.wx.setStorageSync = () => {};
  f.emit('hide'); f.emit('show');
  assert.equal(f.host.hintChannelResult('share', 'earned'), 'waiting');
  assert.equal(f.host.ackHintChannel('share', 'earned'), false);
  f.wx.setStorageSync = write;
  assert.equal(f.host.hintChannelResult('share', 'earned'), 'share_return');
  f.wx.refuseRead = true;
  assert.equal(f.host.ackHintChannel('share', 'earned'), false);
  f.wx.refuseRead = false;
  assert.equal(f.host.hintChannelResult('share', 'earned'), 'missing');
  assert.equal(fixture(f.store).host.startHintChannel('share', 'earned'), 'cancel');
});

test('explicit SDK failure closes without durable writes', async () => {
  const f = fixture();
  f.host.startHintChannel('video', 'sdk-failure');
  await drained();
  f.wx.refuseWrite = true;
  f.ads[0].callbacks.error(Error('SDK explicit failure'));
  for (let poll = 0; poll < 3; poll++) assert.equal(f.host.hintChannelResult('video', 'sdk-failure'), 'failed');
  assert.equal(f.host.ackHintChannel('video', 'sdk-failure'), false);
  assert.equal(f.ads.length, 1);
});

test('both dirty earned channels wait through refusal and become claimable after recovery', async () => {
  const share = fixture();
  share.host.startHintChannel('share', 'earned');
  share.wx.refuseWrite = true;
  share.emit('hide'); share.emit('show');
  for (let poll = 0; poll < 3; poll++) assert.equal(share.host.hintChannelResult('share', 'earned'), 'waiting');
  assert.equal(share.host.ackHintChannel('share', 'earned'), false);
  share.wx.refuseWrite = false;
  assert.equal(share.host.hintChannelResult('share', 'earned'), 'share_return');
  assert(share.host.ackHintChannel('share', 'earned'));

  const video = fixture();
  video.host.startHintChannel('video', 'earned');
  await drained();
  video.wx.refuseWrite = true;
  video.ads[0].callbacks.close({ isEnded: true });
  for (let poll = 0; poll < 3; poll++) assert.equal(video.host.hintChannelResult('video', 'earned'), 'waiting');
  assert.equal(video.host.ackHintChannel('video', 'earned'), false);
  video.wx.refuseWrite = false;
  assert.equal(video.host.hintChannelResult('video', 'earned'), 'video_complete');
  assert(video.host.ackHintChannel('video', 'earned'));
});

test('receipt read and write diagnostics redact keys, prefixes and request IDs', () => {
  const id = 'order-secret-123';
  const read = fixture();
  read.wx.getStorageSync = key => { throw Error(`read failure ${key} ${id}`); };
  assert.equal(read.host.hintChannelResult('share', id), 'waiting');
  const readEvent = read.events.find(([event]) => event === 'hint_receipt_read_failed');
  assert.match(readEvent[1].message, /read failure/);
  assert.doesNotMatch(readEvent[1].message, /order-secret-123|packabunchas:packing-hint:v1:/);
  assert.match(readEvent[1].message, /<receipt-key>.*<request-id>/);

  const write = fixture();
  write.wx.setStorageSync = key => { throw Error(`write failure ${key} ${id}`); };
  assert.equal(write.host.startHintChannel('share', id), 'failed');
  const writeEvent = write.events.find(([event]) => event === 'hint_receipt_write_failed');
  assert.match(writeEvent[1].message, /write failure/);
  assert.doesNotMatch(writeEvent[1].message, /order-secret-123|packabunchas:packing-hint:v1:/);
  assert.match(writeEvent[1].message, /<receipt-key>.*<request-id>/);
  assert.equal(write.wx.shares, 0);
});

test('missing persistence API and unavailable SDKs cannot open external UI', () => {
  for (const missing of ['getStorageSync', 'setStorageSync', 'shareAppMessage']) {
    const f = fixture();
    delete f.wx[missing];
    assert.equal(f.host.hintChannelAvailable('share'), false);
    assert.equal(f.host.startHintChannel('share', 'missing-' + missing), 'unavailable');
    assert.equal(f.wx.shares, 0);
  }
  const f = fixture();
  delete f.wx.createRewardedVideoAd;
  assert.equal(f.host.startHintChannel('video', 'missing-video'), 'unavailable');
});

test('storage read errors are retryable, and cold unfinished video never relaunches or completes', async () => {
  const f = fixture();
  f.host.startHintChannel('video', 'cold');
  const cold = fixture(f.store);
  cold.wx.refuseRead = true;
  assert.equal(cold.host.hintChannelResult('video', 'cold'), 'waiting');
  assert.equal(cold.host.startHintChannel('video', 'cold'), 'waiting');
  cold.wx.refuseRead = false;
  assert.equal(cold.host.hintChannelResult('video', 'cold'), 'cancel');
  assert.equal(cold.host.startHintChannel('video', 'cold'), 'cancel');
  assert.equal(cold.ads.length, 0);
  await drained();
});

test('receipt scope, malformed records and invalid request IDs cannot become earned results', () => {
  const f = fixture();
  for (const [channel, id] of [['other', 'one'], ['share', '../one'], ['share', ''], ['share', 'x'.repeat(161)]]) {
    assert.equal(f.host.startHintChannel(channel, id), 'unavailable');
  }
  f.host.startHintChannel('share', 'one'); f.emit('hide'); f.emit('show');
  assert.equal(f.host.hintChannelResult('video', 'one'), 'missing');
  const key = (channel, id) => `packabunchas:packing-hint:v1:${channel}:${id}`;
  const malformed = [
    ['share', 'truncated', '{"status":"share_return"'],
    ['video', 'bogus-launch', '{"status":"waiting","launched":true}'],
    ['share', 'not-json', 'not JSON'],
    ['share', 'null', 'null'],
    ['share', 'array', '[]'],
    ['share', 'unknown', '{"status":"mystery"}'],
    ['share', 'cross-video', '{"status":"video_complete"}'],
    ['video', 'cross-share', '{"status":"share_return"}'],
    ['share', 'non-string', { status: 'share_return' }],
  ];
  const store = new Map(malformed.map(([channel, id, raw]) => [key(channel, id), raw]));
  const cold = fixture(store);
  for (const [channel, id] of malformed) {
    assert.equal(cold.host.hintChannelResult(channel, id), 'failed', id);
    assert.equal(cold.host.startHintChannel(channel, id), 'failed', id);
  }
  assert.equal(cold.wx.shares, 0);
  assert.equal(cold.ads.length, 0);
  const diagnostics = cold.events.filter(([event]) => event === 'hint_receipt_corrupt');
  assert.equal(diagnostics.length, malformed.length);
  for (const [, value] of diagnostics) assert.deepEqual(Object.keys(value).sort(), ['channel', 'reason']);
  for (const [channel, id] of malformed) assert.equal(cold.host.ackHintChannel(channel, id), false, id);
  const acked = fixture(store);
  for (const [channel, id] of malformed) assert.equal(acked.host.startHintChannel(channel, id), 'failed', id);
  assert.equal(acked.wx.shares, 0);
  assert.equal(acked.ads.length, 0);
});

test('corrupt receipts close safely through refused writes and cold restarts without touching valid rewards', () => {
  const prefix = 'packabunchas:packing-hint:v1:';
  const store = new Map([
    [prefix + 'share:broken', '{"status":"share_return"'],
    [prefix + 'share:earned', '{"status":"share_return"}'],
    [prefix + 'video:earned', '{"status":"video_complete"}'],
  ]);
  const f = fixture(store);
  f.wx.refuseWrite = true;
  assert.equal(f.host.hintChannelResult('share', 'broken'), 'failed');
  assert.equal(f.host.startHintChannel('share', 'broken'), 'failed');
  assert.equal(f.host.ackHintChannel('share', 'broken'), false);
  assert.equal(f.host.hintChannelResult('share', 'earned'), 'share_return');
  assert.equal(f.host.hintChannelResult('video', 'earned'), 'video_complete');
  assert.equal(f.host.ackHintChannel('share', 'earned'), false);
  assert.equal(f.host.ackHintChannel('video', 'earned'), false);
  assert.equal(store.get(prefix + 'share:broken'), '{"status":"share_return"');

  const cold = fixture(store);
  cold.wx.refuseWrite = true;
  assert.equal(cold.host.hintChannelResult('share', 'broken'), 'failed');
  assert.equal(cold.host.ackHintChannel('share', 'broken'), false);
  assert.equal(cold.host.hintChannelResult('share', 'earned'), 'share_return');
  assert.equal(cold.host.hintChannelResult('video', 'earned'), 'video_complete');
  cold.wx.refuseWrite = false;
  assert.equal(cold.host.hintChannelResult('share', 'broken'), 'failed');
  assert.equal(store.get(prefix + 'share:broken'), '{"status":"share_return"');
  assert.equal(cold.host.ackHintChannel('share', 'broken'), false);
  assert(cold.host.ackHintChannel('share', 'earned'));
  assert(cold.host.ackHintChannel('video', 'earned'));
  assert.equal(store.get(prefix + 'share:broken'), '{"status":"share_return"');

  const acked = fixture(store);
  for (const channel of ['share', 'video']) {
    assert.equal(acked.host.startHintChannel(channel, channel === 'share' ? 'broken' : 'earned'), channel === 'share' ? 'failed' : 'cancel');
  }
  assert.equal(acked.host.startHintChannel('share', 'earned'), 'cancel');
  assert.equal(f.wx.shares + cold.wx.shares + acked.wx.shares, 0);
  assert.equal(f.ads.length + cold.ads.length + acked.ads.length, 0);
});


test('production hint requests have no dependency on the diagnostic reward mock', () => {
  const source = readFileSync(path.join(__dirname, '../host/hint-channels.js'), 'utf8');
  assert(!/requestReward|rewarded-ad-mock|createRewardedVideoAdMock/.test(source));
  const f = fixture();
  f.wx.requestReward = () => assert.fail('Diagnostic mock must not handle production requests');
  assert.equal(f.host.startHintChannel('share', 'production'), 'waiting');
  assert.equal(f.wx.shares, 1);
});

if (process.env.TEST_HINT_PACKAGE) test('built package has the actual production hint channel and deployed configuration', () => {
  const root = path.resolve(process.env.TEST_HINT_PACKAGE);
  for (const name of ['game.js', 'hint-channels.js']) {
    assert.equal(readFileSync(path.join(root, name), 'utf8'), readFileSync(path.join(__dirname, '../host', name), 'utf8'));
  }
  const manifest = require(path.join(root, 'production-manifest.js'));
  assert.equal(manifest.hints.shareEnabled, !['0', 'false'].includes((process.env.SHARE_FLAG || '').trim().toLowerCase()));
  assert.equal(manifest.hints.rewardedAdUnitId, process.env.WECHAT_REWARDED_AD_UNIT_ID || '');
});
