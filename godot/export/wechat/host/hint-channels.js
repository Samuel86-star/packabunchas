'use strict';

const PREFIX = 'packabunchas:packing-hint:v1:';
const TERMINAL = new Set(['share_return', 'video_complete', 'cancel', 'failed']);

// Godot owns entitlement/board validation and the durable reward ledger. This
// host owns only one user-invoked SDK operation and its keyed, durable receipt.
function createHintChannels(wx, config = {}, report = () => {}, options = {}) {
  const now = options.now || Date.now;
  const schedule = options.setTimeout || setTimeout;
  const cancel = options.clearTimeout || clearTimeout;
  const shareHideWindowMs = 5000;
  const videoStartTimeoutMs = options.videoStartTimeoutMs ?? 15000;
  const records = new Map();
  let active = null;
  let hidden = false;
  const valid = (channel, id) => ['share', 'video'].includes(channel)
    && typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,160}$/.test(id);
  const keyOf = (channel, id) => PREFIX + channel + ':' + id;
  const storageAvailable = () => typeof wx.getStorageSync === 'function'
    && typeof wx.setStorageSync === 'function';

  function persist(record) {
    try {
      wx.setStorageSync(record.key, JSON.stringify({ status: record.status }));
      record.dirty = false;
      return true;
    } catch (error) {
      record.dirty = true;
      report('hint_receipt_write_failed', { channel: record.channel, message: String(error) });
      return false;
    }
  }
  function read(channel, id) {
    const key = keyOf(channel, id);
    if (records.has(key)) return records.get(key);
    try {
      const raw = wx.getStorageSync(key);
      if (raw === undefined || raw === null || raw === '') return null;
      const stored = JSON.parse(raw);
      if (!stored || !['waiting', 'acked', ...TERMINAL].includes(stored.status)
          || (stored.status === 'share_return' && channel !== 'share')
          || (stored.status === 'video_complete' && channel !== 'video')) throw Error('Invalid hint receipt');
      // A previous VM cannot deliver a future SDK callback. Never replay an ad
      // or infer completion from a persisted start marker after a cold restart.
      const record = { key, channel, status: stored.status === 'waiting' ? 'cancel' : stored.status,
        dirty: stored.status === 'waiting' };
      records.set(key, record);
      return record;
    } catch (error) {
      report('hint_receipt_read_failed', { channel, message: String(error) });
      return undefined; // Distinguish transient read failure from true absence.
    }
  }
  function result(channel, id) {
    if (!valid(channel, id)) return 'unavailable';
    const record = read(channel, id);
    if (record === undefined) return 'waiting';
    if (record === null) return 'missing';
    if (record.dirty && !persist(record)) return 'waiting';
    return record.status === 'acked' ? 'missing' : record.status;
  }
  function cleanup(request) {
    if (request.timer !== undefined) cancel(request.timer);
    if (request.ad) {
      for (const [method, fn] of [['offClose', request.onClose], ['offError', request.onError]]) {
        try { request.ad[method]?.(fn); } catch (_) {}
      }
    }
    if (active === request) active = null;
  }
  function finish(request, status) {
    if (active !== request || request.record.status !== 'waiting') return;
    request.record.status = status;
    persist(request.record); // Keep dirty terminal evidence in memory for retry.
    cleanup(request);
    report('hint_channel_result', { channel: request.record.channel, status });
  }
  function configured(channel) {
    if (!storageAvailable()) return false;
    if (channel === 'share') return config.shareEnabled === true && typeof wx.shareAppMessage === 'function'
      && typeof wx.onHide === 'function' && typeof wx.onShow === 'function';
    return channel === 'video' && /^adunit-[A-Za-z0-9_-]+$/.test(config.rewardedAdUnitId || '')
      && typeof wx.createRewardedVideoAd === 'function';
  }
  function available(channel) {
    return configured(channel) && !hidden && active === null;
  }
  function start(channel, id) {
    if (!valid(channel, id) || !storageAvailable()) return 'unavailable';
    const previous = result(channel, id);
    const prior = records.get(keyOf(channel, id));
    if (prior?.status === 'acked') return 'cancel';
    if (previous !== 'missing') return previous;
    if (!available(channel)) return 'unavailable';
    const record = { key: keyOf(channel, id), channel, status: 'waiting', dirty: true };
    // Refuse external UI unless a synchronous start marker reached storage.
    if (!persist(record)) return 'failed';
    records.set(record.key, record);
    const request = active = { record, began: now(), sawHide: false };
    if (channel === 'share') {
      request.timer = schedule(() => {
        if (!request.sawHide) finish(request, 'cancel');
      }, shareHideWindowMs);
      try {
        wx.shareAppMessage({ title: '星际拼客 · 一起送伙伴回家' });
      } catch (error) {
        report('hint_share_failed', { message: String(error) });
        finish(request, 'failed');
      }
    } else {
      try {
        const ad = request.ad = wx.createRewardedVideoAd({ adUnitId: config.rewardedAdUnitId });
        if (!ad || !['onClose', 'offClose', 'onError', 'offError', 'load', 'show']
          .every(method => typeof ad[method] === 'function')) throw Error('Incomplete rewarded video API');
        request.onClose = value => finish(request, value?.isEnded === true ? 'video_complete' : 'cancel');
        request.onError = error => {
          if (active !== request) return;
          report('hint_video_failed', { message: String(error?.errMsg || error) });
          finish(request, 'failed');
        };
        ad.onClose(request.onClose);
        ad.onError(request.onError);
        // One deadline covers startup only. Viewing may outlast it by any amount.
        request.timer = schedule(() => {
          if (request.timer !== undefined) request.onError(Error('Rewarded video startup timed out'));
        }, videoStartTimeoutMs);
        Promise.resolve(ad.load()).then(() => {
          if (active === request) return ad.show();
        }).then(() => {
          if (active !== request) return;
          cancel(request.timer);
          request.timer = undefined;
        }).catch(request.onError);
      } catch (error) {
        report('hint_video_failed', { message: String(error) });
        finish(request, 'failed');
      }
    }
    return result(channel, id);
  }
  wx.onHide?.(() => {
    hidden = true;
    if (active?.record.channel !== 'share' || active.sawHide) return;
    if (now() - active.began > shareHideWindowMs) finish(active, 'cancel');
    else { active.sawHide = true; cancel(active.timer); }
  });
  wx.onShow?.(() => {
    hidden = false;
    if (active?.record.channel === 'share') finish(active, active.sawHide ? 'share_return' : 'cancel');
  });
  return {
    hintChannelConfigured: configured,
    hintChannelAvailable: available,
    startHintChannel: start,
    hintChannelResult: result,
    ackHintChannel(channel, id) {
      if (!valid(channel, id)) return false;
      const record = read(channel, id);
      if (!record || (!TERMINAL.has(record.status) && record.status !== 'acked')) return false;
      if (record.dirty && !persist(record)) return false;
      // Small tombstones prevent the same request ID from ever relaunching SDK
      // UI. Godot calls this only after its own reward/no-reward save succeeds.
      const previous = record.status;
      record.status = 'acked';
      if (persist(record)) return true;
      record.status = previous;
      record.dirty = true;
      return false;
    },
  };
}

module.exports = { createHintChannels };
