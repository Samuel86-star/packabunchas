'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createHintChannels } = require('../host/hint-channels');

function fixture(store = new Map()) {
  const listeners = { hide: [], show: [] };
  const timers = new Map();
  const ads = [];
  let clock = 0;
  let serial = 0;
  const wx = {
    shares: 0, refuseRead: false, refuseWrite: false,
    onHide(fn) { listeners.hide.push(fn); },
    onShow(fn) { listeners.show.push(fn); },
    getStorageSync(key) { if (wx.refuseRead) throw Error('read refused'); return store.get(key); },
    setStorageSync(key, value) { if (wx.refuseWrite) throw Error('write refused'); store.set(key, value); },
    shareAppMessage(options) { wx.shares++; assert.match(options.title, /星际拼客/); },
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
  const options = {
    now: () => clock,
    setTimeout(fn, delay) { timers.set(++serial, { fn, at: clock + delay }); return serial; },
    clearTimeout(id) { timers.delete(id); },
  };
  const config = { shareEnabled: true, rewardedAdUnitId: 'adunit-test' };
  return {
    wx, ads, store, options, config,
    host: createHintChannels(wx, config, () => {}, options),
    emit(name) { listeners[name].forEach(fn => fn()); },
    tick(ms) { clock += ms; for (const [id, timer] of timers) if (timer.at <= clock) { timers.delete(id); timer.fn(); } },
  };
}
const drained = () => new Promise(resolve => setImmediate(resolve));

test('export flags default off and independently enable each channel', async () => {
  const { hintConfig } = await import('../hint-config.mjs');
  for (const flag of [undefined, '', '0', 'false', 'no', '1', 'true']) {
    for (const unit of ['', 'adunit-test']) {
      const config = hintConfig({ SHARE_FLAG: flag, WECHAT_REWARDED_AD_UNIT_ID: unit });
      const { wx, options } = fixture();
      const channel = createHintChannels(wx, config, () => {}, options);
      assert.equal(channel.hintChannelConfigured('share'), ['1', 'true'].includes(flag));
      assert.equal(channel.hintChannelConfigured('video'), Boolean(unit));
    }
  }
  assert.throws(() => hintConfig({ WECHAT_REWARDED_AD_UNIT_ID: 'invalid' }), /WECHAT_REWARDED_AD_UNIT_ID/);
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

test('share is a direct SDK request; only its hide/show earns a durable keyed receipt', () => {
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

test('foreground share dismissal and expired hide window cannot earn from later background', () => {
  const f = fixture();
  f.host.startHintChannel('share', 'no-hide');
  f.tick(5000);
  assert.equal(f.host.hintChannelResult('share', 'no-hide'), 'cancel');
  f.emit('hide'); f.emit('show');
  assert.equal(f.host.hintChannelResult('share', 'no-hide'), 'cancel');
  assert.equal(f.host.startHintChannel('share', 'no-hide'), 'cancel');
  assert.equal(f.wx.shares, 1);
  f.host.startHintChannel('share', 'foreground-show');
  f.emit('show');
  assert.equal(f.host.hintChannelResult('share', 'foreground-show'), 'cancel');
  f.host.startHintChannel('share', 'back-to-back');
  f.emit('hide'); f.emit('show');
  assert.equal(f.host.hintChannelResult('share', 'back-to-back'), 'share_return');
  assert.equal(f.host.hintChannelResult('share', 'foreground-show'), 'cancel');
});

test('share survives long associated background and never rewards unfinished cold requests', () => {
  const f = fixture();
  f.host.startHintChannel('share', 'warm');
  f.emit('hide'); f.tick(100000); f.emit('hide'); f.emit('show');
  assert.equal(f.host.hintChannelResult('share', 'warm'), 'share_return');
  f.host.startHintChannel('share', 'cold');
  const cold = fixture(f.store);
  cold.emit('show');
  assert.equal(cold.host.hintChannelResult('share', 'cold'), 'cancel');
  assert.equal(cold.host.startHintChannel('share', 'cold'), 'cancel');
  assert.equal(cold.wx.shares, 0);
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

test('missing persistence API and unavailable SDKs cannot open external UI', () => {
  for (const missing of ['getStorageSync', 'setStorageSync', 'shareAppMessage', 'onHide', 'onShow']) {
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
  const [key] = f.store.keys();
  f.store.set(key, JSON.stringify({ status: 'video_complete' }));
  const cold = fixture(f.store);
  assert.equal(cold.host.startHintChannel('share', 'one'), 'waiting');
  assert.equal(cold.wx.shares, 0);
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
  assert.equal(manifest.hints.shareEnabled, ['1', 'true'].includes((process.env.SHARE_FLAG || '').trim().toLowerCase()));
  assert.equal(manifest.hints.rewardedAdUnitId, process.env.WECHAT_REWARDED_AD_UNIT_ID || '');
});
